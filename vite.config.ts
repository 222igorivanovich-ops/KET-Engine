import { defineConfig } from 'vite';
import { build } from 'esbuild';
import { bundleSpatialRuntime } from './tooling/spatial-runtime-bundle';
import { ketAiPlugin } from './tooling/ai-plugin';
import { readFileSync } from 'node:fs';

export default defineConfig({
  base: './',
  plugins: [ketAiPlugin(), {
    name: 'ket-standalone-runtime',
    resolveId(id) {
      if (id === 'virtual:ket-runtime') return '\0ket-runtime';
      if (id === 'virtual:ket-spatial-runtime') return '\0ket-spatial-runtime';
    },
    generateBundle() {
      for (const [fileName, source] of [
        ['LICENSE.txt', 'LICENSE'],
        ['THIRD_PARTY_NOTICES.txt', 'THIRD_PARTY_NOTICES.md'],
        ['licenses/PixiJS-LICENSE.txt', 'node_modules/pixi.js/LICENSE'],
        ['licenses/BabylonJS-LICENSE.txt', 'node_modules/@babylonjs/core/license.md'],
        ['licenses/BabylonJS-NOTICE.txt', 'node_modules/@babylonjs/core/NOTICE.md'],
        ['licenses/Havok-LICENSE.txt', 'node_modules/@babylonjs/havok/LICENSE'],
      ]) this.emitFile({ type: 'asset', fileName, source: readFileSync(source, 'utf8') });
    },
    async load(id) {
      if (id === '\0ket-spatial-runtime') {
        if (process.env.KET_BUNDLE_3D_EXPORT === '1') {
          return 'export default ' + JSON.stringify(await bundleSpatialRuntime());
        }
        return 'export default ""';
      }
      if (id !== '\0ket-runtime') return;
      const result = await build({
        entryPoints: ['src/core/standalone-entry.ts'], bundle: true, write: false,
        format: 'iife', globalName: 'KETRuntime', platform: 'browser', target: 'es2022',
        minify: true, legalComments: 'inline',
      });
      return 'export default ' + JSON.stringify(result.outputFiles[0].text);
    },
  }],
  build: { target: 'es2022', outDir: 'dist', emptyOutDir: true },
  server: { port: 5173 },
});
