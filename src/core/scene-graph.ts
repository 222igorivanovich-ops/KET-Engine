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

export function cloneSubtree(rootId: string, nodes: SceneNode[], destination: string | null,
  makeId: () => string, offset = 24, existingNames: string[] = nodes.map(n => n.name)): SceneNode[] {
  const root = nodes.find(n => n.id === rootId);
  if (!root) return [];
  const selected = new Set([rootId]);
  let changed = true;
  while (changed) {
    changed = false;
    for (const node of nodes) {
      if (node.parentId && selected.has(node.parentId) && !selected.has(node.id)) {
        selected.add(node.id);
        changed = true;
      }
    }
  }
  const ids = new Map(Array.from(selected, id => [id, makeId()]));
  const usedNames = new Set(existingNames);
  const names = new Map<string, string>();
  const copies = [root, ...nodes.filter(n => selected.has(n.id) && n.id !== rootId)].map(node => {
    const copy = JSON.parse(JSON.stringify(node)) as SceneNode;
    const base = node.name + '_copy';
    let name = base;
    for (let i = 2; usedNames.has(name); i++) name = base + '_' + i;
    usedNames.add(name);
    names.set(node.name, name);
    copy.id = ids.get(node.id)!;
    copy.name = name;
    copy.parentId = node.id === rootId ? destination : ids.get(node.parentId!) ?? destination;
    if (node.id === rootId) {
      copy.position.x += offset;
      copy.position.y += offset;
    }
    return copy;
  });
  for (const copy of copies) {
    if (copy.props.followTarget && names.has(copy.props.followTarget)) {
      copy.props.followTarget = names.get(copy.props.followTarget);
    }
  }
  return copies;
}
