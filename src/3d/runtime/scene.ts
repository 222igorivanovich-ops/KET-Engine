import { Scene } from '@babylonjs/core/scene.js';
import { Vector3 } from '@babylonjs/core/Maths/math.vector.js';
import { Color3, Color4 } from '@babylonjs/core/Maths/math.color.js';
import { PBRMaterial } from '@babylonjs/core/Materials/PBR/pbrMaterial.js';
import { SpotLight } from '@babylonjs/core/Lights/spotLight.js';
import { PointLight } from '@babylonjs/core/Lights/pointLight.js';
import { DirectionalLight } from '@babylonjs/core/Lights/directionalLight.js';
import { MeshBuilder } from '@babylonjs/core/Meshes/meshBuilder.js';
import { AbstractMesh } from '@babylonjs/core/Meshes/abstractMesh.js';
import { TransformNode } from '@babylonjs/core/Meshes/transformNode.js';
import { SceneLoader } from '@babylonjs/core/Loading/sceneLoader.js';
import type { ShadowGenerator } from '@babylonjs/core/Lights/Shadows/shadowGenerator.js';
import type { AnimationGroup } from '@babylonjs/core/Animations/animationGroup.js';
import '@babylonjs/loaders/glTF/2.0/index.js';
import type { SpatialScene } from '../model/types';
import type { VfsEntry } from '../../core/types';

export const spatialColor = (s: string) => { try { return Color3.FromHexString(s); } catch { return Color3.White(); } };
const color = spatialColor;
export interface SpatialObjects {
  objects: Map<string, TransformNode>;
  animations: Map<string, AnimationGroup[]>;
  dispose: () => void;
}
export async function buildSpatialObjects(scene: Scene, data: SpatialScene, entries: VfsEntry[],
  isCurrent: () => boolean = () => true, shadows: ShadowGenerator | null = null): Promise<SpatialObjects | null> {
  const objects = new Map<string, TransformNode>();
  const animations = new Map<string, AnimationGroup[]>();
  const dispose = () => {
    animations.forEach(groups => groups.forEach(group => group.dispose()));
    animations.clear();
    objects.forEach(obj => obj.dispose());
    objects.clear();
  };
    scene.clearColor = Color4.FromColor3(color(data.background), 1);
    for (const n of data.nodes) {
      let obj: TransformNode;
      const options = { size: 1 };
      switch (n.kind) {
        case 'box': obj = MeshBuilder.CreateBox(n.name, options, scene); break;
        case 'sphere': obj = MeshBuilder.CreateSphere(n.name, { diameter: 1 }, scene); break;
        case 'plane': obj = MeshBuilder.CreateGround(n.name, { width: 1, height: 1 }, scene); break;
        case 'cylinder': obj = MeshBuilder.CreateCylinder(n.name, { height: 1, diameter: 1 }, scene); break;
        case 'torus': obj = MeshBuilder.CreateTorus(n.name, { diameter: 1, thickness: 0.25 }, scene); break;
        case 'light': {
          obj = new TransformNode(n.name, scene);
          const light = n.lightType === 'directional'
            ? new DirectionalLight(n.name + '-light', Vector3.Down(), scene)
            : n.lightType === 'spot'
              ? new SpotLight(n.name + '-light', Vector3.Zero(), Vector3.Down(), Math.PI / 3, 2, scene)
              : new PointLight(n.name + '-light', Vector3.Zero(), scene);
          light.parent = obj; light.diffuse = color(n.color); light.intensity = n.intensity;
          break;
        }
        case 'camera': obj = new TransformNode(n.name, scene); break;
        case 'model': {
          obj = new TransformNode(n.name, scene);
          const entry = entries.find(e => e.path === n.assetPath);
          if (entry?.content) {
            try {
              const source = entry.name.toLowerCase().endsWith('.glb')
                ? 'data:base64,' + entry.content.split(',')[1]
                : 'data:' + new TextDecoder().decode(Uint8Array.from(atob(entry.content.split(',')[1]), c => c.charCodeAt(0)));
              const result = await SceneLoader.ImportMeshAsync('', '', source, scene, undefined,
                entry.name.toLowerCase().endsWith('.glb') ? '.glb' : '.gltf');
              if (!isCurrent()) { result.animationGroups.forEach(g => g.dispose()); result.meshes.forEach(m => m.dispose()); obj.dispose(); dispose(); return null; }
              for (const mesh of result.meshes) if (!mesh.parent) mesh.parent = obj;
              animations.set(n.id, result.animationGroups);
              result.animationGroups.forEach(group => group.stop());
            } catch (error) { console.error('Model import failed', error); }
          }
          break;
        }
      }
      if (!isCurrent()) { obj.dispose(); dispose(); return null; }
      obj.metadata = { ketId: n.id, spatial: n };
      obj.position.set(n.position.x, n.position.y, n.position.z);
      obj.rotation.set(n.rotation.x * Math.PI / 180, n.rotation.y * Math.PI / 180, n.rotation.z * Math.PI / 180);
      obj.scaling.set(n.scale.x, n.scale.y, n.scale.z);
      obj.setEnabled(n.visible);
      if (obj instanceof AbstractMesh) {
        const material = new PBRMaterial(n.name + '-material', scene);
        material.albedoColor = color(n.color);
        material.metallic = n.metallic ?? 0;
        material.roughness = n.roughness ?? 0.6;
        material.emissiveColor = color(n.emissive ?? '#000000');
        obj.material = material;
        obj.receiveShadows = true; shadows?.addShadowCaster(obj);
      }
      objects.set(n.id, obj);
    }
    for (const n of data.nodes) {
      if (n.parentId && n.parentId !== n.id) {
        const child = objects.get(n.id), parent = objects.get(n.parentId);
        if (child && parent && !child.getDescendants().includes(parent)) child.parent = parent;
      }
    }
    return { objects, animations, dispose };
}
