import type { SceneNode, Vec2 } from './types';

// Invalid or cyclic parent links are treated as roots.
export function safeParent(node: SceneNode, nodes: Map<string, SceneNode>): SceneNode | null {
  const seen = new Set([node.id]);
  let id = node.parentId;
  const parent = id ? nodes.get(id) ?? null : null;
  while (id) {
    if (seen.has(id)) return null;
    seen.add(id);
    id = nodes.get(id)?.parentId ?? null;
  }
  return parent;
}

export function canReparent(node: SceneNode, parentId: string, nodes: SceneNode[]): boolean {
  const map = new Map(nodes.map(n => [n.id, n]));
  const seen = new Set([node.id]);
  let id: string | null = parentId;
  while (id) {
    if (seen.has(id)) return false;
    seen.add(id);
    const parent = map.get(id);
    if (!parent) return false;
    id = parent.parentId;
  }
  return true;
}

export function localToWorld(point: Vec2, node: SceneNode | null, nodes: Map<string, SceneNode>): Vec2 {
  let p = { ...point };
  const seen = new Set<string>();
  while (node && !seen.has(node.id)) {
    seen.add(node.id);
    const r = node.rotation * Math.PI / 180;
    const x = p.x * node.scale.x;
    const y = p.y * node.scale.y;
    p = { x: node.position.x + x * Math.cos(r) - y * Math.sin(r),
      y: node.position.y + x * Math.sin(r) + y * Math.cos(r) };
    node = safeParent(node, nodes);
  }
  return p;
}

export function worldToLocal(point: Vec2, node: SceneNode | null, nodes: Map<string, SceneNode>): Vec2 {
  const chain: SceneNode[] = [];
  const seen = new Set<string>();
  while (node && !seen.has(node.id)) {
    seen.add(node.id);
    chain.push(node);
    node = safeParent(node, nodes);
  }
  let p = { ...point };
  for (const n of chain.reverse()) {
    const r = -n.rotation * Math.PI / 180;
    const x = p.x - n.position.x;
    const y = p.y - n.position.y;
    p = { x: (x * Math.cos(r) - y * Math.sin(r)) / (n.scale.x || 1),
      y: (x * Math.sin(r) + y * Math.cos(r)) / (n.scale.y || 1) };
  }
  return p;
}
