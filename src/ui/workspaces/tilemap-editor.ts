import { icons } from '../../core/icons';
import { createDefaultTileMapData, parseTileKey, setTile } from '../../core/systems/tilemap';
import type { SceneData, SceneNode, TileMapData, VfsEntry } from '../../core/types';

export interface TileMapEditorOptions {
  scene: SceneData;
  entries?: VfsEntry[];
  onCreateTileMapNode: () => SceneNode;
  onChanged: () => void;
  onLog: (level: 'info' | 'warn' | 'error', msg: string) => void;
}

export function renderTileMapWorkspace(options: TileMapEditorOptions): HTMLElement {
  const root = document.createElement('div');
  root.className = 'ws-view ws-tilemap';

  let tileMapNode = options.scene.nodes.find((n) => n.type === 'TileMap') ?? null;

  if (!tileMapNode) {
    const empty = document.createElement('div');
    empty.style.cssText =
      'flex:1;display:flex;flex-direction:column;align-items:center;justify-content:center;gap:12px;color:var(--text-secondary);padding:24px;text-align:center;';
    empty.innerHTML = `<div style="font-size:15px;font-weight:600;color:var(--text-primary)">В сцене нет узла TileMap</div><div style="font-size:12px;color:var(--text-muted)">Создайте TileMap, чтобы рисовать уровни кистью, настраивать слои и коллизии.</div>`;
    const btn = document.createElement('button');
    btn.type = 'button';
    btn.className = 'btn btn-primary';
    btn.innerHTML = `${icons.plus}<span>Создать TileMap</span>`;
    btn.addEventListener('click', () => {
      options.onCreateTileMapNode();
      const parent = root.parentElement;
      if (parent) {
        parent.innerHTML = '';
        parent.appendChild(renderTileMapWorkspace(options));
      }
    });
    empty.appendChild(btn);
    root.appendChild(empty);
    return root;
  }

  if (!tileMapNode.props.tileMap) {
    tileMapNode.props.tileMap = createDefaultTileMapData(32);
  }
  const tm: TileMapData = tileMapNode.props.tileMap;
  let activeLayerId = tm.layers[0]?.id ?? '';
  let activeTileId = tm.tileSet.palette[0]?.id ?? 1;
  let tool: 'brush' | 'eraser' = 'brush';

  // Верхняя панель TileMap
  const toolbar = document.createElement('div');
  toolbar.className = 'ws-toolbar';

  const left = document.createElement('div');
  left.className = 'ws-toolbar-group';

  const brushBtn = document.createElement('button');
  brushBtn.type = 'button';
  brushBtn.className = 'btn';
  brushBtn.style.cssText = 'height:22px;font-size:11px;padding:0 8px;';
  brushBtn.textContent = 'Кисть';

  const eraserBtn = document.createElement('button');
  eraserBtn.type = 'button';
  eraserBtn.className = 'btn';
  eraserBtn.style.cssText = 'height:22px;font-size:11px;padding:0 8px;';
  eraserBtn.textContent = 'Ластик';

  const syncTool = () => {
    brushBtn.classList.toggle('btn-primary', tool === 'brush');
    eraserBtn.classList.toggle('btn-primary', tool === 'eraser');
  };
  syncTool();
  brushBtn.addEventListener('click', () => {
    tool = 'brush';
    syncTool();
  });
  eraserBtn.addEventListener('click', () => {
    tool = 'eraser';
    syncTool();
  });

  const sizeSelect = document.createElement('select');
  sizeSelect.className = 'anim-select';
  sizeSelect.title = 'Размер тайла';
  sizeSelect.innerHTML = `<option value="16">16 px</option><option value="32">32 px</option><option value="64">64 px</option>`;
  sizeSelect.value = String(tm.tileSet.tileSize);
  sizeSelect.addEventListener('change', () => {
    tm.tileSet.tileSize = Number(sizeSelect.value) as 16 | 32 | 64;
    options.onChanged();
    drawCanvas();
  });

  left.append(brushBtn, eraserBtn, sizeSelect);

  const right = document.createElement('div');
  right.className = 'ws-toolbar-group';
  const info = document.createElement('span');
  info.className = 'ws-toolbar-meta';
  info.textContent = `${tileMapNode.name} · ЛКМ: рисовать, ПКМ: стирать`;
  right.appendChild(info);

  toolbar.append(left, right);

  // Тело: слева слои + TileSet, справа сетка рисования
  const body = document.createElement('div');
  body.className = 'vl-body';

  const sidebar = document.createElement('aside');
  sidebar.className = 'vl-palette';

  const layersBox = document.createElement('div');
  layersBox.className = 'vl-palette-group';

  const paletteBox = document.createElement('div');
  paletteBox.className = 'vl-palette-group';

  const renderSidebar = () => {
    layersBox.innerHTML = '';
    const lh = document.createElement('div');
    lh.style.cssText = 'display:flex;align-items:center;justify-content:space-between;margin-bottom:4px;';
    lh.innerHTML = `<span class="vl-palette-title" style="margin:0">Слои</span>`;
    const addLayerBtn = document.createElement('button');
    addLayerBtn.type = 'button';
    addLayerBtn.className = 'btn-icon';
    addLayerBtn.style.cssText = 'width:20px;height:20px;';
    addLayerBtn.title = 'Добавить слой';
    addLayerBtn.innerHTML = icons.plus;
    addLayerBtn.addEventListener('click', () => {
      const next = {
        id: `layer_${Date.now()}`,
        name: `Слой ${tm.layers.length + 1}`,
        visible: true,
        solid: false,
        tiles: {},
      };
      tm.layers.push(next);
      activeLayerId = next.id;
      options.onChanged();
      renderSidebar();
      drawCanvas();
    });
    lh.appendChild(addLayerBtn);
    layersBox.appendChild(lh);

    for (const layer of tm.layers) {
      const row = document.createElement('div');
      row.className = layer.id === activeLayerId ? 'vl-palette-item active-tm' : 'vl-palette-item';
      row.style.justifyContent = 'space-between';
      if (layer.id === activeLayerId) {
        row.style.background = 'var(--bg-selected)';
        row.style.color = 'var(--accent)';
      }

      const nameSpan = document.createElement('span');
      nameSpan.textContent = layer.name;
      nameSpan.style.flex = '1';

      const colCheck = document.createElement('input');
      colCheck.type = 'checkbox';
      colCheck.checked = layer.solid;
      colCheck.title = 'Коллизия слоя';
      colCheck.addEventListener('click', (e) => e.stopPropagation());
      colCheck.addEventListener('change', () => {
        layer.solid = colCheck.checked;
        options.onChanged();
      });

      const visCheck = document.createElement('input');
      visCheck.type = 'checkbox';
      visCheck.checked = layer.visible;
      visCheck.title = 'Видимость слоя';
      visCheck.addEventListener('click', (e) => e.stopPropagation());
      visCheck.addEventListener('change', () => {
        layer.visible = visCheck.checked;
        options.onChanged();
        drawCanvas();
      });

      row.append(nameSpan, colCheck, visCheck);
      row.addEventListener('click', () => {
        activeLayerId = layer.id;
        renderSidebar();
      });
      layersBox.appendChild(row);
    }

    paletteBox.innerHTML = '';
    const ph = document.createElement('div');
    ph.style.cssText = 'display:flex;align-items:center;justify-content:space-between;margin-bottom:4px;';
    ph.innerHTML = `<span class="vl-palette-title" style="margin:0">TileSet</span>`;
    const addTileBtn = document.createElement('button');
    addTileBtn.type = 'button';
    addTileBtn.className = 'btn-icon';
    addTileBtn.style.cssText = 'width:20px;height:20px;';
    addTileBtn.title = 'Добавить тайл';
    addTileBtn.innerHTML = icons.plus;
    addTileBtn.addEventListener('click', () => {
      const nextId = tm.tileSet.palette.reduce((m, p) => Math.max(m, p.id), 0) + 1;
      tm.tileSet.palette.push({
        id: nextId,
        name: `Тайл ${nextId}`,
        color: '#f97316',
        solid: true,
      });
      activeTileId = nextId;
      options.onChanged();
      renderSidebar();
    });
    ph.appendChild(addTileBtn);
    paletteBox.appendChild(ph);

    for (const tile of tm.tileSet.palette) {
      const row = document.createElement('div');
      row.className = 'vl-palette-item';
      row.style.justifyContent = 'space-between';
      if (tile.id === activeTileId) {
        row.style.background = 'var(--bg-selected)';
        row.style.color = 'var(--accent)';
      }

      const swatch = document.createElement('input');
      swatch.type = 'color';
      swatch.value = tile.color;
      swatch.style.cssText = 'width:18px;height:18px;border:none;padding:0;background:transparent;cursor:pointer;';
      swatch.addEventListener('click', (e) => e.stopPropagation());
      swatch.addEventListener('input', () => {
        tile.color = swatch.value;
        options.onChanged();
        drawCanvas();
      });

      const name = document.createElement('span');
      name.textContent = tile.name;
      name.style.flex = '1';

      const solidCb = document.createElement('input');
      solidCb.type = 'checkbox';
      solidCb.checked = tile.solid;
      solidCb.title = 'Твёрдый (коллизия)';
      solidCb.addEventListener('click', (e) => e.stopPropagation());
      solidCb.addEventListener('change', () => {
        tile.solid = solidCb.checked;
        options.onChanged();
      });

      row.append(swatch, name, solidCb);
      const images = (options.entries ?? []).filter((e) => e.kind === 'image');
      if (images.length > 0 && tile.id === activeTileId) {
        const texSel = document.createElement('select');
        texSel.className = 'select input-sm';
        texSel.style.cssText = 'margin:2px 0 4px;height:22px;font-size:10px;';
        texSel.innerHTML = `<option value="">(Цвет)</option>`;
        for (const img of images) {
          const opt = document.createElement('option');
          opt.value = img.path;
          opt.textContent = img.name;
          texSel.appendChild(opt);
        }
        texSel.value = tile.texturePath ?? '';
        texSel.addEventListener('change', () => {
          tile.texturePath = texSel.value || undefined;
          options.onChanged();
        });
        paletteBox.appendChild(row);
        paletteBox.appendChild(texSel);
        row.addEventListener('click', () => {
          activeTileId = tile.id;
          tool = 'brush';
          syncTool();
          renderSidebar();
        });
        continue;
      }
      row.addEventListener('click', () => {
        activeTileId = tile.id;
        tool = 'brush';
        syncTool();
        renderSidebar();
      });
      paletteBox.appendChild(row);
    }
  };

  sidebar.append(layersBox, paletteBox);

  // Canvas рисования тайлов
  const canvasWrap = document.createElement('div');
  canvasWrap.style.cssText = 'position:relative;flex:1;overflow:auto;background:var(--bg-viewport);';
  const canvas = document.createElement('canvas');
  canvas.width = 768;
  canvas.height = 480;
  canvas.style.cssText = 'display:block;cursor:crosshair;';
  canvasWrap.appendChild(canvas);

  const ctx = canvas.getContext('2d');
  const ORIGIN_X = 384;
  const ORIGIN_Y = 240;

  const drawCanvas = () => {
    if (!ctx) return;
    const ts = tm.tileSet.tileSize;
    ctx.fillStyle = '#18181b';
    ctx.fillRect(0, 0, canvas.width, canvas.height);

    // Сетка
    ctx.strokeStyle = 'rgba(255,255,255,0.08)';
    ctx.lineWidth = 1;
    for (let x = ORIGIN_X % ts; x < canvas.width; x += ts) {
      ctx.beginPath();
      ctx.moveTo(x, 0);
      ctx.lineTo(x, canvas.height);
      ctx.stroke();
    }
    for (let y = ORIGIN_Y % ts; y < canvas.height; y += ts) {
      ctx.beginPath();
      ctx.moveTo(0, y);
      ctx.lineTo(canvas.width, y);
      ctx.stroke();
    }

    // Оси (0, 0)
    ctx.strokeStyle = 'rgba(249,115,22,0.5)';
    ctx.beginPath();
    ctx.moveTo(0, ORIGIN_Y);
    ctx.lineTo(canvas.width, ORIGIN_Y);
    ctx.moveTo(ORIGIN_X, 0);
    ctx.lineTo(ORIGIN_X, canvas.height);
    ctx.stroke();

    const colorMap = new Map(tm.tileSet.palette.map((p) => [p.id, p]));
    for (const layer of tm.layers) {
      if (!layer.visible) continue;
      for (const [k, tid] of Object.entries(layer.tiles)) {
        const meta = colorMap.get(tid);
        if (!meta) continue;
        const { gx, gy } = parseTileKey(k);
        const px = ORIGIN_X + gx * ts;
        const py = ORIGIN_Y + gy * ts;
        ctx.fillStyle = meta.color;
        ctx.fillRect(px, py, ts, ts);
        ctx.strokeStyle = 'rgba(255,255,255,0.22)';
        ctx.strokeRect(px + 0.5, py + 0.5, ts - 1, ts - 1);
      }
    }
  };

  let painting = false;
  let paintErase = false;

  const paintAtEvent = (e: PointerEvent) => {
    const layer = tm.layers.find((l) => l.id === activeLayerId);
    if (!layer) return;
    const rect = canvas.getBoundingClientRect();
    const x = e.clientX - rect.left;
    const y = e.clientY - rect.top;
    const ts = tm.tileSet.tileSize;
    const gx = Math.floor((x - ORIGIN_X) / ts);
    const gy = Math.floor((y - ORIGIN_Y) / ts);
    setTile(layer, gx, gy, paintErase || tool === 'eraser' ? null : activeTileId);
    drawCanvas();
  };

  canvas.addEventListener('pointerdown', (e) => {
    painting = true;
    paintErase = e.button === 2;
    canvas.setPointerCapture(e.pointerId);
    paintAtEvent(e);
  });
  canvas.addEventListener('pointermove', (e) => {
    if (!painting) return;
    paintAtEvent(e);
  });
  canvas.addEventListener('pointerup', (e) => {
    if (painting) {
      painting = false;
      paintErase = false;
      options.onChanged();
    }
    try {
      canvas.releasePointerCapture(e.pointerId);
    } catch {
      // ignore
    }
  });
  canvas.addEventListener('contextmenu', (e) => e.preventDefault());

  renderSidebar();
  drawCanvas();
  body.append(sidebar, canvasWrap);
  root.append(toolbar, body);
  return root;
}
