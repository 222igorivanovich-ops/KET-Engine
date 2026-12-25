import { loadProjects, saveProjects } from './storage';
import type { ProjectRecord, VfsEntry } from './types';
import { putEntry } from './vfs';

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

  const newId = `proj_${Math.random().toString(36).slice(2, 9)}`;
  const now = new Date().toISOString();
  const project: ProjectRecord = {
    ...parsed.project,
    id: newId,
    name: `${parsed.project.name} (Импорт)`,
    updatedAt: now,
  };

  for (const entry of parsed.entries) {
    await putEntry(newId, entry.path, entry.kind, entry.content, entry.mimeType);
  }

  const projects = loadProjects();
  projects.unshift(project);
  saveProjects(projects);
  return project;
}
