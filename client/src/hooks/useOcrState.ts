import { useState, useEffect } from 'react';

const OCR_STORAGE_KEY = 'docusort-ocr-enabled';

export function useOcrState() {
  const [ocrEnabled, setOcrEnabled] = useState<boolean>(() => {
    // Initialize from localStorage, default to false
    try {
      const stored = localStorage.getItem(OCR_STORAGE_KEY);
      return stored ? JSON.parse(stored) : false;
    } catch {
      return false;
    }
  });

  // Persist to localStorage whenever state changes
  useEffect(() => {
    try {
      localStorage.setItem(OCR_STORAGE_KEY, JSON.stringify(ocrEnabled));
    } catch (error) {
      console.warn('Failed to save OCR state to localStorage:', error);
    }
  }, [ocrEnabled]);

  return [ocrEnabled, setOcrEnabled] as const;
}