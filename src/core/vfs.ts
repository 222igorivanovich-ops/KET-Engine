import type { VfsEntry, VfsKind } from './types';

const DB_NAME = 'ket_engine_vfs_v1';
const DB_VERSION = 2;
const STORE_NAME = 'entries';

function uid(): string {
  return `vfs_${Math.random().toString(36).slice(2, 10)}_${Date.now().toString(36)}`;
}

export function normalizePath(path: string): string {
  let clean = path.trim().replace(/\\/g, '/');
  clean = clean.replace(/^res:\/(?!\/)/, 'res://');
  if (!clean.startsWith('res://')) {
    clean = `res://${clean.replace(/^\/+/, '')}`;
  }
  clean = 'res://' + clean.slice('res://'.length).replace(/\/+/g, '/').replace(/^\/+/, '');
  if (clean.length > 'res://'.length && clean.endsWith('/')) {
    clean = clean.slice(0, -1);
  }
  return clean;
}

export function getParentPath(path: string): string {
  const norm = normalizePath(path);
  if (norm === 'res://') return 'res://';
  const rest = norm.slice('res://'.length);
  const idx = rest.lastIndexOf('/');
  if (idx === -1) return 'res://';
  return `res://${rest.slice(0, idx)}`;
}

export function getBaseName(path: string): string {
  const norm = normalizePath(path);
  if (norm === 'res://') return 'res://';
  const parts = norm.slice('res://'.length).split('/');
  return parts[parts.length - 1];
}

export function inferKindFromName(name: string): VfsKind {
  const lower = name.toLowerCase();
  if (lower.endsWith('.ketscene')) return 'scene';
  if (lower.endsWith('.ketlogic')) return 'logic';
  if (lower.endsWith('.ketanim')) return 'animation';
  if (/\.(ts|js|mjs)$/.test(lower)) return 'script';
  if (/\.(png|jpe?g|webp|gif|svg|bmp)$/.test(lower)) return 'image';
  if (/\.(mp3|ogg|wav|m4a)$/.test(lower)) return 'audio';
  if (/\.(glb|gltf)$/.test(lower)) return 'model';
  return 'config';
}

export function formatBytes(bytes: number): string {
  if (bytes <= 0) return '—';
  if (bytes < 1024) return `${bytes} Б`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} КБ`;
  return `${(bytes / (1024 * 1024)).toFixed(2)} МБ`;
}

// IndexedDB wrapper с graceful fallback в память
const memoryStore = new Map<string, VfsEntry>();
let dbPromise: Promise<IDBDatabase | null> | null = null;

function openDb(): Promise<IDBDatabase | null> {
  if (dbPromise) return dbPromise;
  dbPromise = new Promise((resolve) => {
    try {
      const req = indexedDB.open(DB_NAME, DB_VERSION);
      req.onupgradeneeded = () => {
        const db = req.result;
        if (!db.objectStoreNames.contains(STORE_NAME)) {
          const store = db.createObjectStore(STORE_NAME, { keyPath: 'id' });
          store.createIndex('projectId', 'projectId', { unique: false });
          store.createIndex('project_path', ['projectId', 'path'], { unique: true });
        } else {
          const store = req.transaction!.objectStore(STORE_NAME);
          const cursor = store.openCursor();
          cursor.onsuccess = () => {
            const item = cursor.result;
            if (!item) return;
            const entry = item.value as VfsEntry;
            const path = normalizePath(entry.path);
            item.update({ ...entry, path, name: getBaseName(path), parentPath: getParentPath(path) });
            item.continue();
          };
        }
      };
      req.onsuccess = () => resolve(req.result);
      req.onerror = () => resolve(null);
    } catch {
      resolve(null);
    }
  });
  return dbPromise;
}

export async function listEntries(projectId: string): Promise<VfsEntry[]> {
  const db = await openDb();
  if (!db) {
    return Array.from(memoryStore.values())
      .filter((e) => e.projectId === projectId)
      .sort(sortEntries);
  }
  return new Promise((resolve) => {
    const tx = db.transaction(STORE_NAME, 'readonly');
    const idx = tx.objectStore(STORE_NAME).index('projectId');
    const req = idx.getAll(projectId);
    req.onsuccess = () => {
      const items = (req.result as VfsEntry[]) ?? [];
      resolve(items.sort(sortEntries));
    };
    req.onerror = () => resolve([]);
  });
}

function sortEntries(a: VfsEntry, b: VfsEntry): number {
  const pathA = a.path.toLowerCase();
  const pathB = b.path.toLowerCase();
  if (pathA === pathB) return 0;
  // Сначала папки внутри одного уровня
  if (a.parentPath === b.parentPath && a.kind !== b.kind) {
    if (a.kind === 'folder') return -1;
    if (b.kind === 'folder') return 1;
  }
  return pathA.localeCompare(pathB, 'ru');
}

export async function getEntry(projectId: string, path: string): Promise<VfsEntry | null> {
  const norm = normalizePath(path);
  const db = await openDb();
  if (!db) {
    for (const e of memoryStore.values()) {
      if (e.projectId === projectId && e.path === norm) return e;
    }
    return null;
  }
  return new Promise((resolve) => {
    const tx = db.transaction(STORE_NAME, 'readonly');
    const idx = tx.objectStore(STORE_NAME).index('project_path');
    const req = idx.get([projectId, norm]);
    req.onsuccess = () => resolve((req.result as VfsEntry) ?? null);
    req.onerror = () => resolve(null);
  });
}

export async function putEntry(
  projectId: string,
  path: string,
  kind: VfsKind,
  content?: string,
  mimeType?: string,
): Promise<VfsEntry> {
  const norm = normalizePath(path);
  const existing = await getEntry(projectId, norm);
  const entry: VfsEntry = {
    id: existing?.id ?? uid(),
    projectId,
    name: getBaseName(norm),
    path: norm,
    parentPath: getParentPath(norm),
    kind,
    mimeType: mimeType ?? existing?.mimeType,
    sizeBytes: kind === 'folder' ? 0 : content ? new Blob([content]).size : 0,
    content: kind === 'folder' ? undefined : (content ?? existing?.content ?? ''),
    updatedAt: new Date().toISOString(),
  };

  const db = await openDb();
  if (!db) {
    memoryStore.set(entry.id, entry);
    return entry;
  }

  return new Promise((resolve, reject) => {
    const tx = db.transaction(STORE_NAME, 'readwrite');
    tx.objectStore(STORE_NAME).put(entry);
    tx.oncomplete = () => resolve(entry);
    tx.onerror = () => reject(tx.error);
  });
}

export async function ensureFolder(projectId: string, path: string): Promise<VfsEntry> {
  const norm = normalizePath(path);
  const existing = await getEntry(projectId, norm);
  if (existing) return existing;
  return putEntry(projectId, norm, 'folder');
}

export async function deleteEntryRecursive(projectId: string, path: string): Promise<void> {
  const norm = normalizePath(path);
  const all = await listEntries(projectId);
  const toDelete = all.filter((e) => e.path === norm || e.path.startsWith(`${norm}/`));
  const db = await openDb();
  if (!db) {
    toDelete.forEach((e) => memoryStore.delete(e.id));
    return;
  }
  return new Promise((resolve, reject) => {
    const tx = db.transaction(STORE_NAME, 'readwrite');
    const store = tx.objectStore(STORE_NAME);
    toDelete.forEach((e) => store.delete(e.id));
    tx.oncomplete = () => resolve();
    tx.onerror = () => reject(tx.error);
  });
}

export async function deleteProjectEntries(projectId: string): Promise<void> {
  const all = await listEntries(projectId);
  const db = await openDb();
  if (!db) {
    all.forEach((e) => memoryStore.delete(e.id));
    return;
  }
  return new Promise((resolve) => {
    const tx = db.transaction(STORE_NAME, 'readwrite');
    const store = tx.objectStore(STORE_NAME);
    all.forEach((e) => store.delete(e.id));
    tx.oncomplete = () => resolve();
    tx.onerror = () => resolve();
  });
}

export async function renameEntry(projectId: string, oldPath: string, newName: string): Promise<VfsEntry | null> {
  const cleanName = newName.trim().replace(/[\\/]/g, '');
  if (!cleanName) return null;
  const normOld = normalizePath(oldPath);
  const parent = getParentPath(normOld);
  const normNew = parent === 'res://' ? `res://${cleanName}` : `${parent}/${cleanName}`;
  if (normOld === normNew) return getEntry(projectId, normOld);

  const all = await listEntries(projectId);
  const target = all.find((e) => e.path === normOld);
  if (!target) return null;

  const conflict = all.find((e) => e.path === normNew);
  if (conflict) return null;

  const updated: VfsEntry[] = [];
  for (const entry of all) {
    if (entry.path === normOld) {
      updated.push({
        ...entry,
        name: cleanName,
        path: normNew,
        parentPath: parent,
        kind: entry.kind === 'folder' ? 'folder' : inferKindFromName(cleanName),
        updatedAt: new Date().toISOString(),
      });
    } else if (target.kind === 'folder' && entry.path.startsWith(`${normOld}/`)) {
      const nextPath = normNew + entry.path.slice(normOld.length);
      updated.push({
        ...entry,
        path: nextPath,
        parentPath: getParentPath(nextPath),
        updatedAt: new Date().toISOString(),
      });
    }
  }

  const changedById = new Map(updated.map(e => [e.id, e]));
  for (const entry of all) {
    const current = changedById.get(entry.id) ?? entry;
    const remapped = remapEntryReferences(current, normOld, normNew);
    if (remapped !== current || changedById.has(entry.id)) changedById.set(entry.id, remapped);
  }
  updated.splice(0, updated.length, ...changedById.values());
  const db = await openDb();
  if (!db) {
    updated.forEach((e) => memoryStore.set(e.id, e));
    return updated.find(e => e.id === target.id) ?? null;
  }

  return new Promise((resolve, reject) => {
    const tx = db.transaction(STORE_NAME, 'readwrite');
    const store = tx.objectStore(STORE_NAME);
    updated.forEach((e) => store.put(e));
    tx.oncomplete = () => resolve(updated.find(e => e.id === target.id) ?? null);
    tx.onerror = () => reject(tx.error);
  });
}

export function readFileAsDataUrl(file: File): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(String(reader.result));
    reader.onerror = () => reject(reader.error);
    reader.readAsDataURL(file);
  });
}

export function readFileAsText(file: File): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(String(reader.result));
    reader.onerror = () => reject(reader.error);
    reader.readAsText(file);
  });
}

export function remapResourcePath(path: string, oldPath: string, newPath: string): string {
  if (path === oldPath) return newPath;
  if (path.startsWith(oldPath + '/')) return newPath + path.slice(oldPath.length);
  return path;
}

export function remapSceneReferences(scene: import('./types').SceneData, oldPath: string, newPath: string): void {
  const remap = (path: string) => remapResourcePath(path, oldPath, newPath);
  scene.path = remap(scene.path);
  for (const node of scene.spatial?.nodes ?? []) {
    if (node.assetPath) node.assetPath = remap(node.assetPath);
    if (node.scriptPath) node.scriptPath = remap(node.scriptPath);
  }
  for (const node of scene.nodes) {
    for (const key of ['texturePath', 'audioPath', 'scriptPath', 'logicPath', 'animPath'] as const) {
      const path = node.props[key];
      if (path) node.props[key] = remap(path);
    }
    if (node.props.spriteFrames) node.props.spriteFrames = node.props.spriteFrames.map(remap);
    for (const tile of node.props.tileMap?.tileSet.palette ?? []) {
      if (tile.texturePath) tile.texturePath = remap(tile.texturePath);
    }
  }
}

export function remapEntryReferences(entry: VfsEntry, oldPath: string, newPath: string): VfsEntry {
  if (!entry.content || (entry.kind !== 'scene' && entry.kind !== 'logic')) return entry;
  try {
    const data = JSON.parse(entry.content);
    const before = JSON.stringify(data);
    if (entry.kind === 'scene' && Array.isArray(data.nodes)) {
      remapSceneReferences(data, oldPath, newPath);
    } else if (entry.kind === 'logic' && Array.isArray(data.blocks)) {
      for (const block of data.blocks) {
        if (typeof block.params?.path === 'string') {
          block.params.path = remapResourcePath(block.params.path, oldPath, newPath);
        }
      }
    } else return entry;
    if (JSON.stringify(data) === before) return entry;
    const content = JSON.stringify(data, null, 2);
    return { ...entry, content, sizeBytes: new Blob([content]).size, updatedAt: new Date().toISOString() };
  } catch { return entry; }
}
