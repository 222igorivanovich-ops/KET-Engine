import type { LogicGraph, SceneNode } from './types';
import { stepPlatformer, type PlatformerState } from './systems/platformer';
import type { AudioSystem } from './systems/audio';

interface CompiledLogicBlock {
  kind: LogicGraph['blocks'][number]['kind'];
  params: Record<string, string>;
  next: CompiledLogicBlock[];
}

export interface ActiveLogicRunner {
  node: SceneNode;
  onStart: CompiledLogicBlock[];
  onUpdate: CompiledLogicBlock[];
  onKey: CompiledLogicBlock[];
}

export function compileLogicGraph(node: SceneNode, graph: LogicGraph): ActiveLogicRunner {
  const blockMap = new Map<string, CompiledLogicBlock>();
  for (const b of graph.blocks) {
    blockMap.set(b.id, { kind: b.kind, params: b.params, next: [] });
  }
  for (const edge of graph.edges) {
    const from = blockMap.get(edge.from);
    const to = blockMap.get(edge.to);
    if (from && to) from.next.push(to);
  }
  const onStart: CompiledLogicBlock[] = [];
  const onUpdate: CompiledLogicBlock[] = [];
  const onKey: CompiledLogicBlock[] = [];
  for (const b of blockMap.values()) {
    if (b.kind === 'on_start') onStart.push(b);
    else if (b.kind === 'on_update') onUpdate.push(b);
    else if (b.kind === 'on_key') onKey.push(b);
  }
  return { node, onStart, onUpdate, onKey };
}

export class LogicSystem {
  private platformers = new Map<string, PlatformerState>();
  private logicVars = new Map<string, number>();
  private visitedPool = new Set<CompiledLogicBlock>();
  constructor(private nodeMap: Map<string, SceneNode>, private audioSystem: AudioSystem | null,
    private pressedKeys: Set<string>, private requestScene?: (path: string) => void) {}
  executeLogicTrigger(
    runner: ActiveLogicRunner,
    kind: 'on_start' | 'on_update' | 'on_key',
    dt: number,
    onLog: (level: 'info' | 'warn' | 'error', msg: string) => void,
  ): void {
    const { node } = runner;
    const triggers = kind === 'on_start' ? runner.onStart : kind === 'on_update' ? runner.onUpdate : runner.onKey;
    if (triggers.length === 0) return;

    const visited = this.visitedPool;
    for (let i = 0; i < triggers.length; i += 1) {
      const trig = triggers[i];
      if (kind === 'on_key') {
        const key = (trig.params.key || '').trim();
        if (!key) continue;
        const matched =
          this.pressedKeys.has(key) ||
          this.pressedKeys.has(key.toLowerCase()) ||
          this.pressedKeys.has(`Key${key.toUpperCase()}`);
        if (!matched) continue;
      }

      visited.clear();
      const stack: CompiledLogicBlock[] = [];
      for (let j = 0; j < trig.next.length; j += 1) {
        stack.push(trig.next[j]);
      }

      while (stack.length > 0) {
        const block = stack.pop()!;
        if (visited.has(block)) continue;
        visited.add(block);

        switch (block.kind) {
          case 'platformer_move': {
            let state = this.platformers.get(node.id);
            if (!state) {
              state = { velocityY: 0, grounded: false, jumpHeld: false };
              this.platformers.set(node.id, state);
            }
            stepPlatformer(node, Array.from(this.nodeMap.values()), this.pressedKeys, state, dt);
            break;
          }
          case 'log':
            onLog('info', `[Логика · ${node.name}] ${block.params.text ?? ''}`);
            break;
          case 'move_by': {
            const dx = Number(block.params.dx ?? 0) || 0;
            const dy = Number(block.params.dy ?? 0) || 0;
            node.position.x += dx * (dt || 1);
            node.position.y += dy * (dt || 1);
            break;
          }
          case 'set_pos': {
            node.position.x = Number(block.params.x ?? node.position.x) || 0;
            node.position.y = Number(block.params.y ?? node.position.y) || 0;
            break;
          }
          case 'rotate_by': {
            node.rotation += (Number(block.params.deg ?? 0) || 0) * (dt || 1);
            break;
          }
          case 'set_scale': {
            node.scale.x = Number(block.params.sx ?? node.scale.x) || 1;
            node.scale.y = Number(block.params.sy ?? node.scale.y) || 1;
            break;
          }
          case 'set_visible': {
            node.visible = block.params.visible !== '0' && block.params.visible !== 'false';
            break;
          }
          case 'set_text': {
            const targetName = (block.params.target || '').trim();
            const target = targetName ? Array.from(this.nodeMap.values()).find((n) => n.name === targetName) : node;
            if (target) target.props.text = block.params.text ?? '';
            break;
          }
          case 'set_var': {
            const k = (block.params.name || '').trim();
            if (k) this.logicVars.set(k, Number(block.params.value ?? 0) || 0);
            break;
          }
          case 'add_var': {
            const k = (block.params.name || '').trim();
            if (k) this.logicVars.set(k, (this.logicVars.get(k) ?? 0) + (Number(block.params.delta ?? 1) || 0));
            break;
          }
          case 'play_sound': {
            const p = (block.params.path || '').trim();
            if (p) this.audioSystem?.play(p);
            break;
          }
          case 'load_scene': {
            if (block.params.path) this.requestScene?.(block.params.path);
            break;
          }
          case 'if_cond': {
            const rawL = (block.params.left ?? '0').trim();
            const rawR = (block.params.right ?? '0').trim();
            const left = this.logicVars.has(rawL) ? this.logicVars.get(rawL)! : Number(rawL);
            const right = this.logicVars.has(rawR) ? this.logicVars.get(rawR)! : Number(rawR);
            if (!(left > right)) continue;
            break;
          }
        }
        for (let k = 0; k < block.next.length; k += 1) {
          stack.push(block.next[k]);
        }
      }
    }
  }

}
