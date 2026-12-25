import { useState, useEffect, useCallback } from 'react';
import type { DensityMode } from '../constants/defaults';

export function useTheme() {
  const [darkMode, setDarkMode] = useState<boolean>(() => {
    try {
      const saved = localStorage.getItem('theme');
      if (saved) return saved === 'dark';
      return window.matchMedia('(prefers-color-scheme: dark)').matches;
    } catch {
      return false;
    }
  });

  useEffect(() => {
    const root = document.documentElement;
    if (darkMode) {
      root.classList.add('dark');
    } else {
      root.classList.remove('dark');
    }
    try {
      localStorage.setItem('theme', darkMode ? 'dark' : 'light');
    } catch {
      // ignore storage errors
    }
  }, [darkMode]);

  const toggleTheme = useCallback(() => {
    setDarkMode((prev) => !prev);
  }, []);

  return { darkMode, toggleTheme };
}

export function useDensity() {
  const [density, setDensity] = useState<DensityMode>(() => {
    try {
      const saved = localStorage.getItem('navihive_density');
      return saved === 'compact' ? 'compact' : 'comfortable';
    } catch {
      return 'comfortable';
    }
  });

  const toggleDensity = useCallback(() => {
    setDensity((prev) => {
      const next: DensityMode = prev === 'comfortable' ? 'compact' : 'comfortable';
      try {
        localStorage.setItem('navihive_density', next);
      } catch {
        // ignore storage errors
      }
      return next;
    });
  }, []);

  return { density, toggleDensity };
}
