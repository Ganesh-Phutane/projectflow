export type ThemeMode = 'system' | 'light' | 'dark';

const THEME_KEY = 'pf_theme_preference';

export function getSavedTheme(): ThemeMode {
  try {
    const val = localStorage.getItem(THEME_KEY);
    if (val === 'light' || val === 'dark' || val === 'system') return val;
  } catch {
    // ignore
  }
  return 'system';
}

export function applyTheme(mode: ThemeMode) {
  try {
    localStorage.setItem(THEME_KEY, mode);
  } catch {
    // ignore
  }
  const root = document.documentElement;
  root.classList.remove('light', 'dark');
  if (mode === 'light') root.classList.add('light');
  if (mode === 'dark') root.classList.add('dark');
}

export function cycleTheme(current: ThemeMode): ThemeMode {
  if (current === 'system') return 'dark';
  if (current === 'dark') return 'light';
  return 'system';
}
