import { useCallback, useEffect, useState } from 'react';
import { isNative, setNativeStatusBar } from '../services/native';

export type ThemePreference = 'dark' | 'light' | 'auto';

/**
 * A display preference of this device, kept out of AppData on purpose:
 * backups, JSON exports and the Google Drive file keep exactly the same shape.
 * index.html reads the same key before first paint to avoid a flash.
 */
const THEME_KEY = 'pulsefit_theme_v1';
const THEME_COLORS = { dark: '#0a0b0f', light: '#f2f3f6' } as const;

export function loadThemePreference(): ThemePreference {
  try {
    const raw = localStorage.getItem(THEME_KEY);
    return raw === 'light' || raw === 'auto' ? raw : 'dark';
  } catch {
    return 'dark';
  }
}

function resolveTheme(preference: ThemePreference): 'dark' | 'light' {
  if (preference !== 'auto') return preference;
  return window.matchMedia('(prefers-color-scheme: light)').matches ? 'light' : 'dark';
}

function applyTheme(preference: ThemePreference): void {
  const theme = resolveTheme(preference);
  document.documentElement.dataset.theme = theme;
  document.querySelector('meta[name="theme-color"]')?.setAttribute('content', THEME_COLORS[theme]);
  if (isNative()) setNativeStatusBar(theme);
}

export function useThemePreference(): [ThemePreference, (next: ThemePreference) => void] {
  const [preference, setPreference] = useState<ThemePreference>(loadThemePreference);

  useEffect(() => {
    applyTheme(preference);
    if (preference !== 'auto') return;
    const query = window.matchMedia('(prefers-color-scheme: light)');
    const onChange = () => applyTheme('auto');
    query.addEventListener('change', onChange);
    return () => query.removeEventListener('change', onChange);
  }, [preference]);

  const update = useCallback((next: ThemePreference) => {
    try {
      localStorage.setItem(THEME_KEY, next);
    } catch {
      // Private mode: the choice lasts until the tab closes
    }
    setPreference(next);
  }, []);

  return [preference, update];
}
