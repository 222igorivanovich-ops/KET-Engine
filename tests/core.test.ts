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
