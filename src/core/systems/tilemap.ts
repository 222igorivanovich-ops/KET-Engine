import type { SceneNode, TileLayer, TileMapData } from '../types';

export function createDefaultTileMapData(tileSize: 16 | 32 | 64 = 32): TileMapData {
  return {
    tileSet: {
      tileSize,
      palette: [
        { id: 1, name: 'Земля', color: '#6b4f3a', solid: true },
        { id: 2, name: 'Трава', color: '#22c55e', solid: true },
        { id: 3, name: 'Камень', color: '#64748b', solid: true },
        { id: 4, name: 'Кирпич', color: '#b45309', solid: true },
        { id: 5, name: 'Вода', color: '#38bdf8', solid: false },
      ],
    },
    layers: [
      {
        id: 'layer_ground',
        name: 'Уровень',
        visible: true,
        solid: true,
        tiles: {
          '-4,3': 2, '-3,3': 2, '-2,3': 2, '-1,3': 2, '0,3': 2, '1,3': 2, '2,3': 2, '3,3': 2,
          '-4,4': 1, '-3,4': 1, '-2,4': 1, '-1,4': 1, '0,4': 1, '1,4': 1, '2,4': 1, '3,4': 1,
        },
      },
      {
        id: 'layer_decor',
        name: 'Декор',
        visible: true,
        solid: false,
        tiles: {},
      },
    ],
  };
}

export function tileKey(gx: number, gy: number): string {
  return `${Math.floor(gx)},${Math.floor(gy)}`;
}

export function parseTileKey(key: string): { gx: number; gy: number } {
  const [xStr, yStr] = key.split(',');
  return { gx: Number(xStr) || 0, gy: Number(yStr) || 0 };
}

export function setTile(layer: TileLayer, gx: number, gy: number, tileId: number | null): void {
  const k = tileKey(gx, gy);
  if (tileId === null || tileId <= 0) {
    delete layer.tiles[k];
  } else {
    layer.tiles[k] = tileId;
  }
}

export interface TileColliderRect {
  x: number;
  y: number;
  hw: number;
  hh: number;
}

export function extractTileColliders(node: SceneNode): TileColliderRect[] {
  const tm = node.props.tileMap;
  if (!tm || !node.visible) return [];
  const ts = tm.tileSet.tileSize;
  const solidIds = new Set(tm.tileSet.palette.filter((p) => p.solid).map((p) => p.id));
  const rects: TileColliderRect[] = [];

  for (const layer of tm.layers) {
    if (!layer.visible || !layer.solid) continue;
    for (const [k, tid] of Object.entries(layer.tiles)) {
      if (!solidIds.has(tid)) continue;
      const { gx, gy } = parseTileKey(k);
      rects.push({
        x: node.position.x + gx * ts + ts / 2,
        y: node.position.y + gy * ts + ts / 2,
        hw: ts / 2,
        hh: ts / 2,
      });
    }
  }
  return rects;
}
