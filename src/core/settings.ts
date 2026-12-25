import { applyTheme } from './theme';
import type { EngineSettings } from './types';

const STORAGE_KEY = 'ket_engine_settings_v1';

export const DEFAULT_SETTINGS: EngineSettings = {
  uiMode: 'full',
  theme: 'system',
  language: 'ru',
  showGrid: true,
  snapToGrid: false,
  gridSize: 32,
  uiScale: 100,
  autosave: true,
};

type SettingsListener = (settings: EngineSettings) => void;
const listeners = new Set<SettingsListener>();
let currentSettings: EngineSettings | null = null;

export function loadSettings(): EngineSettings {
  if (currentSettings) return { ...currentSettings };
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) {
      currentSettings = { ...DEFAULT_SETTINGS };
      return { ...currentSettings };
    }
    const parsed = JSON.parse(raw) as Partial<EngineSettings>;
    currentSettings = {
      uiMode: parsed.uiMode === 'simple' ? 'simple' : 'full',
      theme: parsed.theme === 'light' || parsed.theme === 'dark' || parsed.theme === 'system' ? parsed.theme : 'system',
      language: parsed.language === 'en' || parsed.language === 'uk' || parsed.language === 'ru' ? parsed.language : 'ru',
      showGrid: typeof parsed.showGrid === 'boolean' ? parsed.showGrid : DEFAULT_SETTINGS.showGrid,
      snapToGrid: typeof parsed.snapToGrid === 'boolean' ? parsed.snapToGrid : DEFAULT_SETTINGS.snapToGrid,
      gridSize: parsed.gridSize === 16 || parsed.gridSize === 32 || parsed.gridSize === 64 ? parsed.gridSize : 32,
      uiScale: parsed.uiScale === 90 || parsed.uiScale === 100 || parsed.uiScale === 110 ? parsed.uiScale : 100,
      autosave: typeof parsed.autosave === 'boolean' ? parsed.autosave : true,
    };
    return { ...currentSettings };
  } catch {
    currentSettings = { ...DEFAULT_SETTINGS };
    return { ...currentSettings };
  }
}

export function applySettings(settings: EngineSettings): void {
  const root = document.documentElement;
  root.setAttribute('data-ui-mode', settings.uiMode);
  root.setAttribute('data-ui-scale', String(settings.uiScale));
  root.setAttribute('lang', settings.language);
  applyTheme(settings.theme);
}

export function saveSettings(settings: EngineSettings): void {
  currentSettings = { ...settings };
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(currentSettings));
  } catch {
    // ignore storage quota / privacy errors
  }
  applySettings(currentSettings);
  listeners.forEach((fn) => fn(currentSettings!));
}

export function updateSettings(patch: Partial<EngineSettings>): EngineSettings {
  const next = { ...loadSettings(), ...patch };
  saveSettings(next);
  return next;
}

export function onSettingsChange(listener: SettingsListener): () => void {
  listeners.add(listener);
  return () => listeners.delete(listener);
}
