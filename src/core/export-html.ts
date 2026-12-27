import runtimeSource from 'virtual:ket-runtime';
import type { ProjectRecord, SceneData, VfsEntry } from './types';

export function exportProjectToHtml(project: ProjectRecord, scene: SceneData, entries: VfsEntry[]): void {
  const data = JSON.stringify({ project, scene, entries }).replace(/</g, '\\u003c');
  const title = project.name.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
  const html = `<!doctype html><html><head><meta charset="utf-8">
<meta name="viewport" content="width=device-width,initial-scale=1">
<title>${title}</title><style>html,body,#game{margin:0;width:100%;height:100%;overflow:hidden;background:#16161a}canvas{display:block}</style>
</head><body><div id="game"></div><script>${runtimeSource.split('<' + '/script').join('<' + '\\/script')}</script>
<script>
const data = ${data};
let runtime;
let generation = 0;
async function launch(scene) {
  const token = ++generation;
  runtime?.destroy();
  runtime = new KETRuntime.GameRuntime({
    host: document.getElementById('game'), scene, entries: data.entries,
    viewportWidth: data.project.viewportWidth, viewportHeight: data.project.viewportHeight,
    onLog: (level, message) => console[level === 'info' ? 'log' : level](message),
    onRequestScene: path => {
      const entry = data.entries.find(e => e.kind === 'scene' && e.path === path);
      if (entry?.content) queueMicrotask(() => { try { void launch(JSON.parse(entry.content)); } catch (error) { console.error(error); } });
    }
  });
  const current = runtime;
  try { await current.start(); if (token !== generation) current.destroy(); }
  catch (error) { console.error(error); }
}
void launch(data.scene);
</script></body></html>`;
  const url = URL.createObjectURL(new Blob([html], { type: 'text/html;charset=utf-8' }));
  const a = document.createElement('a');
  a.href = url;
  a.download = project.name.replace(/[^\\wа-яА-ЯёЁ-]+/g, '_') + '.html';
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}
