import fs from 'fs';
import path from 'path';

export class OCRService {
  // Extract text from scanned PDF using Mistral OCR API
  static async extractTextFromScannedPDF(pdfPath: string): Promise<string> {
    try {
      console.log(`Starting Mistral OCR processing for: ${pdfPath}`);
      
      const apiKey = process.env.MISTRAL_API_KEY;
      if (!apiKey) {
        throw new Error('MISTRAL_API_KEY environment variable is not set');
      }

      // Read PDF file and convert to base64
      const pdfBuffer = fs.readFileSync(pdfPath);
      const base64Data = `data:application/pdf;base64,${pdfBuffer.toString('base64')}`;

      console.log(`PDF converted to base64, calling Mistral OCR API...`);

      // Call Mistral OCR API - it automatically handles multiple languages including Hebrew
      const response = await fetch('https://api.mistral.ai/v1/ocr', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'Authorization': `Bearer ${apiKey}`
        },
        body: JSON.stringify({
          model: "mistral-ocr-latest",
          document: {
            type: "document_url",
            document_url: base64Data
          }
        })
      });

      if (!response.ok) {
        const errorText = await response.text();
        console.error(`Mistral OCR API error: ${response.status} - ${errorText}`);
        throw new Error(`Mistral OCR API failed: ${response.status} - ${errorText}`);
      }

      const result = await response.json();
      console.log(`Mistral OCR API response structure:`, JSON.stringify(result, null, 2).substring(0, 500));
      
      // Extract text from Mistral OCR response - the actual format is pages[].markdown
      let extractedText = '';
      
      // Mistral OCR returns text in pages array with markdown field
      if (result.pages && Array.isArray(result.pages)) {
        extractedText = result.pages
          .map((page: any) => page.markdown || '')
          .join('\n')
          .trim();
      }
      
      // Clean up the extracted text
      if (extractedText) {
        // Remove single dots that might be placeholders for empty pages
        if (extractedText === '.' || extractedText === '.\n.') {
          extractedText = '';
        } else {
          console.log(`Extracted text preview (first 200 chars): ${extractedText.substring(0, 200)}`);
          // Check if text contains Hebrew characters
          const hasHebrew = /[\u0590-\u05FF]/.test(extractedText);
          if (hasHebrew) {
            console.log(`Hebrew text detected in OCR result`);
          }
        }
      }

      if (!extractedText || extractedText.length === 0) {
        throw new Error("No text could be extracted from the document using Mistral OCR");
      }

      console.log(`Mistral OCR completed successfully. Extracted ${extractedText.length} characters`);
      return extractedText;

    } catch (error) {
      console.error('Mistral OCR processing failed:', error);
      throw new Error(`Mistral OCR failed: ${error instanceof Error ? error.message : 'Unknown error'}`);
    }
  }

  // Check if a PDF contains searchable text (to determine if OCR is needed)
  static async isScannedPDF(extractedText: string | null): Promise<boolean> {
    // If no text was extracted at all, it's definitely scanned
    if (!extractedText || extractedText.length === 0) {
      return true;
    }
    
    // If extracted text is very short or mostly whitespace/special chars, likely scanned
    const cleanText = extractedText.replace(/\s+/g, ' ').trim();
    const hasMinimumText = cleanText.length > 30; // Lower threshold
    const hasAlphanumericContent = /[a-zA-Z0-9]{5,}/.test(cleanText); // Lower threshold
    
    // Consider it scanned if it has very little readable content
    return !hasMinimumText || !hasAlphanumericContent;
  }
}