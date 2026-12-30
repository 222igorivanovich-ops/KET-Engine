export type Vec3 = { x: number; y: number; z: number };
export type SpatialKind = 'box' | 'sphere' | 'plane' | 'cylinder' | 'torus' | 'light' | 'camera' | 'model';
export interface SpatialNode {
  id: string;
  name: string;
  kind: SpatialKind;
  parentId: string | null;
  position: Vec3;
  rotation: Vec3; // degrees
  scale: Vec3;
  visible: boolean;
  color: string;
  intensity: number;
  metallic?: number;
  roughness?: number;
  emissive?: string;
  lightType?: 'point' | 'directional' | 'spot';
  fieldOfView?: number;
  autoplay?: boolean;
  physics: 'none' | 'static' | 'dynamic';
  assetPath?: string;
  scriptPath?: string;
}
export interface SpatialScene {
  nodes: SpatialNode[];
  background: string;
  gravity: Vec3;
}
export function newSpatialScene(): SpatialScene {
  const nodes: SpatialNode[] = [];
  const ground = newSpatialNode('box', nodes);
  ground.name = 'Ground'; ground.scale = { x: 12, y: 0.5, z: 12 }; ground.position.y = -0.5;
  ground.color = '#475569'; ground.physics = 'static'; nodes.push(ground);
  const box = newSpatialNode('box', nodes);
  box.name = 'Player'; box.position.y = 1; box.physics = 'dynamic'; nodes.push(box);
  return { nodes, background: '#202733', gravity: { x: 0, y: -9.81, z: 0 } };
}
export function newSpatialNode(kind: SpatialKind, nodes: SpatialNode[]): SpatialNode {
  const base = kind[0].toUpperCase() + kind.slice(1);
  let name = base;
  for (let i = 2; nodes.some(n => n.name === name); i++) name = base + i;
  return { id: 'sp_' + crypto.randomUUID(), name, kind, parentId: null,
    position: { x: 0, y: 0, z: 0 }, rotation: { x: 0, y: 0, z: 0 },
    scale: { x: 1, y: 1, z: 1 }, visible: true, color: '#f97316', intensity: 1, physics: 'none' };
}
