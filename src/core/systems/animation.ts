import type { AnimProperty, AnimStateMachine, AnimationClip, SceneNode } from '../types';

export function sampleTrackValue(
  keyframes: Array<{ time: number; value: number }>,
  time: number,
): number | null {
  if (keyframes.length === 0) return null;
  const sorted = [...keyframes].sort((a, b) => a.time - b.time);
  if (time <= sorted[0].time) return sorted[0].value;
  if (time >= sorted[sorted.length - 1].time) return sorted[sorted.length - 1].value;
  for (let i = 0; i < sorted.length - 1; i += 1) {
    const a = sorted[i];
    const b = sorted[i + 1];
    if (time >= a.time && time <= b.time) {
      const span = b.time - a.time || 1;
      const ratio = (time - a.time) / span;
      return a.value + (b.value - a.value) * ratio;
    }
  }
  return null;
}

export function applyAnimatedValue(
  node: SceneNode,
  property: AnimProperty,
  value: number,
): void {
  switch (property) {
    case 'position.x':
      node.position.x = value;
      break;
    case 'position.y':
      node.position.y = value;
      break;
    case 'rotation':
      node.rotation = value;
      break;
    case 'scale.x':
      node.scale.x = value;
      break;
    case 'scale.y':
      node.scale.y = value;
      break;
    case 'opacity':
      node.props.opacity = Math.max(0, Math.min(1, value));
      break;
  }
}

export function createDefaultStateMachine(clipName: string): AnimStateMachine {
  const sIdle = { id: 'st_idle', name: 'Idle', clipName };
  const sMove = { id: 'st_move', name: 'Move', clipName };
  return {
    initialStateId: sIdle.id,
    states: [sIdle, sMove],
    transitions: [
      { id: 'tr_1', from: sIdle.id, to: sMove.id, condition: 'moving == true' },
      { id: 'tr_2', from: sMove.id, to: sIdle.id, condition: 'moving == false' },
    ],
  };
}

export function resolveActiveClip(
  clips: AnimationClip[],
  currentStateId: string | null,
  fallbackName?: string,
): AnimationClip | null {
  if (clips.length === 0) return null;
  if (currentStateId) {
    for (const clip of clips) {
      const st = clip.stateMachine?.states.find((s) => s.id === currentStateId);
      if (st) {
        return clips.find((c) => c.name === st.clipName) ?? clip;
      }
    }
  }
  if (fallbackName) {
    const byName = clips.find((c) => c.name === fallbackName);
    if (byName) return byName;
  }
  return clips[0];
}

// Conditions support "always", boolean names and comparisons with literal values.
export function evaluateTransition(condition: string, values: Record<string, string | number | boolean>): boolean {
  const text = condition.trim();
  if (text === 'always') return true;
  const match = /^([a-zA-Z_]\w*)\s*(==|!=|>=|<=|>|<)\s*(true|false|-?\d+(?:\.\d+)?)$/.exec(text);
  if (!match) return typeof values[text] === 'boolean' && values[text] === true;
  const left = values[match[1]];
  const right = match[3] === 'true' ? true : match[3] === 'false' ? false : Number(match[3]);
  if (left === undefined) return false;
  switch (match[2]) {
    case '==': return left === right;
    case '!=': return left !== right;
    case '>': return typeof left === 'number' && typeof right === 'number' && left > right;
    case '<': return typeof left === 'number' && typeof right === 'number' && left < right;
    case '>=': return typeof left === 'number' && typeof right === 'number' && left >= right;
    case '<=': return typeof left === 'number' && typeof right === 'number' && left <= right;
  }
  return false;
}

export function advanceState(machine: AnimStateMachine, state: string | null,
  values: Record<string, string | number | boolean>): string | null {
  const current = machine.states.some(s => s.id === state) ? state : machine.initialStateId;
  const transition = machine.transitions.find(t => t.from === current &&
    machine.states.some(s => s.id === t.to) && evaluateTransition(t.condition, values));
  return transition?.to ?? current;
}
