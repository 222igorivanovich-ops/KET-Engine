import { loadProjects, saveProjects } from './storage';
import type { ProjectRecord, VfsEntry } from './types';
import { deleteProjectEntries, normalizePath, putEntry } from './vfs';

export interface ProjectBackupBundle {
  format: 'ket-backup-v1';
  exportedAt: string;
  project: ProjectRecord;
  entries: VfsEntry[];
}

export function downloadProjectBackup(project: ProjectRecord, entries: VfsEntry[]): void {
  const bundle: ProjectBackupBundle = {
    format: 'ket-backup-v1',
    exportedAt: new Date().toISOString(),
    project,
    entries,
  };
  const blob = new Blob([JSON.stringify(bundle, null, 2)], { type: 'application/json;charset=utf-8' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = `${project.name.replace(/[^\wа-яА-ЯёЁ-]+/g, '_')}.ketbak.json`;
  document.body.appendChild(a);
  a.click();
  a.remove();
  URL.revokeObjectURL(url);
}

export async function importProjectBackup(file: File): Promise<ProjectRecord> {
  const raw = await file.text();
  const parsed = JSON.parse(raw) as Partial<ProjectBackupBundle>;
  if (parsed.format !== 'ket-backup-v1' || !parsed.project || !Array.isArray(parsed.entries)) {
    throw new Error('Неверный формат файла резервной копии (.ketbak.json).');
  }

  const kinds = new Set(['folder', 'scene', 'script', 'logic', 'animation', 'image', 'audio', 'model', 'config']);
  if (typeof parsed.project.name !== 'string' || !parsed.project.name.trim() ||
      typeof parsed.project.mainScenePath !== 'string' || typeof parsed.project.activeScenePath !== 'string' ||
      !Number.isFinite(parsed.project.viewportWidth) || parsed.project.viewportWidth <= 0 ||
      !Number.isFinite(parsed.project.viewportHeight) || parsed.project.viewportHeight <= 0) {
    throw new Error('Некорректные данные проекта.');
  }
  const paths = new Set<string>();
  for (const entry of parsed.entries) {
    if (!entry || typeof entry.path !== 'string' || !kinds.has(entry.kind) ||
        (entry.content !== undefined && typeof entry.content !== 'string')) {
      throw new Error('Некорректная запись резервной копии.');
    }
    const path = normalizePath(entry.path);
    if (path.split('/').some(part => part === '..' || part === '.') || paths.has(path)) {
      throw new Error('Недопустимый или повторяющийся путь в резервной копии.');
    }
    paths.add(path);
  }

  const newId = `proj_${Math.random().toString(36).slice(2, 9)}`;
  const now = new Date().toISOString();
  const project: ProjectRecord = {
    ...parsed.project,
    id: newId,
    name: `${parsed.project.name} (Импорт)`,
    updatedAt: now,
  };

  try {
    for (const entry of parsed.entries) {
      await putEntry(newId, entry.path, entry.kind, entry.content, entry.mimeType);
    }
    const projects = loadProjects();
    projects.unshift(project);
    saveProjects(projects);
  } catch (error) {
    await deleteProjectEntries(newId);
    throw error;
  }
  return project;
}
