import type { SceneNode } from '../types';

export interface PlatformerState { velocityY: number; grounded: boolean; jumpHeld: boolean }

export function stepPlatformer(node: SceneNode, nodes: SceneNode[], keys: Set<string>,
  state: PlatformerState, dt: number): void {
  const down = (...codes: string[]) => codes.some(code => keys.has(code));
  const direction = Number(down('ArrowRight', 'KeyD')) - Number(down('ArrowLeft', 'KeyA'));
  const jump = down('Space', 'ArrowUp', 'KeyW');
  const hw = (node.props.width ?? 44) * Math.abs(node.scale.x) / 2;
  const hh = (node.props.height ?? 54) * Math.abs(node.scale.y) / 2;
  const solids = nodes.filter(n => n.type === 'StaticBody2D' && n.visible && n.props.solid !== false && n.parentId === node.parentId);
  const bounds = (n: SceneNode) => ({
    x: n.position.x, y: n.position.y,
    hw: (n.props.width ?? 100) * Math.abs(n.scale.x) / 2,
    hh: (n.props.height ?? 24) * Math.abs(n.scale.y) / 2,
  });
  const oldX = node.position.x;
  node.position.x += direction * (node.props.moveSpeed ?? 240) * dt;
  for (const solid of solids) {
    const b = bounds(solid);
    if (Math.abs(node.position.y - b.y) >= hh + b.hh || Math.abs(node.position.x - b.x) >= hw + b.hw) continue;
    if (oldX <= b.x) node.position.x = b.x - b.hw - hw;
    else node.position.x = b.x + b.hw + hw;
  }
  if (jump && !state.jumpHeld && state.grounded) {
    state.velocityY = -380;
    state.grounded = false;
  }
  state.jumpHeld = jump;
  state.velocityY += (node.props.gravity ?? 680) * dt;
  const oldY = node.position.y;
  node.position.y += state.velocityY * dt;
  state.grounded = false;
  for (const solid of solids) {
    const b = bounds(solid);
    if (Math.abs(node.position.x - b.x) >= hw + b.hw) continue;
    const top = b.y - b.hh, bottom = b.y + b.hh;
    if (state.velocityY >= 0 && oldY + hh <= top + 0.01 && node.position.y + hh >= top) {
      node.position.y = top - hh;
      state.velocityY = 0;
      state.grounded = true;
    } else if (state.velocityY < 0 && oldY - hh >= bottom && node.position.y - hh <= bottom) {
      node.position.y = bottom + hh;
      state.velocityY = 0;
    }
  }
}
