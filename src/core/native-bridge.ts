import type { ProjectRecord, VfsEntry } from './types';

// Лёгкий мост для нативного сохранения проектов на диск в Linux-обёртке KET-Engine
export async function syncProjectToDisk(project: ProjectRecord, entries: VfsEntry[]): Promise<boolean> {
  try {
    const res = await fetch('/__ket_native__/save_project', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ project, entries }),
    });
    return res.ok;
  } catch {
    // В обычном браузере без обёртки просто игнорируем
    return false;
  }
}
