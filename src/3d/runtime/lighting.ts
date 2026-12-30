import { Scene } from '@babylonjs/core/scene.js';
import { Vector3 } from '@babylonjs/core/Maths/math.vector.js';
import { HemisphericLight } from '@babylonjs/core/Lights/hemisphericLight.js';
import { DirectionalLight } from '@babylonjs/core/Lights/directionalLight.js';
import { ShadowGenerator } from '@babylonjs/core/Lights/Shadows/shadowGenerator.js';

export function addDefaultLighting(scene: Scene): ShadowGenerator {
  new HemisphericLight('ambient', new Vector3(0, 1, 0), scene).intensity = 0.75;
  const sun = new DirectionalLight('sun', new Vector3(-1, -2, 1), scene);
  sun.position = new Vector3(5, 10, -5);
  sun.intensity = 0.8;
  const shadows = new ShadowGenerator(1024, sun);
  shadows.useBlurExponentialShadowMap = true;
  return shadows;
}
