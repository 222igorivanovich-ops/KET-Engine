import { createNode } from './node-catalog';
import type {
  AnimationClip,
  LogicGraph,
  ProjectLogicMode,
  ProjectRecord,
  SceneData,
} from './types';
import { deleteProjectEntries, ensureFolder, getEntry, putEntry } from './vfs';

const STORAGE_KEY = 'ket_engine_projects_v2';
const LEGACY_KEY = 'ket_engine_projects_v1';

function uid(prefix: string): string {
  return `${prefix}_${Math.random().toString(36).slice(2, 9)}`;
}

function nowIso(): string {
  return new Date().toISOString();
}

export function createEmptyScene(name = 'MainScene', path = 'res://scenes/main.ketscene'): SceneData {
  const root = createNode('Node2D', name, null, { id: 'node_root' });
  return {
    id: uid('scene'),
    name,
    path,
    backgroundColor: '#16161a',
    nodes: [root],
  };
}

export function createDefaultScene(name = 'MainScene', path = 'res://scenes/main.ketscene', mode: ProjectLogicMode = 'code'): SceneData {
  const root = createNode('Node2D', name, null, { id: 'node_root' });
  const camera = createNode('Camera2D', 'MainCamera', root.id, {
    id: 'node_camera',
    position: { x: 0, y: 0 },
  });
  const ground = createNode('StaticBody2D', 'Ground', root.id, {
    id: 'node_ground',
    position: { x: 0, y: 140 },
    props: { width: 520, height: 36, color: '#334155', solid: true },
  });
  const player = createNode('CharacterBody2D', 'Player', root.id, {
    id: 'node_player',
    position: { x: 0, y: 20 },
    props: {
      width: 48,
      height: 60,
      color: '#f97316',
      moveSpeed: 240,
      gravity: 560,
      solid: true,
      scriptPath: mode === 'code' ? 'res://scripts/player.js' : undefined,
      logicPath: mode === 'visual' ? 'res://logic/player.ketlogic' : undefined,
    },
  });
  const title = createNode('Label', 'HUD_Title', root.id, {
    id: 'node_label',
    position: { x: -240, y: -155 },
    props: { text: 'Управление: ← → / A D / Пробел', fontSize: 18, color: '#ececec' },
  });
  return {
    id: uid('scene'),
    name,
    path,
    backgroundColor: '#16161a',
    nodes: [root, camera, ground, player, title],
  };
}

export function createDefaultPlayerScript(): string {
  return `// Скрипт игрока KET Engine
// Доступно: node, scene, input, time, log(msg)
let vy = 0;

function onStart() {
  log("Игрок готов: " + node.name);
}

function onUpdate(dt) {
  const speed = node.props.moveSpeed || 240;
  let dx = 0;
  if (input.isDown("ArrowRight") || input.isDown("KeyD")) dx += 1;
  if (input.isDown("ArrowLeft") || input.isDown("KeyA")) dx -= 1;

  node.position.x += dx * speed * dt;

  // Простой прыжок
  const floorY = 92;
  vy += (node.props.gravity || 560) * dt;
  if ((input.isDown("Space") || input.isDown("ArrowUp") || input.isDown("KeyW")) && node.position.y >= floorY - 1) {
    vy = -310;
  }
  node.position.y += vy * dt;
  if (node.position.y > floorY) {
    node.position.y = floorY;
    vy = 0;
  }
}
`;
}

export function createDefaultLogicGraph(): LogicGraph {
  return {
    blocks: [
      { id: 'b_start', kind: 'on_start', x: 36, y: 56, params: {} },
      { id: 'b_log', kind: 'log', x: 270, y: 56, params: { text: 'Сцена запущена!' } },
      { id: 'b_key_r', kind: 'on_key', x: 36, y: 196, params: { key: 'ArrowRight' } },
      { id: 'b_move_r', kind: 'move_by', x: 270, y: 186, params: { dx: '220', dy: '0' } },
      { id: 'b_key_l', kind: 'on_key', x: 36, y: 316, params: { key: 'ArrowLeft' } },
      { id: 'b_move_l', kind: 'move_by', x: 270, y: 306, params: { dx: '-220', dy: '0' } },
    ],
    edges: [
      { id: 'e_1', from: 'b_start', to: 'b_log' },
      { id: 'e_2', from: 'b_key_r', to: 'b_move_r' },
      { id: 'e_3', from: 'b_key_l', to: 'b_move_l' },
    ],
  };
}

export function createDefaultAnimationClip(): AnimationClip {
  return {
    name: 'idle_bob',
    duration: 1.2,
    fps: 60,
    loop: true,
    tracks: [
      {
        id: 'tr_pos_y',
        nodeName: 'Player',
        property: 'position.y',
        keyframes: [
          { id: 'k1', time: 0, value: 20 },
          { id: 'k2', time: 0.6, value: -10 },
          { id: 'k3', time: 1.2, value: 20 },
        ],
      },
      {
        id: 'tr_rot',
        nodeName: 'Player',
        property: 'rotation',
        keyframes: [
          { id: 'k4', time: 0, value: 0 },
          { id: 'k5', time: 0.6, value: 8 },
          { id: 'k6', time: 1.2, value: 0 },
        ],
      },
    ],
  };
}

export async function ensureProjectWorkspace(
  project: ProjectRecord,
  template: 'empty' | 'demo' = 'empty',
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
        ? createDefaultScene('MainScene', project.mainScenePath, project.mode)
        : createEmptyScene('MainScene', project.mainScenePath);
    await putEntry(project.id, project.mainScenePath, 'scene', JSON.stringify(scene, null, 2));
  }

  if (template === 'demo') {
    const scriptEntry = await getEntry(project.id, 'res://scripts/player.js');
    if (!scriptEntry) {
      await putEntry(project.id, 'res://scripts/player.js', 'script', createDefaultPlayerScript());
    }

    const logicEntry = await getEntry(project.id, 'res://logic/player.ketlogic');
    if (!logicEntry) {
      await putEntry(project.id, 'res://logic/player.ketlogic', 'logic', JSON.stringify(createDefaultLogicGraph(), null, 2));
    }

    const animEntry = await getEntry(project.id, 'res://animations/idle_bob.ketanim');
    if (!animEntry) {
      await putEntry(project.id, 'res://animations/idle_bob.ketanim', 'animation', JSON.stringify(createDefaultAnimationClip(), null, 2));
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
      mode: 'visual',
      template: 'demo',
      createdAt: now,
      updatedAt: now,
      mainScenePath: 'res://scenes/main.ketscene',
      activeScenePath: 'res://scenes/main.ketscene',
      viewportWidth: 1280,
      viewportHeight: 720,
    },
    {
      id: 'proj_demo_shooter',
      name: 'Аркада 2D',
      mode: 'code',
      template: 'demo',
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

    // Мягкая миграция старых проектов v1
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
  template: 'empty' | 'demo' = 'empty',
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
  if (!raw) return createDefaultScene('MainScene', fallbackPath);
  try {
    const parsed = JSON.parse(raw) as Partial<SceneData>;
    return {
      id: parsed.id || uid('scene'),
      name: parsed.name || 'Scene',
      path: parsed.path || fallbackPath,
      backgroundColor: parsed.backgroundColor || '#16161a',
      nodes: Array.isArray(parsed.nodes) ? parsed.nodes : [],
    };
  } catch {
    return createDefaultScene('MainScene', fallbackPath);
  }
}
