import { createNode } from './node-catalog';
import type {
  AnimationClip,
  LogicGraph,
  ProjectLogicMode,
  ProjectTemplate,
  SceneData,
} from './types';

function uid(prefix: string): string {
  return `${prefix}_${Math.random().toString(36).slice(2, 9)}`;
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

export function createPlatformerScene(
  name = 'MainScene',
  path = 'res://scenes/main.ketscene',
  mode: ProjectLogicMode = 'code',
): SceneData {
  const root = createNode('Node2D', name, null, { id: 'node_root' });
  const camera = createNode('Camera2D', 'MainCamera', root.id, {
    id: 'node_camera',
    position: { x: 0, y: 0 },
    props: {
      active: true,
      zoom: 1,
      followTarget: 'Player',
      followSmooth: 0.2,
      limitLeft: -220,
      limitRight: 520,
    },
  });
  const ground = createNode('StaticBody2D', 'Ground', root.id, {
    id: 'node_ground',
    position: { x: 120, y: 150 },
    props: { width: 960, height: 36, color: '#334155', solid: true },
  });
  const plat1 = createNode('StaticBody2D', 'Platform_1', root.id, {
    id: 'node_plat_1',
    position: { x: 180, y: 40 },
    props: { width: 170, height: 22, color: '#475569', solid: true },
  });
  const plat2 = createNode('StaticBody2D', 'Platform_2', root.id, {
    id: 'node_plat_2',
    position: { x: 400, y: -40 },
    props: { width: 170, height: 22, color: '#475569', solid: true },
  });
  const coin1 = createNode('Area2D', 'Coin_1', root.id, {
    id: 'node_coin_1',
    position: { x: 180, y: 0 },
    props: { width: 26, height: 26, color: '#eab308', colliderShape: 'circle', colliderRadius: 13, isTrigger: true },
  });
  const coin2 = createNode('Area2D', 'Coin_2', root.id, {
    id: 'node_coin_2',
    position: { x: 400, y: -80 },
    props: { width: 26, height: 26, color: '#eab308', colliderShape: 'circle', colliderRadius: 13, isTrigger: true },
  });
  const player = createNode('CharacterBody2D', 'Player', root.id, {
    id: 'node_player',
    position: { x: -40, y: 80 },
    props: {
      width: 44,
      height: 54,
      color: '#f97316',
      moveSpeed: 240,
      gravity: 680,
      solid: true,
      scriptPath: mode === 'code' ? 'res://scripts/player.js' : undefined,
      logicPath: mode === 'visual' ? 'res://logic/player.ketlogic' : undefined,
    },
  });
  const title = createNode('Label', 'HUD_Title', root.id, {
    id: 'node_label',
    position: { x: -240, y: -155 },
    props: { text: '← → / A D — бег, Пробел — прыжок', fontSize: 16, color: '#ececec', zIndex: 20 },
  });
  const score = createNode('Label', 'HUD_Score', root.id, {
    id: 'node_score',
    position: { x: -240, y: -130 },
    props: { text: 'Очки: 0', fontSize: 16, color: '#eab308', zIndex: 20 },
  });

  return {
    id: uid('scene'),
    name,
    path,
    backgroundColor: '#14171f',
    nodes: [root, camera, ground, plat1, plat2, coin1, coin2, player, title, score],
  };
}

export function createTopDownScene(
  name = 'MainScene',
  path = 'res://scenes/main.ketscene',
  mode: ProjectLogicMode = 'code',
): SceneData {
  const root = createNode('Node2D', name, null, { id: 'node_root' });
  const camera = createNode('Camera2D', 'MainCamera', root.id, {
    id: 'node_camera',
    position: { x: 0, y: 0 },
    props: { active: true, zoom: 1, followTarget: 'Player', followSmooth: 0.2 },
  });
  const wallTop = createNode('StaticBody2D', 'Wall_Top', root.id, {
    id: 'node_wt',
    position: { x: 0, y: -150 },
    props: { width: 560, height: 24, color: '#334155', solid: true },
  });
  const wallBottom = createNode('StaticBody2D', 'Wall_Bottom', root.id, {
    id: 'node_wb',
    position: { x: 0, y: 150 },
    props: { width: 560, height: 24, color: '#334155', solid: true },
  });
  const wallLeft = createNode('StaticBody2D', 'Wall_Left', root.id, {
    id: 'node_wl',
    position: { x: -270, y: 0 },
    props: { width: 24, height: 320, color: '#334155', solid: true },
  });
  const wallRight = createNode('StaticBody2D', 'Wall_Right', root.id, {
    id: 'node_wr',
    position: { x: 270, y: 0 },
    props: { width: 24, height: 320, color: '#334155', solid: true },
  });
  const zone = createNode('Area2D', 'GoalZone', root.id, {
    id: 'node_goal',
    position: { x: 160, y: 0 },
    props: { width: 72, height: 72, color: '#22c55e', isTrigger: true },
  });
  const player = createNode('CharacterBody2D', 'Player', root.id, {
    id: 'node_player',
    position: { x: -120, y: 0 },
    props: {
      width: 40,
      height: 40,
      color: '#38bdf8',
      colliderShape: 'circle',
      colliderRadius: 20,
      moveSpeed: 220,
      gravity: 0,
      solid: true,
      scriptPath: mode === 'code' ? 'res://scripts/player.js' : undefined,
      logicPath: mode === 'visual' ? 'res://logic/player.ketlogic' : undefined,
    },
  });
  const title = createNode('Label', 'HUD_Title', root.id, {
    id: 'node_label',
    position: { x: -245, y: -128 },
    props: { text: 'Top-Down: WASD или стрелки', fontSize: 16, color: '#ececec', zIndex: 20 },
  });
  return {
    id: uid('scene'),
    name,
    path,
    backgroundColor: '#131918',
    nodes: [root, camera, wallTop, wallBottom, wallLeft, wallRight, zone, player, title],
  };
}

export function createPlatformerScript(): string {
  return `let vy = 0;
let grounded = false;
let jumpHeld = false;
let score = 0;

function onStart() {
  log("Platformer started!");
}

function onUpdate(dt) {
  const speed = node.props.moveSpeed ?? 240;
  const gravity = node.props.gravity ?? 680;
  const hw = (node.props.width ?? 44) * Math.abs(node.scale.x) / 2;
  const hh = (node.props.height ?? 54) * Math.abs(node.scale.y) / 2;
  const solids = scene.nodes.filter(n => n.type === "StaticBody2D" && n.visible &&
    n.props.solid !== false && n.parentId === node.parentId);
  const bounds = n => ({
    x: n.position.x, y: n.position.y,
    hw: (n.props.width ?? 100) * Math.abs(n.scale.x) / 2,
    hh: (n.props.height ?? 24) * Math.abs(n.scale.y) / 2
  });
  const right = input.isDown("ArrowRight") || input.isDown("KeyD");
  const left = input.isDown("ArrowLeft") || input.isDown("KeyA");
  const oldX = node.position.x;
  node.position.x += (Number(right) - Number(left)) * speed * dt;
  for (const solid of solids) {
    const b = bounds(solid);
    if (Math.abs(node.position.y - b.y) >= hh + b.hh ||
        Math.abs(node.position.x - b.x) >= hw + b.hw) continue;
    node.position.x = oldX <= b.x ? b.x - b.hw - hw : b.x + b.hw + hw;
  }
  const jump = input.isDown("Space") || input.isDown("ArrowUp") || input.isDown("KeyW");
  if (jump && !jumpHeld && grounded) vy = -380;
  jumpHeld = jump;
  vy += gravity * dt;
  const oldY = node.position.y;
  node.position.y += vy * dt;
  grounded = false;
  for (const solid of solids) {
    const b = bounds(solid);
    if (Math.abs(node.position.x - b.x) >= hw + b.hw) continue;
    const top = b.y - b.hh, bottom = b.y + b.hh;
    if (vy >= 0 && oldY + hh <= top + 0.01 && node.position.y + hh >= top) {
      node.position.y = top - hh;
      vy = 0;
      grounded = true;
    } else if (vy < 0 && oldY - hh >= bottom && node.position.y - hh <= bottom) {
      node.position.y = bottom + hh;
      vy = 0;
    }
  }
  for (const coin of scene.nodes) {
    if (!coin.visible || !coin.name.startsWith("Coin_") || coin.parentId !== node.parentId) continue;
    if (Math.hypot(node.position.x - coin.position.x, node.position.y - coin.position.y) < hw + 18) {
      coin.visible = false;
      score += 1;
      const hud = scene.getNode("HUD_Score");
      if (hud) hud.props.text = "Score: " + score;
      log("Coin collected: " + score);
    }
  }
}
`;
}

export function createTopDownScript(): string {
  return `// Top-Down: плавное движение в 4 стороны и границы комнаты
function onStart() {
  log("Top-Down запущен!");
}

function onUpdate(dt) {
  const speed = node.props.moveSpeed || 220;
  let dx = 0;
  let dy = 0;
  if (input.isDown("ArrowRight") || input.isDown("KeyD")) dx += 1;
  if (input.isDown("ArrowLeft") || input.isDown("KeyA")) dx -= 1;
  if (input.isDown("ArrowDown") || input.isDown("KeyS")) dy += 1;
  if (input.isDown("ArrowUp") || input.isDown("KeyW")) dy -= 1;

  const len = Math.hypot(dx, dy);
  if (len > 0) {
    dx /= len;
    dy /= len;
  }
  node.position.x = Math.max(-236, Math.min(236, node.position.x + dx * speed * dt));
  node.position.y = Math.max(-116, Math.min(116, node.position.y + dy * speed * dt));
}
`;
}

export function createDefaultLogicGraph(template: ProjectTemplate = 'demo'): LogicGraph {
  if (template === 'topdown') {
    return {
      blocks: [
        { id: 'b_start', kind: 'on_start', x: 36, y: 46, params: {} },
        { id: 'b_log', kind: 'log', x: 260, y: 46, params: { text: 'Top-Down готов!' } },
        { id: 'b_r', kind: 'on_key', x: 36, y: 150, params: { key: 'ArrowRight' } },
        { id: 'b_mr', kind: 'move_by', x: 260, y: 146, params: { dx: '220', dy: '0' } },
        { id: 'b_l', kind: 'on_key', x: 36, y: 246, params: { key: 'ArrowLeft' } },
        { id: 'b_ml', kind: 'move_by', x: 260, y: 242, params: { dx: '-220', dy: '0' } },
        { id: 'b_u', kind: 'on_key', x: 36, y: 342, params: { key: 'ArrowUp' } },
        { id: 'b_mu', kind: 'move_by', x: 260, y: 338, params: { dx: '0', dy: '-220' } },
        { id: 'b_d', kind: 'on_key', x: 36, y: 438, params: { key: 'ArrowDown' } },
        { id: 'b_md', kind: 'move_by', x: 260, y: 434, params: { dx: '0', dy: '220' } },
      ],
      edges: [
        { id: 'e_1', from: 'b_start', to: 'b_log' },
        { id: 'e_2', from: 'b_r', to: 'b_mr' },
        { id: 'e_3', from: 'b_l', to: 'b_ml' },
        { id: 'e_4', from: 'b_u', to: 'b_mu' },
        { id: 'e_5', from: 'b_d', to: 'b_md' },
      ],
    };
  }

  return {
    blocks: [
      { id: 'b_start', kind: 'on_start', x: 36, y: 56, params: {} },
      { id: 'b_log', kind: 'log', x: 270, y: 56, params: { text: 'Scene started' } },
      { id: 'b_update', kind: 'on_update', x: 36, y: 196, params: {} },
      { id: 'b_platformer', kind: 'platformer_move', x: 270, y: 196, params: {} },
    ],
    edges: [
      { id: 'e_1', from: 'b_start', to: 'b_log' },
      { id: 'e_2', from: 'b_update', to: 'b_platformer' },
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

// Recognize the original stock platformer graph before upgrading it.
// Edited graphs are left untouched.
export function isLegacyPlatformerGraph(graph: LogicGraph): boolean {
  const expected: Record<string, { kind: string; params: Record<string, string> }> = {
    b_start: { kind: 'on_start', params: {} },
    b_log: { kind: 'log', params: { text: 'Сцена запущена!' } },
    b_key_r: { kind: 'on_key', params: { key: 'ArrowRight' } },
    b_move_r: { kind: 'move_by', params: { dx: '220', dy: '0' } },
    b_key_l: { kind: 'on_key', params: { key: 'ArrowLeft' } },
    b_move_l: { kind: 'move_by', params: { dx: '-220', dy: '0' } },
  };
  const edges = ['b_start>b_log', 'b_key_r>b_move_r', 'b_key_l>b_move_l'];
  return Array.isArray(graph.blocks) && Array.isArray(graph.edges) &&
    graph.blocks.length === Object.keys(expected).length && graph.edges.length === edges.length &&
    graph.blocks.every(b => {
      const e = expected[b.id];
      return e && e.kind === b.kind && b.params &&
        Object.keys(b.params).length === Object.keys(e.params).length &&
        Object.entries(e.params).every(([key, value]) => b.params[key] === value);
    }) && new Set(graph.blocks.map(b => b.id)).size === Object.keys(expected).length &&
    edges.every(pair => graph.edges.some(e => e.from + '>' + e.to === pair));
}
