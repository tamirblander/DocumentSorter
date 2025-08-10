import OpenAI from "openai";

// the newest OpenAI model is "gpt-4o" which was released May 13, 2024. do not change this unless explicitly requested by the user
const openai = new OpenAI({ 
  apiKey: process.env.OPENAI_API_KEY || process.env.OPENAI_API_KEY_ENV_VAR || ""
});

export interface CategoryResult {
  category: string;
  confidence: number;
  folderName: string;
  folderColor: string;
  documentName: string;
}

export async function categorizeDocument(extractedText: string, existingFolders: Array<{name: string, color: string}> = [], categories: Array<{name: string, color: string}> = []): Promise<CategoryResult> {
  try {
    const response = await openai.chat.completions.create({
      model: "gpt-4o",
      messages: [
        {
          role: "system",
          content: `You are a multilingual document categorization and naming expert. Analyze the given document text to:
1. Determine the most appropriate category and folder
2. Generate a short, intuitive document name based on its content

IMPORTANT: 
- You MUST handle documents in any language, especially Hebrew and English
- If the document is in Hebrew, create Hebrew folder and document names
- If the document is in English, create English folder and document names
- Preserve the original language of the document in your response

If there are existing folders that could fit this document, you MUST use one of them instead of creating a new folder. Only create a new folder if none of the existing folders are appropriate.

${existingFolders.length > 0 ? `\nEXISTING FOLDERS:\n${existingFolders.map(f => `- "${f.name}" (${f.color})`).join('\n')}\n\nYou should STRONGLY prefer using one of these existing folders if the document fits. For example, if there's already a "Resumes" or "קורות חיים" folder and this document is a resume or CV, use that folder.` : ''}

Consider these available document categories:
${categories.map(cat => `- ${cat.name} (${cat.color})`).join('\n')}

Respond with JSON in this exact format:
{
  "category": "Brief category description",
  "confidence": 0.95,
  "folderName": "Descriptive folder name (in document's language)",
  "folderColor": "#1a73e8",
  "documentName": "Short intuitive name (in document's language)"
}

DOCUMENT NAMING RULES:
- Keep the name between 2-5 words maximum
- Use the most identifying information from the document (e.g., person's name, course name, company name, date/year)
- Don't include file extensions
- English examples: "John Smith Resume", "2024 Tax Return", "Insurance Policy ABC123"
- Hebrew examples: "קורות חיים יוסי כהן", "דוח מס 2024", "חשבונית מרץ 2024", "סילבוס מתמטיקה"
- CRITICAL: Match the language of the document content

Choose appropriate colors based on the document category. If using an existing folder, use that folder's color. If creating a new folder, use the color associated with the most appropriate category from the available categories above.

Confidence should be between 0.1 and 1.0 based on how certain you are about the categorization.`
        },
        {
          role: "user",
          content: `Please categorize this document based on its content. Note: If the document is in Hebrew or any other non-English language, ensure your response uses folder and document names in that same language:\n\n${extractedText}`
        }
      ],
      response_format: { type: "json_object" },
      max_tokens: 200,
      temperature: 0.7,
    });

    const result = JSON.parse(response.choices[0].message.content || "{}");
    
    // Validate the response
    if (!result.category || !result.folderName || !result.confidence || !result.documentName) {
      throw new Error("Invalid response format from OpenAI");
    }

    return {
      category: result.category,
      confidence: Math.max(0.1, Math.min(1.0, result.confidence)),
      folderName: result.folderName,
      folderColor: result.folderColor || "#1a73e8",
      documentName: result.documentName,
    };
  } catch (error) {
    console.error("Failed to categorize document:", error);
    throw new Error("Failed to categorize document: " + (error as Error).message);
  }
}
