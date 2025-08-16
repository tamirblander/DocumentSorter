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
    console.log(`OpenAI categorization - Text length: ${extractedText.length}, Folders: ${existingFolders.length}, Categories: ${categories.length}`);
    console.log(`OpenAI API Key available: ${!!process.env.OPENAI_API_KEY || !!process.env.OPENAI_API_KEY_ENV_VAR}`);
    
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

If there are existing folders that could fit this document use one of them. if no folder and no category - give a relevant new folder name. *only* when you can't recognize any reasobable text - use "Unrecognized" with this color: "#6c757d".

${existingFolders.length > 0 ? `\nEXISTING FOLDERS:\n${existingFolders.map(f => `- "${f.name}" (${f.color})`).join('\n')}\n\nYou should STRONGLY prefer using one of these existing folders if the document fits. For example, if there's already a "John Mayer" or "יונתן כהן" folder and this document include their names, use that folder.` : ''}

Consider these available categories that can help you map names for folders and document. please use one of these categories if the document fits. for example if the category is a name and you see this name in the context - give it more wheight in your naming decision. categories are:
${categories.map(cat => `- ${cat.name} (${cat.color})`).join('\n')}

Respond with JSON in this exact format:
{
  "category": "Brief category description",
  "confidence": 0.95,
  "folderName": "Descriptive folder name (should be similar exactly to one of the names from the list if there is a relevant one. if not - create a new one as i explained.)",
  "folderColor": "#1a73e8",
  "documentName": "Short intuitive name (in document's language)"
}

CRITICAL NAMING REQUIREMENTS:
1. **PERSON'S NAME PRIORITY**: Always include the person's name when identifiable from the document. 
2. **DOCUMENT TYPE**: Always include the document type (e.g., resume, invoice, contract, certificate, etc.)
3. **FOLDER STRATEGY**: If multiple documents belong to the same person, create/use a person-specific folder

DOCUMENT NAMING RULES:
- Format: "[Person Name] [Document Type]" or "[Document Type] [Person Name]" 
- ALWAYS extract and include the person's name if mentioned in the document
- ALWAYS include the document type (resume, invoice, contract, certificate, declaration, etc.)
- Don't include file extensions
- English examples: "John Smith Resume", "Sarah Connor Contract", "Medical Certificate David Lee", "Tax Invoice ABC Corp"
- Hebrew examples: "קורות חיים יוסי כהן", "חוזה שכירות דוד לוי", "תעודה רפואית רחל כהן", "חשבונית מס חברת אבג"
- CRITICAL: Match the language of the document content

FOLDER NAMING STRATEGY:
- If you identify a person's name in the document, strongly consider creating a folder named after that person.
- Look for existing folders with person names - if a folder exists for this person, use it.
- Person folders should be named simply with the person's full name
- English examples: "John Smith", "Sarah Connor", "David Lee"
- Hebrew examples: "יוסי כהן", "דוד לוי", "רחל כהן"
- Only use category-based folders (like "Resumes", "Contracts") if no person name is identifiable.
- if no person name is identifiable, use either one of the categories names, if there are no categories names, create a new folder name based on the document content. for example: "חשבוניות מס" or "Tax Invoices"

FOLDER COLOR SELECTION:
- If using an existing folder, you MUST use that folder's exact color
- If creating a NEW folder, choose from this diverse color palette:
  Primary colors: #1a73e8 (blue), #ea4335 (red), #34a853 (green), #fbbc04 (yellow)
  Secondary colors: #9c27b0 (purple), #ff9800 (orange), #00bcd4 (cyan), #795548 (brown)
  Modern colors: #607d8b (blue-gray), #4caf50 (light green), #e91e63 (pink), #3f51b5 (indigo)
  Professional colors: #424242 (dark gray), #8bc34a (lime), #ff5722 (deep orange), #009688 (teal)
- IMPORTANT: Look at the existing folder colors above and AVOID using colors that are already taken
- Choose a color that is visually distinct from all existing folder colors
- Try to create a rainbow of different colors across all folders - no two folders should have the same or similar colors
- If most colors are taken, prefer darker or lighter variations of the base colors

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

    console.log(`OpenAI response received:`, response.choices[0].message.content);
    
    const result = JSON.parse(response.choices[0].message.content || "{}");
    console.log(`Parsed OpenAI result:`, result);

    // Validate the response
    if (!result.category || !result.folderName || !result.confidence || !result.documentName) {
      console.error(`OpenAI response validation failed:`, {
        hasCategory: !!result.category,
        hasFolderName: !!result.folderName,
        hasConfidence: !!result.confidence,
        hasDocumentName: !!result.documentName,
        fullResult: result
      });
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