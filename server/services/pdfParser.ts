// @ts-ignore - pdf-parse-fork doesn't have type definitions
import pdf from 'pdf-parse-fork';

export async function extractTextFromPDF(buffer: Buffer): Promise<string> {
  try {
    const data = await pdf(buffer, {
      max: 1, // Only process the first page
    });
    
    if (!data.text || data.text.trim().length === 0) {
      throw new Error("No text found in PDF document");
    }
    
    // Clean up the text - remove excessive whitespace and normalize
    const cleanText = data.text
      .replace(/\s+/g, ' ')
      .replace(/\n+/g, '\n')
      .trim();
    
    // Limit text length to avoid token limits (roughly 2000 characters)
    return cleanText.substring(0, 2000);
  } catch (error) {
    console.error("Failed to extract text from PDF:", error);
    throw new Error("Failed to extract text from PDF: " + (error as Error).message);
  }
}
