import { defineConfig } from 'vite';
import { build } from 'esbuild';
import { readFileSync } from 'node:fs';
import { ketAiPlugin } from './tooling/ai-plugin';

export default defineConfig({
  base: './',
  plugins: [ketAiPlugin(), {
    name: 'ket-standalone-runtime',
    resolveId(id) { if (id === 'virtual:ket-runtime') return '\0ket-runtime'; },
    generateBundle() {
      for (const [fileName, source] of [
        ['LICENSE.txt', 'LICENSE'],
        ['THIRD_PARTY_NOTICES.txt', 'THIRD_PARTY_NOTICES.md'],
        ['licenses/PixiJS-LICENSE.txt', 'node_modules/pixi.js/LICENSE'],
      ]) this.emitFile({ type: 'asset', fileName, source: readFileSync(source, 'utf8') });
    },
    async load(id) {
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
