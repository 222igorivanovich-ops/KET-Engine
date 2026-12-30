import type { SceneData } from '../types';

const MAX_HISTORY = 50;

function cloneScene(scene: SceneData): SceneData {
  return {
    spatial: scene.spatial ? JSON.parse(JSON.stringify(scene.spatial)) : undefined,
    id: scene.id,
    name: scene.name,
    path: scene.path,
    backgroundColor: scene.backgroundColor,
    nodes: scene.nodes.map((n) => ({
      ...n,
      position: { ...n.position },
      scale: { ...n.scale },
      props: {
        ...n.props,
        animationParameters: n.props.animationParameters ? { ...n.props.animationParameters } : undefined,
        material: n.props.material ? { ...n.props.material } : undefined,
        spriteFrames: n.props.spriteFrames ? [...n.props.spriteFrames] : undefined,
        tileMap: n.props.tileMap
          ? {
              tileSet: {
                tileSize: n.props.tileMap.tileSet.tileSize,
                palette: n.props.tileMap.tileSet.palette.map((p) => ({ ...p })),
              },
              layers: n.props.tileMap.layers.map((l) => ({
                ...l,
                tiles: { ...l.tiles },
              })),
            }
          : undefined,
      },
    })),
  };
}

export class SceneHistory {
  private undoStack: SceneData[] = [];
  private redoStack: SceneData[] = [];

  clear(): void {
    this.undoStack.length = 0;
    this.redoStack.length = 0;
  }

  push(snapshot: SceneData): void {
    this.undoStack.push(cloneScene(snapshot));
    if (this.undoStack.length > MAX_HISTORY) {
      this.undoStack.shift();
    }
    this.redoStack.length = 0;
  }

  canUndo(): boolean {
    return this.undoStack.length > 0;
  }

  canRedo(): boolean {
    return this.redoStack.length > 0;
  }

  undo(current: SceneData): SceneData | null {
    const prev = this.undoStack.pop();
    if (!prev) return null;
    this.redoStack.push(cloneScene(current));
    return cloneScene(prev);
  }

  redo(current: SceneData): SceneData | null {
    const next = this.redoStack.pop();
    if (!next) return null;
    this.undoStack.push(cloneScene(current));
    return cloneScene(next);
  }
}
