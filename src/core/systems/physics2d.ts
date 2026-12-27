import type { SceneNode } from '../types';
import { extractTileColliders, type TileColliderRect } from './tilemap';

export interface BodyVelocity {
  vx: number;
  vy: number;
}

export interface TriggerEvent {
  area: SceneNode;
  other: SceneNode;
}

export interface PhysicsWorldState {
  staticBodies: SceneNode[];
  dynamicBodies: SceneNode[];
  areas: SceneNode[];
  tileColliders: TileColliderRect[];
  velocities: Map<string, BodyVelocity>;
  activeOverlaps: Set<string>;
}

export function createPhysicsWorld(nodes: SceneNode[]): PhysicsWorldState {
  const staticBodies: SceneNode[] = [];
  const dynamicBodies: SceneNode[] = [];
  const areas: SceneNode[] = [];
  const tileColliders: TileColliderRect[] = [];
  const velocities = new Map<string, BodyVelocity>();

  for (const node of nodes) {
    if (node.type === 'StaticBody2D') {
      staticBodies.push(node);
    } else if (node.type === 'RigidBody2D') {
      dynamicBodies.push(node);
      velocities.set(node.id, { vx: 0, vy: 0 });
    } else if (node.type === 'Area2D') {
      areas.push(node);
    } else if (node.type === 'TileMap') {
      tileColliders.push(...extractTileColliders(node));
    }
  }

  return {
    staticBodies,
    dynamicBodies,
    areas,
    tileColliders,
    velocities,
    activeOverlaps: new Set<string>(),
  };
}

function getBoxBounds(node: SceneNode): { x: number; y: number; hw: number; hh: number } {
  return {
    x: node.position.x,
    y: node.position.y,
    hw: ((node.props.width ?? 48) * Math.abs(node.scale.x)) / 2,
    hh: ((node.props.height ?? 48) * Math.abs(node.scale.y)) / 2,
  };
}

function getCircleRadius(node: SceneNode): number {
  const fallback = Math.min(node.props.width ?? 48, node.props.height ?? 48) / 2;
  return (node.props.colliderRadius ?? fallback) * Math.max(Math.abs(node.scale.x), Math.abs(node.scale.y));
}

export function bodiesOverlap(a: SceneNode, b: SceneNode): boolean {
  const shapeA = a.props.colliderShape ?? 'box';
  const shapeB = b.props.colliderShape ?? 'box';

  if (shapeA === 'circle' && shapeB === 'circle') {
    const dx = a.position.x - b.position.x;
    const dy = a.position.y - b.position.y;
    const rSum = getCircleRadius(a) + getCircleRadius(b);
    return dx * dx + dy * dy < rSum * rSum;
  }

  if (shapeA === 'circle' || shapeB === 'circle') {
    const circle = shapeA === 'circle' ? a : b;
    const box = getBoxBounds(shapeA === 'circle' ? b : a);
    const r = getCircleRadius(circle);
    const closestX = Math.max(box.x - box.hw, Math.min(circle.position.x, box.x + box.hw));
    const closestY = Math.max(box.y - box.hh, Math.min(circle.position.y, box.y + box.hh));
    const dx = circle.position.x - closestX;
    const dy = circle.position.y - closestY;
    return dx * dx + dy * dy < r * r;
  }

  const ba = getBoxBounds(a);
  const bb = getBoxBounds(b);
  return Math.abs(ba.x - bb.x) < ba.hw + bb.hw && Math.abs(ba.y - bb.y) < ba.hh + bb.hh;
}

function resolveBodyAgainstRect(
  node: SceneNode,
  vel: BodyVelocity,
  rect: TileColliderRect,
  restitution: number,
  friction: number,
): void {
  const b = getBoxBounds(node);
  const dx = b.x - rect.x;
  const dy = b.y - rect.y;
  const overlapX = b.hw + rect.hw - Math.abs(dx);
  const overlapY = b.hh + rect.hh - Math.abs(dy);

  if (overlapX <= 0 || overlapY <= 0) return;

  if (overlapY <= overlapX) {
    if (dy < 0) {
      node.position.y -= overlapY;
      if (vel.vy > 0) {
        vel.vy = Math.abs(vel.vy) > 40 ? -vel.vy * restitution : 0;
        vel.vx *= Math.max(0, 1 - friction * 0.25);
      }
    } else {
      node.position.y += overlapY;
      if (vel.vy < 0) vel.vy = -vel.vy * restitution;
    }
  } else {
    if (dx < 0) {
      node.position.x -= overlapX;
      if (vel.vx > 0) vel.vx = -vel.vx * restitution;
    } else {
      node.position.x += overlapX;
      if (vel.vx < 0) vel.vx = -vel.vx * restitution;
    }
  }
}

export function stepPhysicsWorld(
  world: PhysicsWorldState,
  allNodes: SceneNode[],
  dt: number,
  onTriggerEnter?: (ev: TriggerEvent) => void,
): void {
  // 1. Интеграция динамических тел + гравитация + коллизии с StaticBody2D и TileMap
  for (let i = 0; i < world.dynamicBodies.length; i += 1) {
    const node = world.dynamicBodies[i];
    if (!node.visible) continue;
    const vel = world.velocities.get(node.id);
    if (!vel) continue;

    const mat = node.props.material;
    const friction = mat?.friction ?? 0.3;
    const restitution = mat?.restitution ?? 0.15;
    const gravity = node.props.gravity ?? 520;

    vel.vy += gravity * dt;
    node.position.x += vel.vx * dt;
    node.position.y += vel.vy * dt;

    for (let j = 0; j < world.staticBodies.length; j += 1) {
      const st = world.staticBodies[j];
      if (!st.visible || st.props.solid === false) continue;
      resolveBodyAgainstRect(node, vel, getBoxBounds(st), restitution, friction);
    }

    for (let j = 0; j < world.tileColliders.length; j += 1) {
      resolveBodyAgainstRect(node, vel, world.tileColliders[j], restitution, friction);
    }
  }

  // 2. Взаимные столкновения между динамическими телами
  for (let i = 0; i < world.dynamicBodies.length; i += 1) {
    const a = world.dynamicBodies[i];
    const va = world.velocities.get(a.id);
    if (!a.visible || !va) continue;
    for (let j = i + 1; j < world.dynamicBodies.length; j += 1) {
      const b = world.dynamicBodies[j];
      const vb = world.velocities.get(b.id);
      if (!b.visible || !vb) continue;
      if (!bodiesOverlap(a, b)) continue;
      const ba = getBoxBounds(a);
      const bb = getBoxBounds(b);
      const dx = a.position.x - b.position.x;
      const overlapX = ba.hw + bb.hw - Math.abs(dx);
      if (overlapX > 0) {
        const push = overlapX / 2;
        a.position.x += dx < 0 ? -push : push;
        b.position.x += dx < 0 ? push : -push;
        const avgVx = (va.vx + vb.vx) * 0.5;
        va.vx = avgVx;
        vb.vx = avgVx;
      }
    }
  }

  // 3. Триггеры Area2D
  if (world.areas.length > 0 && onTriggerEnter) {
    const actors = allNodes.filter(
      (n) => n.visible && (n.type === 'CharacterBody2D' || n.type === 'RigidBody2D'),
    );
    const visibleActors = new Set(actors.map(n => n.id));
    for (const key of world.activeOverlaps) {
      const actorId = key.slice(key.indexOf(':') + 1);
      if (!visibleActors.has(actorId)) world.activeOverlaps.delete(key);
    }
    for (let i = 0; i < world.areas.length; i += 1) {
      const area = world.areas[i];
      if (!area.visible) {
        for (const key of world.activeOverlaps) if (key.startsWith(`${area.id}:`)) world.activeOverlaps.delete(key);
        continue;
      }
      for (let j = 0; j < actors.length; j += 1) {
        const actor = actors[j];
        const key = `${area.id}:${actor.id}`;
        const overlapping = bodiesOverlap(area, actor);
        const wasOverlapping = world.activeOverlaps.has(key);
        if (overlapping && !wasOverlapping) {
          world.activeOverlaps.add(key);
          onTriggerEnter({ area, other: actor });
        } else if (!overlapping && wasOverlapping) {
          world.activeOverlaps.delete(key);
        }
      }
    }
  }
}
