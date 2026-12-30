import {
  createDefaultAnimationClip,
  createDefaultLogicGraph,
  isLegacyPlatformerGraph,
  createEmptyScene,
  createPlatformerScene,
  createPlatformerScript,
  createTopDownScene,
  createTopDownScript,
} from './templates';
import type { ProjectLogicMode, ProjectRecord, ProjectTemplate, SceneData } from './types';
import { deleteProjectEntries, ensureFolder, getEntry, putEntry } from './vfs';

export { createEmptyScene, createPlatformerScene, createTopDownScene };

const STORAGE_KEY = 'ket_engine_projects_v2';
const LEGACY_KEY = 'ket_engine_projects_v1';

function uid(prefix: string): string {
  return `${prefix}_${Math.random().toString(36).slice(2, 9)}`;
}

function nowIso(): string {
  return new Date().toISOString();
}

export async function ensureProjectWorkspace(
  project: ProjectRecord,
  template: ProjectTemplate = 'empty',
): Promise<void> {
  await ensureFolder(project.id, 'res://scenes');
  await ensureFolder(project.id, 'res://assets');
  await ensureFolder(project.id, 'res://assets/sprites');
  await ensureFolder(project.id, 'res://scripts');
  await ensureFolder(project.id, 'res://logic');
  await ensureFolder(project.id, 'res://animations');

  const mainScene = await getEntry(project.id, project.mainScenePath);
  if (!mainScene) {
    const scene =
      template === 'demo'
        ? createPlatformerScene('MainScene', project.mainScenePath, project.mode)
        : template === 'topdown'
          ? createTopDownScene('MainScene', project.mainScenePath, project.mode)
          : createEmptyScene('MainScene', project.mainScenePath);
    await putEntry(project.id, project.mainScenePath, 'scene', JSON.stringify(scene, null, 2));
  }

  if (template === 'demo' || template === 'topdown') {
    const scriptEntry = await getEntry(project.id, 'res://scripts/player.js');
    if (!scriptEntry) {
      const code = template === 'topdown' ? createTopDownScript() : createPlatformerScript();
      await putEntry(project.id, 'res://scripts/player.js', 'script', code);
    }

    const logicEntry = await getEntry(project.id, 'res://logic/player.ketlogic');
    if (logicEntry?.content && template === 'demo' && project.mode === 'visual') {
      try {
        if (isLegacyPlatformerGraph(JSON.parse(logicEntry.content))) {
          await putEntry(project.id, logicEntry.path, 'logic', JSON.stringify(createDefaultLogicGraph('demo'), null, 2));
        }
      } catch {
        // Preserve invalid or user-edited files for manual recovery.
      }
    }
    if (!logicEntry) {
      await putEntry(
        project.id,
        'res://logic/player.ketlogic',
        'logic',
        JSON.stringify(createDefaultLogicGraph(template), null, 2),
      );
    }

    const animEntry = await getEntry(project.id, 'res://animations/idle_bob.ketanim');
    if (!animEntry) {
      await putEntry(
        project.id,
        'res://animations/idle_bob.ketanim',
        'animation',
        JSON.stringify(createDefaultAnimationClip(), null, 2),
      );
    }
  }

  const cfgEntry = await getEntry(project.id, 'res://project.ket.json');
  if (!cfgEntry) {
    await putEntry(
      project.id,
      'res://project.ket.json',
      'config',
      JSON.stringify(
        {
          name: project.name,
          mode: project.mode,
          template,
          mainScene: project.mainScenePath,
          viewport: { width: project.viewportWidth, height: project.viewportHeight },
        },
        null,
        2,
      ),
    );
  }
}

function seedProjects(): ProjectRecord[] {
  const now = nowIso();
  return [
    {
      id: 'proj_demo_platformer',
      name: 'Космический платформер',
      mode: 'code',
      template: 'demo',
      createdAt: now,
      updatedAt: now,
      mainScenePath: 'res://scenes/main.ketscene',
      activeScenePath: 'res://scenes/main.ketscene',
      viewportWidth: 1280,
      viewportHeight: 720,
    },
    {
      id: 'proj_demo_topdown',
      name: 'Top-Down Пример',
      mode: 'code',
      template: 'topdown',
      createdAt: now,
      updatedAt: now,
      mainScenePath: 'res://scenes/main.ketscene',
      activeScenePath: 'res://scenes/main.ketscene',
      viewportWidth: 1280,
      viewportHeight: 720,
    },
  ];
}

export function loadProjects(): ProjectRecord[] {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (raw) {
      const parsed = JSON.parse(raw);
      if (Array.isArray(parsed)) return parsed;
    }

    const legacy = localStorage.getItem(LEGACY_KEY);
    if (legacy) {
      const oldList = JSON.parse(legacy) as Array<{
        id: string;
        name: string;
        mode: ProjectLogicMode;
        createdAt: string;
        updatedAt: string;
      }>;
      if (Array.isArray(oldList) && oldList.length > 0) {
        const migrated: ProjectRecord[] = oldList.map((p) => ({
          id: p.id,
          name: p.name,
          mode: p.mode === 'code' ? 'code' : 'visual',
          template: 'demo',
          createdAt: p.createdAt || nowIso(),
          updatedAt: p.updatedAt || nowIso(),
          mainScenePath: 'res://scenes/main.ketscene',
          activeScenePath: 'res://scenes/main.ketscene',
          viewportWidth: 1280,
          viewportHeight: 720,
        }));
        saveProjects(migrated);
        return migrated;
      }
    }

    const seeded = seedProjects();
    saveProjects(seeded);
    return seeded;
  } catch {
    return [];
  }
}

export function saveProjects(projects: ProjectRecord[]): void {
  localStorage.setItem(STORAGE_KEY, JSON.stringify(projects));
}

export function updateProjectRecord(projectId: string, patch: Partial<ProjectRecord>): ProjectRecord | null {
  const projects = loadProjects();
  let updated: ProjectRecord | null = null;
  const next = projects.map((p) => {
    if (p.id !== projectId) return p;
    updated = { ...p, ...patch, updatedAt: nowIso() };
    return updated;
  });
  saveProjects(next);
  return updated;
}

export async function createProject(
  name: string,
  mode: ProjectLogicMode,
  importedFiles: Array<{ name: string; content: string; kind: 'image' | 'audio' | 'config'; mimeType?: string }> = [],
  template: ProjectTemplate = 'empty',
  projectFolder?: string,
): Promise<ProjectRecord> {
  const projects = loadProjects();
  const timestamp = nowIso();
  const project: ProjectRecord = {
    id: uid('proj'),
    name: name.trim(),
    mode,
    template,
    projectFolder: projectFolder?.trim() || undefined,
    createdAt: timestamp,
    updatedAt: timestamp,
    mainScenePath: 'res://scenes/main.ketscene',
    activeScenePath: 'res://scenes/main.ketscene',
    viewportWidth: 1280,
    viewportHeight: 720,
  };
  await ensureProjectWorkspace(project, template);
  for (const file of importedFiles) {
    const folder = file.kind === 'image' ? 'res://assets/sprites' : 'res://assets';
    await putEntry(project.id, `${folder}/${file.name}`, file.kind, file.content, file.mimeType);
  }
  projects.unshift(project);
  saveProjects(projects);
  return project;
}

export function renameProject(projectId: string, newName: string): ProjectRecord[] {
  const projects = loadProjects().map((project) =>
    project.id === projectId ? { ...project, name: newName.trim(), updatedAt: nowIso() } : project,
  );
  saveProjects(projects);
  return projects;
}

export async function deleteProject(projectId: string): Promise<ProjectRecord[]> {
  await deleteProjectEntries(projectId);
  const projects = loadProjects().filter((project) => project.id !== projectId);
  saveProjects(projects);
  return projects;
}

export function formatDate(iso: string): string {
  try {
    return new Date(iso).toLocaleString('ru-RU', {
      day: '2-digit',
      month: '2-digit',
      year: 'numeric',
      hour: '2-digit',
      minute: '2-digit',
    });
  } catch {
    return iso;
  }
}

export function parseSceneJson(raw: string | undefined, fallbackPath: string): SceneData {
  if (!raw) return createEmptyScene('MainScene', fallbackPath);
  try {
    const parsed = JSON.parse(raw) as Partial<SceneData>;
    return {
      spatial: parsed.spatial,
      id: parsed.id || uid('scene'),
      name: parsed.name || 'Scene',
      path: fallbackPath,
      backgroundColor: parsed.backgroundColor || '#16161a',
      nodes: Array.isArray(parsed.nodes) ? parsed.nodes : [],
    };
  } catch {
    return createEmptyScene('MainScene', fallbackPath);
  }
}
