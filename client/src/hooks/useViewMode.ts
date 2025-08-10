import { useState, useEffect } from 'react';

const VIEW_MODE_STORAGE_KEY = 'docusort-view-mode';

export type ViewMode = 'grid' | 'list';

export function useViewMode() {
  const [viewMode, setViewMode] = useState<ViewMode>(() => {
    // Initialize from localStorage, default to grid
    try {
      const stored = localStorage.getItem(VIEW_MODE_STORAGE_KEY);
      return (stored === 'list' || stored === 'grid') ? stored : 'grid';
    } catch {
      return 'grid';
    }
  });

  // Persist to localStorage whenever state changes
  useEffect(() => {
    try {
      localStorage.setItem(VIEW_MODE_STORAGE_KEY, viewMode);
    } catch (error) {
      console.warn('Failed to save view mode to localStorage:', error);
    }
  }, [viewMode]);

  return [viewMode, setViewMode] as const;
}