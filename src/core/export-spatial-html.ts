import type { ProjectRecord, SceneData, VfsEntry } from './types';

export function makeSpatialHtml(runtime: string, project: ProjectRecord, scene: SceneData, entries: VfsEntry[]): string {
  if (!scene.spatial) throw new Error('The scene has no 3D data');
  const data = JSON.stringify({ scene: scene.spatial, entries }).replace(/</g, '\\u003c');
  const title = project.name.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
  const safeRuntime = runtime.replace(/<\/script/gi, '<\\/script');
  return `<!doctype html><html><head><meta charset="utf-8">
<meta name="viewport" content="width=device-width,initial-scale=1"><title>${title}</title>
<style>html,body,canvas{margin:0;width:100%;height:100%;overflow:hidden;background:#16161a}canvas{display:block;touch-action:none;outline:none}#error{position:absolute;inset:1em;color:white;white-space:pre-wrap;pointer-events:none}</style>
</head><body><canvas id="game" tabindex="0"></canvas><pre id="error" hidden></pre>
<script>${safeRuntime}</script><script>
const data = ${data};
const player = new KETSpatialRuntime.SpatialPlayer(document.getElementById('game'));
player.start(data.scene, data.entries).catch(error => {
  const box = document.getElementById('error'); box.hidden = false; box.textContent = String(error); console.error(error);
});
</script></body></html>`;
}

export async function exportSpatialToHtml(project: ProjectRecord, scene: SceneData, entries: VfsEntry[]) {
  const { default: runtime } = await import('virtual:ket-spatial-runtime');
  if (!runtime) {
    throw new Error('Автономный HTML-экспорт 3D отключён в лёгкой сборке. Используйте «Экспорт GLB» или соберите с KET_BUNDLE_3D_EXPORT=1.');
  }
  const html = makeSpatialHtml(runtime, project, scene, entries);
  const url = URL.createObjectURL(new Blob([html], { type: 'text/html;charset=utf-8' }));
  const a = document.createElement('a');
  a.href = url; a.download = project.name.replace(/[^\wа-яА-ЯёЁ-]+/g, '_') + '_3D.html';
  document.body.appendChild(a); a.click(); a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}
