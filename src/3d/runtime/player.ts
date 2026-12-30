import { Engine } from '@babylonjs/core/Engines/engine.js';
import { Scene } from '@babylonjs/core/scene.js';
import { ArcRotateCamera } from '@babylonjs/core/Cameras/arcRotateCamera.js';
import { Vector3 } from '@babylonjs/core/Maths/math.vector.js';
import { buildSpatialObjects, type SpatialObjects } from './scene';
import { addDefaultLighting } from './lighting';
import { SpatialSimulation } from './simulation';
import type { SpatialScene } from '../model/types';
import type { VfsEntry } from '../../core/types';

/** Runs the same scene and scripts used by the editor without editor controls. */
export class SpatialPlayer {
  private engine: Engine;
  private scene: Scene;
  private objects: SpatialObjects | null = null;
  private simulation: SpatialSimulation | null = null;
  private disposed = false;
  private resize = () => this.engine.resize();
  constructor(private canvas: HTMLCanvasElement) {
    this.engine = new Engine(canvas, true, { stencil: true });
    this.scene = new Scene(this.engine);
  }
  async start(data: SpatialScene, entries: VfsEntry[]) {
    const camera = new ArcRotateCamera('default-camera', -Math.PI / 3, Math.PI / 3, 12, Vector3.Zero(), this.scene);
    camera.attachControl(this.canvas, true);
    const shadows = addDefaultLighting(this.scene);
    const objects = await buildSpatialObjects(this.scene, data, entries, () => !this.disposed, shadows);
    if (!objects) return;
    this.objects = objects;
    this.simulation = new SpatialSimulation(this.scene, objects, data, entries);
    await this.simulation.start();
    if (this.disposed) return;
    if (this.scene.activeCamera !== camera) camera.detachControl();
    window.addEventListener('resize', this.resize);
    this.engine.runRenderLoop(() => {
      this.simulation?.update(Math.min(this.engine.getDeltaTime() / 1000, 0.05));
      this.scene.render();
    });
  }
  dispose() {
    this.disposed = true;
    window.removeEventListener('resize', this.resize);
    this.simulation?.dispose(); this.objects?.dispose();
    this.scene.dispose(); this.engine.dispose();
  }
}
