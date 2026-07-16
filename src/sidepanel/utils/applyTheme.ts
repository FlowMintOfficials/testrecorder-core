/**
 * Apply theme (light/dark/system) to document for Tailwind dark: variant.
 * Call on load and when settings.appearance.theme changes.
 * Listens to system preference when theme is 'system'.
 */

import type { ThemeMode } from '@/types/settings';

function prefersDark(): boolean {
  if (typeof window === 'undefined' || !window.matchMedia) return false;
  return window.matchMedia('(prefers-color-scheme: dark)').matches;
}

export function getEffectiveTheme(mode: ThemeMode): 'light' | 'dark' {
  if (mode === 'light') return 'light';
  if (mode === 'dark') return 'dark';
  return prefersDark() ? 'dark' : 'light';
}

let systemListener: (() => void) | null = null;

export function applyTheme(mode: ThemeMode): void {
  const root = typeof document !== 'undefined' ? document.documentElement : null;
  if (!root) return;

  if (systemListener) {
    window.matchMedia('(prefers-color-scheme: dark)').removeEventListener('change', systemListener);
    systemListener = null;
  }

  const apply = () => {
    const theme = getEffectiveTheme(mode);
    root.classList.remove('light', 'dark');
    root.classList.add(theme);
  };

  apply();

  if (mode === 'system') {
    systemListener = () => apply();
    window.matchMedia('(prefers-color-scheme: dark)').addEventListener('change', systemListener);
  }
}
