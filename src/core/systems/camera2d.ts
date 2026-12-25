import type { AspectPreset, SceneNode } from '../types';

export const ASPECT_PRESETS: Record<AspectPreset, { w: number; h: number; label: string }> = {
  '16:9': { w: 1280, h: 720, label: '16:9 (1280×720)' },
  '4:3': { w: 1024, h: 768, label: '4:3 (1024×768)' },
  '9:16': { w: 720, h: 1280, label: '9:16 (Телефон)' },
  '21:9': { w: 1680, h: 720, label: '21:9 (Широкий)' },
};

export interface CameraState {
  x: number;
  y: number;
  zoom: number;
}

export function findActiveCamera(nodes: SceneNode[]): SceneNode | null {
  const cameras = nodes.filter((n) => n.type === 'Camera2D' && n.visible);
  if (cameras.length === 0) return null;
  return cameras.find((c) => c.props.active) ?? cameras[0];
}

export function stepCamera2D(
  state: CameraState,
  cameraNode: SceneNode | null,
  allNodes: SceneNode[],
  dt: number,
): void {
  if (!cameraNode) {
    state.x = 0;
    state.y = 0;
    state.zoom = 1;
    return;
  }

  let targetX = cameraNode.position.x;
  let targetY = cameraNode.position.y;

  const followName = cameraNode.props.followTarget?.trim();
  if (followName) {
    const targetNode = allNodes.find((n) => n.name === followName);
    if (targetNode) {
      targetX = targetNode.position.x;
      targetY = targetNode.position.y;
    }
  }

  const smooth = cameraNode.props.followSmooth ?? 0;
  if (smooth > 0) {
    const t = Math.min(1, dt / Math.max(0.016, smooth * 0.25));
    state.x += (targetX - state.x) * t;
    state.y += (targetY - state.y) * t;
  } else {
    state.x = targetX;
    state.y = targetY;
  }

  // Границы камеры
  if (typeof cameraNode.props.limitLeft === 'number') {
    state.x = Math.max(cameraNode.props.limitLeft, state.x);
  }
  if (typeof cameraNode.props.limitRight === 'number') {
    state.x = Math.min(cameraNode.props.limitRight, state.x);
  }
  if (typeof cameraNode.props.limitTop === 'number') {
    state.y = Math.max(cameraNode.props.limitTop, state.y);
  }
  if (typeof cameraNode.props.limitBottom === 'number') {
    state.y = Math.min(cameraNode.props.limitBottom, state.y);
  }

  state.zoom = Math.max(0.25, cameraNode.props.zoom ?? 1);
}
