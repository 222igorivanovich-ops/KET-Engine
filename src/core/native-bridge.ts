import type { ProjectRecord, VfsEntry } from './types';

let nativeAvailableCache: boolean | null = null;

/**
 * Проверяет, запущен ли редактор внутри нативной Linux-обёртки KET-Engine.
 * В обычном браузере (например, на GitHub Pages) возвращает false.
 */
export function isNativeDiskAvailable(): boolean {
  if (nativeAvailableCache !== null) return nativeAvailableCache;
  if (typeof window === 'undefined') return false;
  const host = window.location.hostname;
  const port = window.location.port;
  nativeAvailableCache = (host === '127.0.0.1' || host === 'localhost') && port === '41753';
  return nativeAvailableCache;
}

export async function syncProjectToDisk(project: ProjectRecord, entries: VfsEntry[]): Promise<boolean> {
  if (!isNativeDiskAvailable()) return false;
  try {
    const res = await fetch('/__ket_native__/save_project', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ project, entries }),
    });
    if (res.ok) return true;
    nativeAvailableCache = false;
    return false;
  } catch {
    nativeAvailableCache = false;
    return false;
  }
}
