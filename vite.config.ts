import { defineConfig } from 'vite';
import { build } from 'esbuild';

export default defineConfig({
  base: './',
  plugins: [{
    name: 'ket-standalone-runtime',
    resolveId(id) { if (id === 'virtual:ket-runtime') return '\0ket-runtime'; },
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
