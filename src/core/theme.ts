import type { ResolvedTheme, ThemePreference } from './types';

export function resolveTheme(pref: ThemePreference): ResolvedTheme {
  if (pref === 'light' || pref === 'dark') {
    return pref;
  }
  return window.matchMedia('(prefers-color-scheme: light)').matches ? 'light' : 'dark';
}

export function applyTheme(pref: ThemePreference, onChange?: (resolved: ResolvedTheme) => void): ResolvedTheme {
  const resolved = resolveTheme(pref);
  document.documentElement.setAttribute('data-theme', resolved);
  const meta = document.querySelector('meta[name="theme-color"]');
  if (meta) {
    meta.setAttribute('content', resolved === 'dark' ? '#1e1e1e' : '#eef0f3');
  }
  onChange?.(resolved);
  return resolved;
}

export function watchSystemTheme(onChange: () => void): () => void {
  const media = window.matchMedia('(prefers-color-scheme: light)');
  const handler = () => {
    try {
      const raw = localStorage.getItem('ket_engine_settings_v1');
      const pref = raw ? JSON.parse(raw).theme : 'system';
      if (!pref || pref === 'system') {
        applyTheme('system');
        onChange();
      }
    } catch {
      applyTheme('system');
    }
  };
  media.addEventListener('change', handler);
  return () => media.removeEventListener('change', handler);
}
