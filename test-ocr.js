import { OCRService } from './server/services/ocr.js';
import path from 'path';

async function testOCR() {
  const pdfPath = path.join(process.cwd(), 'test_scanned.pdf');
  
  console.log('Testing OCR on scanned document...');
  console.log('PDF path:', pdfPath);
  
  try {
    const extractedText = await OCRService.extractTextFromScannedPDF(pdfPath);
    console.log('\n=== OCR RESULTS ===');
    console.log('Extracted text length:', extractedText.length);
    console.log('\nFirst 500 characters:');
    console.log(extractedText.substring(0, 500));
    console.log('\n=== END OCR RESULTS ===');
  } catch (error) {
    console.error('OCR Test failed:', error);
  }
  
  process.exit(0);
}

testOCR();