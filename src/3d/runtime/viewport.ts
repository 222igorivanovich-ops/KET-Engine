import { Engine } from '@babylonjs/core/Engines/engine.js';
import { Scene } from '@babylonjs/core/scene.js';
import { ArcRotateCamera } from '@babylonjs/core/Cameras/arcRotateCamera.js';
import { Vector3 } from '@babylonjs/core/Maths/math.vector.js';
import { Color3 } from '@babylonjs/core/Maths/math.color.js';
import { MeshBuilder } from '@babylonjs/core/Meshes/meshBuilder.js';
import { AbstractMesh } from '@babylonjs/core/Meshes/abstractMesh.js';
import { TransformNode } from '@babylonjs/core/Meshes/transformNode.js';
import { StandardMaterial } from '@babylonjs/core/Materials/standardMaterial.js';
import { UtilityLayerRenderer } from '@babylonjs/core/Rendering/utilityLayerRenderer.js';
import { GizmoManager } from '@babylonjs/core/Gizmos/gizmoManager.js';
import { PointerEventTypes } from '@babylonjs/core/Events/pointerEvents.js';
import type { ShadowGenerator } from '@babylonjs/core/Lights/Shadows/shadowGenerator.js';
import { addDefaultLighting } from './lighting';
import { SpatialSimulation } from './simulation';
import { buildSpatialObjects, type SpatialObjects } from './scene';
import type { SpatialNode, SpatialScene } from '../model/types';
import type { VfsEntry } from '../../core/types';

export class SpatialViewport {
  private engine: Engine;
  private scene: Scene;
  private camera: ArcRotateCamera;
  private gizmos: GizmoManager;
  private objects = new Map<string, TransformNode>();
  private observer: ResizeObserver;
  private generation = 0;
  private disposed = false;
  private shadows: ShadowGenerator | null = null;
  private grid: AbstractMesh | null = null;
  private built: SpatialObjects | null = null;
  private inspector: { dispose(): void } | null = null;
  private inspectorRequest = 0;
  private playing = false;
  private simulation: SpatialSimulation | null = null;
  private watched = new WeakSet<object>();
  private data: SpatialScene | null = null;
  private entries: VfsEntry[] = [];
  constructor(canvas: HTMLCanvasElement, private onSelect: (id: string | null) => void,
    private onTransform: (id: string, node: SpatialNode) => void) {
    this.engine = new Engine(canvas, true, { preserveDrawingBuffer: true, stencil: true });
    this.scene = new Scene(this.engine);
    this.camera = new ArcRotateCamera('editor-camera', -Math.PI / 3, Math.PI / 3, 12, Vector3.Zero(), this.scene);
    this.camera.attachControl(canvas, true);
    this.shadows = addDefaultLighting(this.scene);
    const grid = MeshBuilder.CreateGround('editor-grid', { width: 40, height: 40, subdivisions: 40 }, this.scene);
    const gridMat = new StandardMaterial('grid-material', this.scene);
    gridMat.diffuseColor = new Color3(0.15, 0.19, 0.24);
    gridMat.wireframe = true;
    grid.material = gridMat;
    this.grid = grid;
    grid.isPickable = false;
    grid.metadata = { editorOnly: true };
    const utility = new UtilityLayerRenderer(this.scene);
    this.gizmos = new GizmoManager(this.scene, 1, utility);
    this.gizmos.usePointerToAttachGizmos = false;
    this.gizmos.positionGizmoEnabled = true;
    for (const gizmo of [this.gizmos.gizmos.positionGizmo, this.gizmos.gizmos.rotationGizmo, this.gizmos.gizmos.scaleGizmo]) {
      if (gizmo) this.watchGizmo(gizmo);
    }
    this.scene.onPointerObservable.add(info => {
      if (info.type === PointerEventTypes.POINTERPICK) {
        let picked = info.pickInfo?.pickedMesh as import('@babylonjs/core/node.js').Node | null | undefined;
        while (picked && !picked.metadata?.ketId) picked = picked.parent;
        this.onSelect(picked?.metadata?.ketId ?? null);
      }
    });
    this.observer = new ResizeObserver(() => this.engine.resize());
    this.observer.observe(canvas);
    this.engine.runRenderLoop(() => {
      if (this.playing) this.simulation?.update(Math.min(this.engine.getDeltaTime() / 1000, 0.05));
      this.scene.render();
    });
  }
  private watchGizmo(gizmo: { onDragEndObservable: { add: (callback: () => void) => unknown } }) {
    if (this.watched.has(gizmo)) return;
    this.watched.add(gizmo);
    gizmo.onDragEndObservable.add(() => {
      const mesh = this.gizmos.attachedNode;
      const data = mesh?.metadata?.spatial as SpatialNode | undefined;
      if (!(mesh instanceof TransformNode) || !data) return;
      const r = mesh.rotationQuaternion?.toEulerAngles() ?? mesh.rotation;
      this.onTransform(data.id, { ...data, position: { x: mesh.position.x, y: mesh.position.y, z: mesh.position.z },
        rotation: { x: r.x * 180 / Math.PI, y: r.y * 180 / Math.PI, z: r.z * 180 / Math.PI },
        scale: { x: mesh.scaling.x, y: mesh.scaling.y, z: mesh.scaling.z } });
    });
  }
  async showInspector() {
    const request = ++this.inspectorRequest;
    const { ShowInspector } = await import('@babylonjs/inspector');
    if (request !== this.inspectorRequest) return;
    this.inspector?.dispose();
    this.inspector = ShowInspector(this.scene);
  }
  hideInspector() {
    ++this.inspectorRequest;
    this.inspector?.dispose(); this.inspector = null;
  }
  setTool(tool: 'move' | 'rotate' | 'scale' | 'select') {
    this.gizmos.positionGizmoEnabled = tool === 'move';
    this.gizmos.rotationGizmoEnabled = tool === 'rotate';
    this.gizmos.scaleGizmoEnabled = tool === 'scale';
    for (const gizmo of [this.gizmos.gizmos.positionGizmo, this.gizmos.gizmos.rotationGizmo, this.gizmos.gizmos.scaleGizmo]) {
      if (gizmo) this.watchGizmo(gizmo);
    }
  }
  select(id: string | null) { this.gizmos.attachToNode(id ? this.objects.get(id) ?? null : null); }
  async rebuild(data: SpatialScene, entries: VfsEntry[]) {
    this.data = data;
    this.entries = entries;
    const generation = ++this.generation;
    this.gizmos.attachToNode(null);
    this.built?.dispose(); this.built = null;
    this.objects.clear();
    const built = await buildSpatialObjects(this.scene, data, entries,
      () => !this.disposed && generation === this.generation, this.shadows);
    if (!built) return;
    if (this.disposed || generation !== this.generation) { built.dispose(); return; }
    this.built = built;
    this.objects = built.objects;
  }

  setPaused(paused: boolean) { this.simulation?.setPaused(paused); }
  async setPlaying(playing: boolean): Promise<void> {
    if (playing === this.playing || !this.data || !this.built) return;
    if (!playing) {
      this.playing = false;
      this.simulation?.dispose(); this.simulation = null;
      if (this.grid) this.grid.isVisible = true;
      this.gizmos.positionGizmoEnabled = true;
      await this.rebuild(this.data, this.entries);
      return;
    }
    this.playing = true;
    if (this.grid) this.grid.isVisible = false;
    this.gizmos.attachToNode(null);
    this.gizmos.positionGizmoEnabled = false;
    this.gizmos.rotationGizmoEnabled = false;
    this.gizmos.scaleGizmoEnabled = false;
    this.simulation = new SpatialSimulation(this.scene, this.built, this.data, this.entries);
    try { await this.simulation.start(); }
    catch (error) { await this.setPlaying(false); throw error; }
  }
  async exportGlb() {
    const { GLTF2Export } = await import('@babylonjs/serializers/glTF');
    const result = await GLTF2Export.GLBAsync(this.scene, 'ket-scene', {
      shouldExportNode: node => !node.metadata?.editorOnly && node !== this.camera && node.name !== 'sun' && node.name !== 'ambient',
    });
    result.downloadFiles();
  }
  dispose() {
    this.hideInspector();
    this.disposed = true; this.generation++;
    this.simulation?.dispose();
    this.built?.dispose();
    this.observer.disconnect(); this.gizmos.dispose(); this.scene.dispose(); this.engine.dispose();
  }
}
