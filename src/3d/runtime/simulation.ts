import { Scene } from '@babylonjs/core/scene.js';
import { FreeCamera } from '@babylonjs/core/Cameras/freeCamera.js';
import { Vector3 } from '@babylonjs/core/Maths/math.vector.js';
import { AbstractMesh } from '@babylonjs/core/Meshes/abstractMesh.js';
import { HavokPlugin } from '@babylonjs/core/Physics/v2/Plugins/havokPlugin.js';
import { PhysicsAggregate } from '@babylonjs/core/Physics/v2/physicsAggregate.js';
import { PhysicsShapeType } from '@babylonjs/core/Physics/v2/IPhysicsEnginePlugin.js';
import '@babylonjs/core/Physics/joinedPhysicsEngineComponent.js';
import type { SpatialScene } from '../model/types';
import type { VfsEntry } from '../../core/types';
import type { SpatialObjects } from './scene';

/** Shared by the editor preview and the exported game. */
export class SpatialSimulation {
  private keys = new Set<string>();
  private hooks: Array<(dt: number) => void> = [];
  private aggregates: PhysicsAggregate[] = [];
  private camera: FreeCamera | null = null;
  private elapsed = 0;
  private paused = false;
  private running = false;
  private generation = 0;
  private previousCamera: Scene['activeCamera'];
  private keyDown = (event: KeyboardEvent) => { if (this.running && !this.paused) this.keys.add(event.code); };
  private keyUp = (event: KeyboardEvent) => this.keys.delete(event.code);
  private blur = () => this.keys.clear();
  constructor(private scene: Scene, private built: SpatialObjects, private data: SpatialScene, private entries: VfsEntry[]) {
    this.previousCamera = scene.activeCamera;
    window.addEventListener('keydown', this.keyDown);
    window.addEventListener('keyup', this.keyUp);
    window.addEventListener('blur', this.blur);
  }
  async start() {
    if (this.running) return;
    const generation = ++this.generation;
    const { default: HavokPhysics } = await import('@babylonjs/havok');
    const havok = await HavokPhysics();
    if (generation !== this.generation) return;
    this.running = true;
    try {
      const g = this.data.gravity;
      this.scene.enablePhysics(new Vector3(g.x, g.y, g.z), new HavokPlugin(true, havok));
      for (const node of this.data.nodes) {
        const obj = this.built.objects.get(node.id);
        if (!(obj instanceof AbstractMesh) || node.physics === 'none') continue;
        const shape = node.kind === 'sphere' ? PhysicsShapeType.SPHERE :
          node.kind === 'cylinder' ? PhysicsShapeType.CYLINDER : PhysicsShapeType.BOX;
        this.aggregates.push(new PhysicsAggregate(obj, shape, { mass: node.physics === 'dynamic' ? 1 : 0 }, this.scene));
      }
      for (const node of this.data.nodes) {
        if (node.autoplay !== false) this.built.animations.get(node.id)?.forEach(group => group.start(true));
        const script = this.entries.find(e => e.path === node.scriptPath && e.kind === 'script');
        const mesh = this.built.objects.get(node.id);
        if (!script?.content || !mesh) continue;
        const input = { isDown: (key: string) => this.keys.has(key) };
        const simulation = this;
        const time = { get elapsed() { return simulation.elapsed; } };
        const factory = new Function('node','mesh','scene','input','time','log',
          script.content + '\nreturn {onStart: typeof onStart === "function" ? onStart : null, onUpdate: typeof onUpdate === "function" ? onUpdate : null};');
        const hooks = factory(node, mesh, this.scene, input, time, console.log);
        hooks.onStart?.();
        if (hooks.onUpdate) this.hooks.push(hooks.onUpdate);
      }
      const node = this.data.nodes.find(n => n.kind === 'camera' && n.visible);
      const target = node && this.built.objects.get(node.id);
      if (node && target) {
        this.camera = new FreeCamera('game-camera', target.getAbsolutePosition().clone(), this.scene);
        const rotation = target.absoluteRotationQuaternion.toEulerAngles();
        this.camera.rotation.copyFrom(rotation);
        this.camera.fov = (node.fieldOfView ?? 60) * Math.PI / 180;
        this.scene.activeCamera = this.camera;
      }
    } catch (error) { this.stop(); throw error; }
  }
  update(dt: number) {
    if (!this.running || this.paused) return;
    this.elapsed += dt;
    for (const hook of this.hooks) {
      try { hook(dt); } catch (error) { console.error('3D script error', error); }
    }
  }
  setPaused(paused: boolean) {
    this.paused = paused;
    this.scene.physicsEnabled = !paused;
    this.scene.animationsEnabled = !paused;
    if (paused) this.keys.clear();
  }
  stop() {
    ++this.generation;
    this.running = false; this.paused = false; this.elapsed = 0;
    this.keys.clear(); this.hooks = [];
    this.aggregates.forEach(a => a.dispose()); this.aggregates = [];
    this.scene.disablePhysicsEngine();
    this.scene.physicsEnabled = true; this.scene.animationsEnabled = true;
    this.built.animations.forEach(groups => groups.forEach(group => group.stop()));
    if (this.camera) {
      this.scene.activeCamera = this.previousCamera;
      this.camera.dispose(); this.camera = null;
    }
  }
  dispose() {
    this.stop();
    window.removeEventListener('keydown', this.keyDown);
    window.removeEventListener('keyup', this.keyUp);
    window.removeEventListener('blur', this.blur);
  }
}
