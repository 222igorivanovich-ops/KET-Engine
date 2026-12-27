import { icons } from '../../core/icons';
import type { LogicBlock, LogicBlockKind, LogicGraph, VfsEntry } from '../../core/types';
import { putEntry } from '../../core/vfs';

export interface VisualLogicOptions {
  projectId: string;
  entries: VfsEntry[];
  activePath?: string | null;
  onSaved: (path: string) => Promise<void>;
  onLog: (level: 'info' | 'warn' | 'error', msg: string) => void;
}

const BLOCK_META: Record<
  LogicBlockKind,
  { title: string; group: 'event' | 'action' | 'logic'; defaultParams: Record<string, string>; hasIn: boolean; hasOut: boolean }
> = {
  platformer_move: { title: 'Движение платформера', group: 'action', defaultParams: {}, hasIn: true, hasOut: true },
  on_start: { title: 'При старте', group: 'event', defaultParams: {}, hasIn: false, hasOut: true },
  on_update: { title: 'Каждый кадр', group: 'event', defaultParams: {}, hasIn: false, hasOut: true },
  on_key: { title: 'Нажата клавиша', group: 'event', defaultParams: { key: 'ArrowRight' }, hasIn: false, hasOut: true },
  set_pos: { title: 'Задать позицию', group: 'action', defaultParams: { x: '0', y: '0' }, hasIn: true, hasOut: true },
  move_by: { title: 'Сместить (dt)', group: 'action', defaultParams: { dx: '180', dy: '0' }, hasIn: true, hasOut: true },
  rotate_by: { title: 'Повернуть (dt)', group: 'action', defaultParams: { deg: '90' }, hasIn: true, hasOut: true },
  set_scale: { title: 'Задать масштаб', group: 'action', defaultParams: { sx: '1', sy: '1' }, hasIn: true, hasOut: true },
  set_visible: { title: 'Видимость (0/1)', group: 'action', defaultParams: { visible: '1' }, hasIn: true, hasOut: true },
  set_text: { title: 'Текст Label', group: 'action', defaultParams: { target: 'HUD_Score', text: 'Очки: 1' }, hasIn: true, hasOut: true },
  play_sound: { title: 'Звук (путь)', group: 'action', defaultParams: { path: 'res://assets/hit.wav' }, hasIn: true, hasOut: true },
  set_var: { title: 'Задать переменную', group: 'logic', defaultParams: { name: 'score', value: '0' }, hasIn: true, hasOut: true },
  add_var: { title: 'Прибавить к перем.', group: 'logic', defaultParams: { name: 'score', delta: '1' }, hasIn: true, hasOut: true },
  if_cond: { title: 'Условие (A > B)', group: 'logic', defaultParams: { left: '1', right: '0' }, hasIn: true, hasOut: true },
  load_scene: { title: 'Сменить сцену', group: 'logic', defaultParams: { path: 'res://scenes/main.ketscene' }, hasIn: true, hasOut: false },
  log: { title: 'Вывод в консоль', group: 'logic', defaultParams: { text: 'Привет!' }, hasIn: true, hasOut: false },
};

export function renderVisualLogicWorkspace(options: VisualLogicOptions): HTMLElement {
  const logicFiles = options.entries.filter((e) => e.kind === 'logic');
  const activeFile =
    logicFiles.find((f) => f.path === options.activePath) ?? logicFiles[0] ?? null;

  let graph: LogicGraph = { blocks: [], edges: [] };
  if (activeFile?.content) {
    try {
      const parsed = JSON.parse(activeFile.content) as Partial<LogicGraph>;
      graph = {
        blocks: Array.isArray(parsed.blocks) ? parsed.blocks : [],
        edges: Array.isArray(parsed.edges) ? parsed.edges : [],
      };
    } catch {
      graph = { blocks: [], edges: [] };
    }
  }

  let linkingFromId: string | null = null;
  let dirty = false;

  const root = document.createElement('div');
  root.className = 'ws-view ws-visual';

  const toolbar = document.createElement('div');
  toolbar.className = 'ws-toolbar';

  const leftGroup = document.createElement('div');
  leftGroup.className = 'ws-toolbar-group';
  const fileLabel = document.createElement('span');
  fileLabel.className = 'ws-toolbar-label';

  const hintLabel = document.createElement('span');
  hintLabel.className = 'ws-toolbar-meta';
  hintLabel.textContent = 'Перетаскивайте блоки · клик по точкам для связи';

  const saveBtn = document.createElement('button');
  saveBtn.type = 'button';
  saveBtn.className = 'btn';
  saveBtn.style.cssText = 'height:22px;font-size:11px;padding:0 8px';
  saveBtn.innerHTML = `${icons.save}<span>Сохранить</span>`;

  leftGroup.append(fileLabel, hintLabel);
  toolbar.append(leftGroup, saveBtn);

  const updateHeader = () => {
    fileLabel.innerHTML = activeFile
      ? `${activeFile.name}${dirty ? '<span class="dirty-dot">*</span>' : ''}`
      : 'Нет .ketlogic';
  };
  updateHeader();

  const saveGraph = async () => {
    if (!activeFile) return;
    await putEntry(options.projectId, activeFile.path, 'logic', JSON.stringify(graph, null, 2));
    dirty = false;
    updateHeader();
    options.onLog('info', `Логика сохранена: ${activeFile.path}`);
    await options.onSaved(activeFile.path);
  };
  saveBtn.addEventListener('click', () => void saveGraph());

  const body = document.createElement('div');
  body.className = 'vl-body';

  // Левая палитра (клик добавляет реальный блок)
  const palette = document.createElement('aside');
  palette.className = 'vl-palette';

  const groups: Array<{ id: 'event' | 'action' | 'logic'; title: string }> = [
    { id: 'event', title: 'События' },
    { id: 'action', title: 'Движение' },
    { id: 'logic', title: 'Логика' },
  ];

  const canvas = document.createElement('div');
  canvas.className = 'vl-canvas';

  const wiresSvg = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
  wiresSvg.setAttribute('class', 'vl-wires');
  wiresSvg.style.width = '1400px';
  wiresSvg.style.height = '900px';

  const drawWires = () => {
    wiresSvg.innerHTML = '';
    for (const edge of graph.edges) {
      const from = graph.blocks.find((b) => b.id === edge.from);
      const to = graph.blocks.find((b) => b.id === edge.to);
      if (!from || !to) continue;
      const x1 = from.x + 175;
      const y1 = from.y + 42;
      const x2 = to.x;
      const y2 = to.y + 42;
      const cx = (x1 + x2) / 2;
      const path = document.createElementNS('http://www.w3.org/2000/svg', 'path');
      path.setAttribute('d', `M ${x1} ${y1} C ${cx} ${y1}, ${cx} ${y2}, ${x2} ${y2}`);
      path.style.cursor = 'pointer';
      path.style.pointerEvents = 'stroke';
      path.addEventListener('click', () => {
        graph.edges = graph.edges.filter((e) => e.id !== edge.id);
        dirty = true;
        updateHeader();
        drawWires();
      });
      wiresSvg.appendChild(path);
    }
  };

  const renderBlocks = () => {
    canvas.innerHTML = '';
    canvas.appendChild(wiresSvg);

    for (const block of graph.blocks) {
      const meta = BLOCK_META[block.kind];
      const el = document.createElement('div');
      el.className = 'vl-node';
      el.style.left = `${block.x}px`;
      el.style.top = `${block.y}px`;

      const hdr = document.createElement('div');
      hdr.className = `vl-node-header vl-hdr-${meta.group}`;
      const titleSpan = document.createElement('span');
      titleSpan.textContent = meta.title;
      const delBtn = document.createElement('button');
      delBtn.type = 'button';
      delBtn.className = 'vl-node-del';
      delBtn.textContent = '×';
      delBtn.title = 'Удалить блок';
      delBtn.addEventListener('click', (e) => {
        e.stopPropagation();
        graph.blocks = graph.blocks.filter((b) => b.id !== block.id);
        graph.edges = graph.edges.filter((edge) => edge.from !== block.id && edge.to !== block.id);
        dirty = true;
        updateHeader();
        renderBlocks();
      });
      hdr.append(titleSpan, delBtn);

      // Перетаскивание блока за заголовок
      hdr.addEventListener('pointerdown', (e) => {
        if (e.target === delBtn) return;
        const startX = e.clientX;
        const startY = e.clientY;
        const origX = block.x;
        const origY = block.y;
        hdr.setPointerCapture(e.pointerId);
        const onMove = (me: PointerEvent) => {
          block.x = Math.max(8, Math.round(origX + (me.clientX - startX)));
          block.y = Math.max(8, Math.round(origY + (me.clientY - startY)));
          el.style.left = `${block.x}px`;
          el.style.top = `${block.y}px`;
          drawWires();
        };
        const onUp = () => {
          dirty = true;
          updateHeader();
          hdr.removeEventListener('pointermove', onMove);
          hdr.removeEventListener('pointerup', onUp);
        };
        hdr.addEventListener('pointermove', onMove);
        hdr.addEventListener('pointerup', onUp);
      });

      const bodyEl = document.createElement('div');
      bodyEl.className = 'vl-node-body';

      if (meta.hasIn) {
        const pinIn = document.createElement('div');
        pinIn.className = 'vl-pin';
        pinIn.innerHTML = `<i></i><span>Вход</span>`;
        pinIn.addEventListener('click', (e) => {
          e.stopPropagation();
          if (linkingFromId && linkingFromId !== block.id) {
            const exists = graph.edges.some((ed) => ed.from === linkingFromId && ed.to === block.id);
            if (!exists) {
              graph.edges.push({ id: `e_${Date.now()}`, from: linkingFromId, to: block.id });
              dirty = true;
              updateHeader();
            }
            linkingFromId = null;
            renderBlocks();
          }
        });
        bodyEl.appendChild(pinIn);
      }

      for (const [paramKey, paramVal] of Object.entries(block.params)) {
        const row = document.createElement('div');
        row.className = 'vl-pin-row';
        const lbl = document.createElement('span');
        lbl.textContent = paramKey;
        const input = document.createElement('input');
        input.className = 'vl-param-input';
        input.value = paramVal;
        input.addEventListener('input', () => {
          block.params[paramKey] = input.value;
          dirty = true;
          updateHeader();
        });
        row.append(lbl, input);
        bodyEl.appendChild(row);
      }

      if (meta.hasOut) {
        const pinOut = document.createElement('div');
        pinOut.className = 'vl-pin vl-pin-out';
        pinOut.innerHTML = `<span>Выход</span><i class="${linkingFromId === block.id ? 'linking' : ''}"></i>`;
        pinOut.addEventListener('click', (e) => {
          e.stopPropagation();
          linkingFromId = linkingFromId === block.id ? null : block.id;
          renderBlocks();
        });
        bodyEl.appendChild(pinOut);
      }

      el.append(hdr, bodyEl);
      canvas.appendChild(el);
    }

    drawWires();
  };

  for (const grp of groups) {
    const wrap = document.createElement('div');
    wrap.className = 'vl-palette-group';
    const title = document.createElement('div');
    title.className = 'vl-palette-title';
    title.textContent = grp.title;
    wrap.appendChild(title);

    (Object.keys(BLOCK_META) as LogicBlockKind[])
      .filter((k) => BLOCK_META[k].group === grp.id)
      .forEach((kind) => {
        const meta = BLOCK_META[kind];
        const btn = document.createElement('div');
        btn.className = 'vl-palette-item';
        btn.innerHTML = `<span class="vl-dot vl-dot-${grp.id}"></span>${meta.title}`;
        btn.addEventListener('click', () => {
          if (!activeFile) return;
          const nextBlock: LogicBlock = {
            id: `b_${Date.now()}_${Math.random().toString(36).slice(2, 5)}`,
            kind,
            x: 60 + ((graph.blocks.length * 36) % 360),
            y: 50 + ((graph.blocks.length * 28) % 240),
            params: { ...meta.defaultParams },
          };
          graph.blocks.push(nextBlock);
          dirty = true;
          updateHeader();
          renderBlocks();
        });
        wrap.appendChild(btn);
      });

    palette.appendChild(wrap);
  }

  canvas.addEventListener('click', () => {
    if (linkingFromId) {
      linkingFromId = null;
      renderBlocks();
    }
  });

  renderBlocks();
  body.append(palette, canvas);
  root.append(toolbar, body);
  return root;
}
