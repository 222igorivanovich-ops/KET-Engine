import { build, type Plugin } from 'esbuild';
import { readFile } from 'node:fs/promises';
import { resolve } from 'node:path';

/** Embed Havok's WASM so an exported game also works from file:// without a server. */
export async function bundleSpatialRuntime(): Promise<string> {
  const wasm = await readFile(resolve('node_modules/@babylonjs/havok/lib/esm/HavokPhysics.wasm'));
  const havokModule = resolve('node_modules/@babylonjs/havok/lib/esm/HavokPhysics_es.js');
  const embedHavok: Plugin = {
    name: 'embed-havok',
    setup(builder) {
      builder.onResolve({ filter: /^@babylonjs\/havok$/ }, () => ({ path: 'havok', namespace: 'embedded-havok' }));
      builder.onLoad({ filter: /.*/, namespace: 'embedded-havok' }, () => ({
        loader: 'js',
        contents: `import Havok from ${JSON.stringify(havokModule)};
const bytes = Uint8Array.from(atob(${JSON.stringify(wasm.toString('base64'))}), c => c.charCodeAt(0));
export default function createHavok() { return Havok({ wasmBinary: bytes.buffer }); }`,
        resolveDir: process.cwd(),
      }));
    },
  };
  const result = await build({
    entryPoints: ['src/3d/runtime/standalone-entry.ts'], bundle: true, write: false,
    format: 'iife', globalName: 'KETSpatialRuntime', platform: 'browser',
    target: 'es2022', minify: true, legalComments: 'inline', plugins: [embedHavok],
  });
  const licenses = await Promise.all([
    'LICENSE', 'THIRD_PARTY_NOTICES.md', 'node_modules/@babylonjs/core/license.md',
    'node_modules/@babylonjs/core/NOTICE.md', 'node_modules/@babylonjs/havok/LICENSE',
  ].map(path => readFile(path, 'utf8')));
  const newline = String.fromCharCode(10);
  return '/*!' + newline + licenses.join(newline + newline).split('*/').join('* /') + newline + '*/' + newline + result.outputFiles[0].text;
}
