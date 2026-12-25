import type { ProjectRecord, SceneData, VfsEntry } from './types';

// Экспортирует игру как автономный одиночный HTML5-файл (Canvas 2D fallback без внешних CDN, готов к WebView/браузеру)
export function exportProjectToHtml(project: ProjectRecord, scene: SceneData, entries: VfsEntry[]): void {
  const payload = {
    project: {
      name: project.name,
      width: project.viewportWidth,
      height: project.viewportHeight,
    },
    scene,
    scripts: entries
      .filter((e) => e.kind === 'script' && e.content)
      .reduce<Record<string, string>>((acc, e) => {
        acc[e.path] = e.content!;
        return acc;
      }, {}),
    logic: entries
      .filter((e) => e.kind === 'logic' && e.content)
      .reduce<Record<string, unknown>>((acc, e) => {
        try {
          acc[e.path] = JSON.parse(e.content!);
        } catch {
          // ignore
        }
        return acc;
      }, {}),
    images: entries
      .filter((e) => e.kind === 'image' && e.content)
      .reduce<Record<string, string>>((acc, e) => {
        acc[e.path] = e.content!;
        return acc;
      }, {}),
  };

  const safeJson = JSON.stringify(payload).replace(/</g, '\\u003c');
  const html = `<!doctype html>
<html lang="ru">
<head>
<meta charset="UTF-8" />
<meta name="viewport" content="width=device-width,initial-scale=1.0,user-scalable=no" />
<title>${project.name}</title>
<style>
  html,body{margin:0;padding:0;width:100%;height:100%;background:#111;overflow:hidden;display:flex;align-items:center;justify-content:center;font-family:system-ui,sans-serif;}
  canvas{display:block;max-width:100%;max-height:100%;background:${scene.backgroundColor || '#16161a'};}
</style>
</head>
<body>
<canvas id="game" width="${project.viewportWidth}" height="${project.viewportHeight}"></canvas>
<script>
const DATA = ${safeJson};
const canvas = document.getElementById('game');
const ctx = canvas.getContext('2d');
const keys = new Set();
window.addEventListener('keydown', (e) => { keys.add(e.code); keys.add(e.key); });
window.addEventListener('keyup', (e) => { keys.delete(e.code); keys.delete(e.key); });

const imgs = {};
for (const [k, src] of Object.entries(DATA.images)) {
  const im = new Image();
  im.src = src;
  imgs[k] = im;
}

const nodes = DATA.scene.nodes;
const input = { isDown: (k) => keys.has(k) };
const sceneApi = { getNode: (n) => nodes.find((x) => x.name === n) || null, nodes };
const hooks = [];

for (const node of nodes) {
  if (node.props && node.props.scriptPath && DATA.scripts[node.props.scriptPath]) {
    try {
      const fn = new Function('node','scene','input','time','log', DATA.scripts[node.props.scriptPath] + "\\nreturn {onStart:typeof onStart==='function'?onStart:null,onUpdate:typeof onUpdate==='function'?onUpdate:null};");
      const h = fn(node, sceneApi, input, {elapsed:0}, (m) => console.log(m));
      hooks.push({ node, ...h });
    } catch (e) { console.error(e); }
  }
}
hooks.forEach((h) => h.onStart && h.onStart());

let last = performance.now();
function loop(now) {
  const dt = Math.min((now - last) / 1000, 0.05);
  last = now;
  hooks.forEach((h) => h.onUpdate && h.onUpdate(dt));

  ctx.fillStyle = DATA.scene.backgroundColor || '#16161a';
  ctx.fillRect(0, 0, canvas.width, canvas.height);

  ctx.save();
  ctx.translate(canvas.width / 2, canvas.height / 2);
  ctx.scale(1.4, 1.4);

  const sorted = [...nodes].sort((a, b) => (a.props?.zIndex || 0) - (b.props?.zIndex || 0));
  for (const n of sorted) {
    if (!n.visible) continue;
    ctx.save();
    ctx.translate(n.position.x, n.position.y);
    ctx.rotate((n.rotation || 0) * Math.PI / 180);
    ctx.scale(n.scale.x, n.scale.y);
    ctx.globalAlpha = n.props?.opacity ?? 1;
    const w = n.props?.width ?? 64;
    const h = n.props?.height ?? 64;
    const col = n.props?.color ?? '#f97316';
    if ((n.type === 'Sprite2D' || n.type === 'AnimatedSprite2D') && n.props?.texturePath && imgs[n.props.texturePath]) {
      ctx.drawImage(imgs[n.props.texturePath], -w/2, -h/2, w, h);
    } else if (n.type === 'Label') {
      ctx.fillStyle = n.props?.color || '#ececec';
      ctx.font = (n.props?.fontSize || 20) + 'px system-ui,sans-serif';
      ctx.fillText(n.props?.text || '', 0, 0);
    } else if (n.type === 'Button') {
      ctx.fillStyle = col;
      ctx.fillRect(-w/2, -h/2, w, h);
      ctx.fillStyle = '#fff';
      ctx.font = '600 ' + (n.props?.fontSize || 14) + 'px system-ui,sans-serif';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText(n.props?.text || '', 0, 0);
    } else if (['Sprite2D','AnimatedSprite2D','CharacterBody2D','RigidBody2D','StaticBody2D','Panel','TileMap','Area2D'].includes(n.type)) {
      ctx.fillStyle = col;
      ctx.fillRect(-w/2, -h/2, w, h);
    }
    ctx.restore();
  }
  ctx.restore();
  requestAnimationFrame(loop);
}
requestAnimationFrame(loop);
</script>
</body>
</html>`;

  const blob = new Blob([html], { type: 'text/html;charset=utf-8' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = `${project.name.replace(/[^\wа-яА-ЯёЁ-]+/g, '_')}.html`;
  document.body.appendChild(a);
  a.click();
  a.remove();
  URL.revokeObjectURL(url);
}
