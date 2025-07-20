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
}

export async function categorizeDocument(extractedText: string, existingFolders: Array<{name: string, color: string}> = []): Promise<CategoryResult> {
  try {
    const response = await openai.chat.completions.create({
      model: "gpt-4o",
      messages: [
        {
          role: "system",
          content: `You are a document categorization expert. Analyze the given document text and determine the most appropriate category and folder name for organization.

IMPORTANT: If there are existing folders that could fit this document, you MUST use one of them instead of creating a new folder. Only create a new folder if none of the existing folders are appropriate.

${existingFolders.length > 0 ? `\nEXISTING FOLDERS:\n${existingFolders.map(f => `- "${f.name}" (${f.color})`).join('\n')}\n\nYou should STRONGLY prefer using one of these existing folders if the document fits. For example, if there's already a "Resumes" folder and this document is a resume or CV, use "Resumes" as the folderName.` : ''}

Consider these common document types:
- Tax Documents (municipal tax, property tax, income tax, etc.)
- Insurance Policies (health, auto, home, life insurance)
- Bank Statements (checking, savings, credit card statements)
- Rental Agreements (lease agreements, rental contracts)
- Medical Records (medical reports, prescriptions, test results)
- Utility Bills (electricity, water, gas, internet, phone bills)
- Legal Documents (contracts, agreements, legal notices)
- Employment Documents (pay stubs, employment contracts, HR documents, resumes, CVs)
- Investment Documents (brokerage statements, investment reports)
- Personal Documents (identification, certificates, warranties)

Respond with JSON in this exact format:
{
  "category": "Brief category description",
  "confidence": 0.95,
  "folderName": "Descriptive folder name",
  "folderColor": "#1a73e8"
}

Choose appropriate colors (use existing folder color if using existing folder):
- Tax Documents: #ea4335 (red)
- Insurance: #fbbc04 (yellow) 
- Bank/Financial: #34a853 (green)
- Medical: #9c27b0 (purple)
- Legal: #1a73e8 (blue)
- Utilities: #ff9800 (orange)
- Employment: #607d8b (blue-gray)
- Other: #1a73e8 (blue)

Confidence should be between 0.1 and 1.0 based on how certain you are about the categorization.`
        },
        {
          role: "user",
          content: `Please categorize this document based on its content:\n\n${extractedText}`
        }
      ],
      response_format: { type: "json_object" },
      max_tokens: 200,
      temperature: 0.3,
    });

    const result = JSON.parse(response.choices[0].message.content || "{}");
    
    // Validate the response
    if (!result.category || !result.folderName || !result.confidence) {
      throw new Error("Invalid response format from OpenAI");
    }

    return {
      category: result.category,
      confidence: Math.max(0.1, Math.min(1.0, result.confidence)),
      folderName: result.folderName,
      folderColor: result.folderColor || "#1a73e8",
    };
  } catch (error) {
    console.error("Failed to categorize document:", error);
    throw new Error("Failed to categorize document: " + (error as Error).message);
  }
}
