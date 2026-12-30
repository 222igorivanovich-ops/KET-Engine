import { test } from 'node:test';
import assert from 'node:assert/strict';
import { normalizePath, getParentPath, getBaseName } from '../src/core/vfs';
import { canReparent, localToWorld, worldToLocal, safeParent } from '../src/core/scene-graph';
import { advanceState, evaluateTransition, sampleTrackValue } from '../src/core/systems/animation';
import { compileLogicGraph, LogicSystem } from '../src/core/logic-system';
import { SceneHistory } from '../src/core/systems/history';
import type { SceneNode, AnimStateMachine, SceneData } from '../src/core/types';

const node = (id: string, parentId: string | null = null): SceneNode => ({
  id, name: id, type: 'Node2D', parentId, position: { x: 10, y: 20 },
  scale: { x: 1, y: 1 }, rotation: 0, visible: true, props: {},
});
test('resource paths remain canonical', () => {
  assert.equal(normalizePath('res://scripts//a.js'), 'res://scripts/a.js');
  assert.equal(normalizePath('res:/scripts/a.js'), 'res://scripts/a.js');
  assert.equal(normalizePath('res://'), 'res://');
  assert.equal(getParentPath('res://scripts/a.js'), 'res://scripts');
  assert.equal(getBaseName('res://scripts/a.js'), 'a.js');
});
test('parent transforms and cycle prevention', () => {
  const a = node('a'), b = node('b', 'a');
  a.rotation = 90; a.scale = { x: 2, y: 3 };
  const map = new Map([[a.id, a], [b.id, b]]);
  const p = localToWorld({ x: 3, y: 4 }, b, map);
  const q = worldToLocal(p, b, map);
  assert.ok(Math.abs(q.x - 3) < 1e-8 && Math.abs(q.y - 4) < 1e-8);
  assert.equal(canReparent(a, 'b', [a, b]), false);
  a.parentId = 'b';
  assert.equal(safeParent(b, map), null);
});
test('animation transitions and interpolation', () => {
  const m: AnimStateMachine = { initialStateId: 'idle',
    states: [{ id: 'idle', name: 'Idle', clipName: 'idle' }, { id: 'run', name: 'Run', clipName: 'run' }],
    transitions: [{ id: 't', from: 'idle', to: 'run', condition: 'speed > 0' }] };
  assert.equal(advanceState(m, null, { speed: 2 }), 'run');
  assert.equal(evaluateTransition('moving == false', { moving: false }), true);
  assert.equal(evaluateTransition('unknown', {}), false);
  assert.equal(sampleTrackValue([{ time: 0, value: 0 }, { time: 2, value: 10 }], 1), 5);
});
test('visual logic requests a scene change', () => {
  const n = node('n');
  let path = '';
  const graph = { blocks: [
    { id: 'a', kind: 'on_start' as const, x: 0, y: 0, params: {} },
    { id: 'b', kind: 'load_scene' as const, x: 0, y: 0, params: { path: 'res://next' } },
  ], edges: [{ id: 'e', from: 'a', to: 'b' }] };
  const logic = new LogicSystem(new Map([[n.id, n]]), null, new Set(), p => { path = p; });
  logic.executeLogicTrigger(compileLogicGraph(n, graph), 'on_start', 0, () => {});
  assert.equal(path, 'res://next');
});
test('history snapshots are independent', () => {
  const scene: SceneData = { id: 's', name: 's', path: 'res://s', backgroundColor: '#000000', nodes: [node('a')] };
  const history = new SceneHistory(); history.push(scene);
  scene.nodes[0].position.x = 99;
  assert.equal(history.undo(scene)?.nodes[0].position.x, 10);
});

import { createPlatformerScene, createPlatformerScript } from '../src/core/templates';

test('platformer template lands, jumps and moves without losing its position', () => {
  const scene = createPlatformerScene();
  const player = scene.nodes.find(n => n.name === 'Player')!;
  const keys = new Set<string>();
  const factory = new Function('node', 'scene', 'input', 'log',
    createPlatformerScript() + '\nreturn {onStart,onUpdate};');
  const hooks = factory(player, { nodes: scene.nodes, getNode: (name: string) => scene.nodes.find(n => n.name === name) },
    { isDown: (key: string) => keys.has(key) }, () => {});
  hooks.onStart();
  for (let i = 0; i < 120; i++) hooks.onUpdate(1 / 60);
  const floorY = player.position.y;
  assert.ok(Math.abs(floorY - 105) < 0.01);
  keys.add('Space'); keys.add('ArrowRight');
  for (let i = 0; i < 12; i++) hooks.onUpdate(1 / 60);
  assert.ok(player.position.y < floorY - 30);
  assert.ok(player.position.x > -40);
  keys.clear();
  for (let i = 0; i < 120; i++) hooks.onUpdate(1 / 60);
  assert.ok(Number.isFinite(player.position.y));
});

import { stepPlatformer } from '../src/core/systems/platformer';
import { createDefaultLogicGraph } from '../src/core/templates';

test('visual platformer lands, jumps once per press and hits walls', () => {
  const scene = createPlatformerScene('Main', 'res://main', 'visual');
  const player = scene.nodes.find(n => n.name === 'Player')!;
  const state = { velocityY: 0, grounded: false, jumpHeld: false };
  const keys = new Set<string>();
  for (let i = 0; i < 120; i++) stepPlatformer(player, scene.nodes, keys, state, 1 / 60);
  assert.equal(state.grounded, true);
  assert.equal(player.position.y, 105);
  keys.add('Space');
  for (let i = 0; i < 12; i++) stepPlatformer(player, scene.nodes, keys, state, 1 / 60);
  assert.ok(player.position.y < 75);
  for (let i = 0; i < 180; i++) stepPlatformer(player, scene.nodes, keys, state, 1 / 60);
  assert.equal(state.grounded, true);
  const wall = node('wall', player.parentId);
  wall.type = 'StaticBody2D';
  wall.position = { x: player.position.x + 50, y: player.position.y };
  wall.props = { width: 20, height: 100 };
  keys.clear(); keys.add('ArrowRight');
  for (let i = 0; i < 30; i++) stepPlatformer(player, [...scene.nodes, wall], keys, state, 1 / 60);
  assert.ok(player.position.x <= wall.position.x - 32 + 0.01);
  assert.ok(createDefaultLogicGraph('demo').blocks.some(b => b.kind === 'platformer_move'));
});

import { bodiesOverlap, createPhysicsWorld, stepPhysicsWorld } from '../src/core/systems/physics2d';

test('rigid bodies land on static bodies', () => {
  const floor = node('floor'); floor.type = 'StaticBody2D';
  floor.position = { x: 0, y: 100 }; floor.props = { width: 300, height: 20 };
  const body = node('body'); body.type = 'RigidBody2D';
  body.position = { x: 0, y: 0 }; body.props = { width: 20, height: 20 };
  const world = createPhysicsWorld([floor, body]);
  for (let i = 0; i < 240; i++) stepPhysicsWorld(world, [floor, body], 1 / 60);
  assert.ok(body.position.y <= 80.01);
});
test('area re-entry fires after visibility changes', () => {
  const area = node('area'); area.type = 'Area2D';
  const actor = node('actor'); actor.type = 'CharacterBody2D';
  const world = createPhysicsWorld([area, actor]);
  let count = 0;
  const tick = () => stepPhysicsWorld(world, [area, actor], 1 / 60, () => count++);
  tick(); tick(); area.visible = false; tick(); area.visible = true; tick();
  assert.equal(count, 2);
});
test('circle and box overlap handles separation', () => {
  const a = node('a'), b = node('b');
  a.props = { colliderShape: 'circle', colliderRadius: 5 };
  b.props = { width: 10, height: 10 };
  assert.equal(bodiesOverlap(a, b), true);
  b.position.x += 20;
  assert.equal(bodiesOverlap(a, b), false);
});

import { isLegacyPlatformerGraph } from '../src/core/templates';
test('legacy graph migration preserves edited graphs', () => {
  const graph = {
    blocks: [
      { id: 'b_start', kind: 'on_start' as const, x: 0, y: 0, params: {} },
      { id: 'b_log', kind: 'log' as const, x: 0, y: 0, params: { text: 'Сцена запущена!' } },
      { id: 'b_key_r', kind: 'on_key' as const, x: 0, y: 0, params: { key: 'ArrowRight' } },
      { id: 'b_move_r', kind: 'move_by' as const, x: 0, y: 0, params: { dx: '220', dy: '0' } },
      { id: 'b_key_l', kind: 'on_key' as const, x: 0, y: 0, params: { key: 'ArrowLeft' } },
      { id: 'b_move_l', kind: 'move_by' as const, x: 0, y: 0, params: { dx: '-220', dy: '0' } },
    ],
    edges: [
      { id: '1', from: 'b_start', to: 'b_log' },
      { id: '2', from: 'b_key_r', to: 'b_move_r' },
      { id: '3', from: 'b_key_l', to: 'b_move_l' },
    ],
  };
  assert.equal(isLegacyPlatformerGraph(graph), true);
  graph.blocks[3].params.dx = '300';
  assert.equal(isLegacyPlatformerGraph(graph), false);
});

test('history isolates animation parameters', () => {
  const n = node('a'); n.props.animationParameters = { moving: false };
  const scene: SceneData = { id: 's', name: 's', path: 'res://s', backgroundColor: '#000', nodes: [n] };
  const history = new SceneHistory(); history.push(scene);
  n.props.animationParameters.moving = true;
  assert.equal(history.undo(scene)?.nodes[0].props.animationParameters?.moving, false);
});

import { importProjectBackup } from '../src/core/backup';
test('backup rejects duplicate and traversal paths before writing', async () => {
  const project = { name: 'Test', mainScenePath: 'res://main', activeScenePath: 'res://main',
    viewportWidth: 100, viewportHeight: 100 };
  const file = (paths: string[]) => new File([JSON.stringify({
    format: 'ket-backup-v1', project, entries: paths.map(path => ({ path, kind: 'script', content: '' })),
  })], 'backup.json');
  await assert.rejects(importProjectBackup(file(['res://scripts/../bad.js'])));
  await assert.rejects(importProjectBackup(file(['res://a.js', 'res:/a.js'])));
});

import { cloneSubtree } from '../src/core/scene-graph';
test('duplicate subtree remaps parents, targets and independent properties', () => {
  const root = node('root'), child = node('child', 'root'), camera = node('cam', 'root');
  camera.props.followTarget = 'child';
  child.props.animationParameters = { moving: false };
  let id = 0;
  const copies = cloneSubtree('root', [root, child, camera], null, () => String(++id));
  assert.equal(copies.length, 3);
  assert.equal(copies[1].parentId, copies[0].id);
  assert.equal(copies[2].props.followTarget, copies[1].name);
  copies[1].props.animationParameters!.moving = true;
  assert.equal(child.props.animationParameters.moving, false);
  assert.equal(copies[1].position.x, child.position.x);
});

import { parseSceneJson } from '../src/core/storage';
test('renamed scene uses its current VFS path when loaded', () => {
  const scene = parseSceneJson(JSON.stringify({ id: 's', name: 's', path: 'res://old.ketscene', nodes: [] }), 'res://new.ketscene');
  assert.equal(scene.path, 'res://new.ketscene');
});

import { putEntry, getEntry, renameEntry, ensureFolder } from '../src/core/vfs';
test('renaming a resource updates scene and logic references', async () => {
  const n = node('player'); n.props.scriptPath = 'res://scripts/player.js';
  const scene = { id: 's', name: 's', path: 'res://main.ketscene', backgroundColor: '#000', nodes: [n] };
  await ensureFolder('rename-test', 'res://scripts');
  await putEntry('rename-test', 'res://scripts/player.js', 'script', 'function onUpdate() {}');
  await putEntry('rename-test', scene.path, 'scene', JSON.stringify(scene));
  await putEntry('rename-test', 'res://logic/test.ketlogic', 'logic',
    JSON.stringify({ blocks: [{ params: { path: 'res://scripts/player.js' } }] }));
  await renameEntry('rename-test', 'res://scripts', 'code');
  const updated = JSON.parse((await getEntry('rename-test', scene.path))!.content!);
  assert.equal(updated.nodes[0].props.scriptPath, 'res://code/player.js');
  assert.equal(JSON.parse((await getEntry('rename-test', 'res://logic/test.ketlogic'))!.content!).blocks[0].params.path,
    'res://code/player.js');
  assert.ok(await getEntry('rename-test', 'res://code/player.js'));
});

import { newSpatialNode, newSpatialScene } from '../src/3d/model/types';

test('spatial scene nodes have independent transforms and unique names', () => {
  const scene = newSpatialScene();
  const a = newSpatialNode('sphere', scene.nodes);
  scene.nodes.push(a);
  const b = newSpatialNode('sphere', scene.nodes);
  assert.notEqual(a.id, b.id);
  assert.notEqual(a.name, b.name);
  a.position.x = 5;
  assert.equal(b.position.x, 0);
  assert.equal(scene.nodes[0].physics, 'static');
});

test('history preserves independent spatial scene snapshots', () => {
  const scene: SceneData = { id: 's', name: 's', path: 'res://s', backgroundColor: '#000000', nodes: [], spatial: newSpatialScene() };
  const history = new SceneHistory();
  history.push(scene);
  scene.spatial!.nodes[0].position.y = 42;
  assert.equal(history.undo(scene)?.spatial?.nodes[0].position.y, -0.5);
});
