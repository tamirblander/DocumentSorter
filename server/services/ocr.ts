import { createWorker } from 'tesseract.js';
import { fromPath } from 'pdf2pic';
import fs from 'fs';
import path from 'path';

export class OCRService {
  private static worker: any = null;

  // Initialize Tesseract worker (singleton pattern for performance)
  private static async getWorker() {
    if (!this.worker) {
      this.worker = await createWorker('eng');
      await this.worker.loadLanguage('eng');
      await this.worker.initialize('eng');
    }
    return this.worker;
  }

  // Extract text from scanned PDF using OCR
  static async extractTextFromScannedPDF(pdfPath: string): Promise<string> {
    try {
      console.log(`Starting OCR processing for: ${pdfPath}`);
      
      // Configure pdf2pic for high-quality image conversion
      const options = {
        density: 300,           // High DPI for better OCR accuracy
        saveFilename: `page_${Date.now()}`,
        savePath: path.join(process.cwd(), 'temp_ocr'),
        format: "png" as const,
        width: 2000,           // Large size for better text recognition
        height: 2829           // A4 aspect ratio at high resolution
      };

      // Create temp directory if it doesn't exist
      const tempDir = options.savePath;
      if (!fs.existsSync(tempDir)) {
        fs.mkdirSync(tempDir, { recursive: true });
      }

      // Convert PDF pages to images
      const convert = fromPath(pdfPath, options);
      const pages = await convert.bulk(-1, { responseType: "buffer" });
      
      console.log(`PDF converted to ${pages.length} pages for OCR`);

      // Get Tesseract worker
      const worker = await this.getWorker();
      
      let extractedText = "";
      
      // Process each page with OCR
      for (let i = 0; i < pages.length; i++) {
        console.log(`Processing page ${i + 1}/${pages.length} with OCR`);
        
        const { data: { text, confidence } } = await worker.recognize(pages[i].buffer);
        
        // Only include text if confidence is reasonable
        if (confidence > 30) {
          extractedText += `--- Page ${i + 1} ---\n${text.trim()}\n\n`;
        } else {
          console.warn(`Low confidence (${confidence}%) on page ${i + 1}, skipping`);
          extractedText += `--- Page ${i + 1} ---\n[Low quality scan - text extraction uncertain]\n\n`;
        }
      }

      // Clean up temp files
      this.cleanupTempFiles(tempDir);

      if (extractedText.trim().length === 0) {
        throw new Error("No text could be extracted from the scanned document");
      }

      console.log(`OCR completed successfully. Extracted ${extractedText.length} characters`);
      return extractedText.trim();

    } catch (error) {
      console.error('OCR processing failed:', error);
      throw new Error(`OCR failed: ${error instanceof Error ? error.message : 'Unknown error'}`);
    }
  }

  // Check if a PDF contains searchable text (to determine if OCR is needed)
  static async isScannedPDF(extractedText: string): Promise<boolean> {
    // If extracted text is very short or mostly whitespace/special chars, likely scanned
    const cleanText = extractedText.replace(/\s+/g, ' ').trim();
    const hasMinimumText = cleanText.length > 50;
    const hasAlphanumericContent = /[a-zA-Z0-9]{10,}/.test(cleanText);
    
    // Consider it scanned if it has very little readable content
    return !hasMinimumText || !hasAlphanumericContent;
  }

  // Clean up temporary OCR files
  private static cleanupTempFiles(tempDir: string) {
    try {
      if (fs.existsSync(tempDir)) {
        const files = fs.readdirSync(tempDir);
        for (const file of files) {
          const filePath = path.join(tempDir, file);
          if (fs.statSync(filePath).isFile()) {
            fs.unlinkSync(filePath);
          }
        }
      }
    } catch (error) {
      console.warn('Failed to cleanup OCR temp files:', error);
    }
  }

  // Terminate worker when shutting down
  static async terminate() {
    if (this.worker) {
      await this.worker.terminate();
      this.worker = null;
    }
  }
}

// Cleanup on process exit
process.on('SIGINT', async () => {
  await OCRService.terminate();
  process.exit(0);
});

process.on('SIGTERM', async () => {
  await OCRService.terminate();
  process.exit(0);
});