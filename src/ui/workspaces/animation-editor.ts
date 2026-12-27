import { icons } from '../../core/icons';
import { applyAnimatedValue, sampleTrackValue, createDefaultStateMachine } from '../../core/systems/animation';
import type { AnimProperty, AnimationClip, SceneData, VfsEntry } from '../../core/types';
import { putEntry } from '../../core/vfs';

export interface AnimationEditorOptions {
  projectId: string;
  entries: VfsEntry[];
  scene: SceneData;
  activePath?: string | null;
  onPreviewUpdate: () => void;
  onSaved: (path: string) => Promise<void>;
  onLog: (level: 'info' | 'warn' | 'error', msg: string) => void;
}

export function renderAnimationWorkspace(options: AnimationEditorOptions): {
  element: HTMLElement;
  dispose: () => void;
} {
  const animFiles = options.entries.filter((e) => e.kind === 'animation');
  const activeFile = animFiles.find((f) => f.path === options.activePath) ?? animFiles[0] ?? null;

  let clip: AnimationClip = { name: 'clip', duration: 1.2, fps: 60, loop: true, tracks: [] };
  if (activeFile?.content) {
    try {
      const parsed = JSON.parse(activeFile.content) as Partial<AnimationClip>;
      clip = {
        name: parsed.name || 'clip',
        duration: parsed.duration || 1.2,
        fps: parsed.fps || 60,
        loop: parsed.loop !== false,
        tracks: Array.isArray(parsed.tracks) ? parsed.tracks : [],
        stateMachine: parsed.stateMachine,
      };
    } catch {
      // keep default
    }
  }

  let currentTime = 0;
  let playing = false;
  let rafId: number | null = null;
  let lastTick = 0;
  let dirty = false;

  const root = document.createElement('div');
  root.className = 'ws-view ws-anim';

  const toolbar = document.createElement('div');
  toolbar.className = 'ws-toolbar';

  const left = document.createElement('div');
  left.className = 'ws-toolbar-group';

  const playBtn = document.createElement('button');
  playBtn.type = 'button';
  playBtn.className = 'btn-icon';
  playBtn.title = 'Проиграть предпросмотр';
  playBtn.innerHTML = icons.play;

  const stopBtn = document.createElement('button');
  stopBtn.type = 'button';
  stopBtn.className = 'btn-icon';
  stopBtn.title = 'Стоп';
  stopBtn.innerHTML = icons.stop;

  const label = document.createElement('span');
  label.className = 'ws-toolbar-label';

  const addTrackBtn = document.createElement('button');
  addTrackBtn.type = 'button';
  addTrackBtn.className = 'btn';
  addTrackBtn.style.cssText = 'height:22px;font-size:11px;padding:0 8px';
  addTrackBtn.textContent = '+ Дорожка';

  const right = document.createElement('div');
  right.className = 'ws-toolbar-group';

  const durInput = document.createElement('input');
  durInput.type = 'number';
  durInput.step = '0.1';
  durInput.min = '0.2';
  durInput.className = 'anim-toolbar-input';
  durInput.value = String(clip.duration);
  durInput.title = 'Длительность (сек)';

  const saveBtn = document.createElement('button');
  saveBtn.type = 'button';
  saveBtn.className = 'btn';
  saveBtn.style.cssText = 'height:22px;font-size:11px;padding:0 8px';
  saveBtn.innerHTML = `${icons.save}<span>Сохранить</span>`;

  left.append(playBtn, stopBtn, label, addTrackBtn);
  right.append(durInput, saveBtn);
  toolbar.append(left, right);

  const machineBtn = document.createElement('button');
  machineBtn.type = 'button';
  machineBtn.className = 'btn';
  machineBtn.textContent = 'Состояния';
  right.appendChild(machineBtn);
  machineBtn.addEventListener('click', () => {
    const dialog = document.createElement('dialog');
    const field = document.createElement('textarea');
    field.rows = 16;
    field.cols = 60;
    field.value = JSON.stringify(clip.stateMachine ?? createDefaultStateMachine(clip.name), null, 2);
    const apply = document.createElement('button');
    apply.textContent = 'Применить';
    const error = document.createElement('div');
    apply.onclick = () => {
      try {
        const machine = JSON.parse(field.value);
        if (!Array.isArray(machine.states) || !Array.isArray(machine.transitions)) throw new Error('Нужны states и transitions');
        clip.stateMachine = machine;
        dirty = true;
        updateLabel();
        dialog.close();
      } catch (e) { error.textContent = String(e); }
    };
    const cancel = document.createElement('button');
    cancel.textContent = 'Закрыть';
    cancel.onclick = () => dialog.close();
    dialog.append(field, error, apply, cancel);
    dialog.onclose = () => dialog.remove();
    document.body.appendChild(dialog);
    dialog.showModal();
  });

  const body = document.createElement('div');
  body.className = 'anim-body';

  const updateLabel = () => {
    label.innerHTML = `${clip.name}${dirty ? '<span class="dirty-dot">*</span>' : ''} · ${currentTime.toFixed(2)}s`;
  };

  const applyAtTime = (t: number) => {
    currentTime = Math.max(0, Math.min(clip.duration, t));
    for (const track of clip.tracks) {
      const node = options.scene.nodes.find((n) => n.name === track.nodeName);
      if (!node) continue;
      const val = sampleTrackValue(track.keyframes, currentTime);
      if (val !== null) {
        applyAnimatedValue(node, track.property, val);
      }
    }
    options.onPreviewUpdate();
    updateLabel();
    const playhead = body.querySelector<HTMLElement>('.anim-playhead');
    if (playhead) {
      const pct = clip.duration > 0 ? currentTime / clip.duration : 0;
      playhead.style.left = `calc(180px + (100% - 180px) * ${pct})`;
    }
  };

  const stopPlayback = () => {
    playing = false;
    if (rafId !== null) {
      cancelAnimationFrame(rafId);
      rafId = null;
    }
    playBtn.classList.remove('active');
  };

  const tick = (now: number) => {
    if (!playing) return;
    const dt = Math.min((now - lastTick) / 1000, 0.05);
    lastTick = now;
    let next = currentTime + dt;
    if (next > clip.duration) {
      if (clip.loop) {
        next = 0;
      } else {
        applyAtTime(clip.duration);
        stopPlayback();
        return;
      }
    }
    applyAtTime(next);
    rafId = requestAnimationFrame(tick);
  };

  playBtn.addEventListener('click', () => {
    if (playing) {
      stopPlayback();
      return;
    }
    playing = true;
    playBtn.classList.add('active');
    lastTick = performance.now();
    rafId = requestAnimationFrame(tick);
  });

  stopBtn.addEventListener('click', () => {
    stopPlayback();
    applyAtTime(0);
  });

  durInput.addEventListener('change', () => {
    clip.duration = Math.max(0.2, Number(durInput.value) || 1);
    dirty = true;
    renderTracks();
    updateLabel();
  });

  addTrackBtn.addEventListener('click', () => {
    const firstNode = options.scene.nodes.find((n) => n.parentId !== null) ?? options.scene.nodes[0];
    if (!firstNode) return;
    const prop: AnimProperty = 'position.x';
    clip.tracks.push({
      id: `tr_${Date.now()}`,
      nodeName: firstNode.name,
      property: prop,
      keyframes: [{ id: `k_${Date.now()}`, time: currentTime, value: firstNode.position.x }],
    });
    dirty = true;
    renderTracks();
    updateLabel();
  });

  saveBtn.addEventListener('click', () => {
    if (!activeFile) return;
    void putEntry(options.projectId, activeFile.path, 'animation', JSON.stringify(clip, null, 2)).then(async () => {
      dirty = false;
      updateLabel();
      options.onLog('info', `Анимация сохранена: ${activeFile.path}`);
      await options.onSaved(activeFile.path);
    });
  });

  const renderTracks = () => {
    body.innerHTML = '';

    const rulerRow = document.createElement('div');
    rulerRow.className = 'anim-ruler-row';
    const corner = document.createElement('div');
    corner.className = 'anim-track-name anim-ruler-corner';
    corner.textContent = 'Дорожка';
    const ruler = document.createElement('div');
    ruler.className = 'anim-ruler';
    for (let i = 0; i <= 4; i += 1) {
      const sp = document.createElement('span');
      sp.textContent = `${((clip.duration * i) / 4).toFixed(1)}s`;
      ruler.appendChild(sp);
    }
    ruler.addEventListener('click', (e) => {
      const rect = ruler.getBoundingClientRect();
      const ratio = Math.max(0, Math.min(1, (e.clientX - rect.left) / rect.width));
      applyAtTime(ratio * clip.duration);
    });
    rulerRow.append(corner, ruler);

    const tracksWrap = document.createElement('div');
    tracksWrap.className = 'anim-tracks';

    const playhead = document.createElement('div');
    playhead.className = 'anim-playhead';
    const pct = clip.duration > 0 ? currentTime / clip.duration : 0;
    playhead.style.left = `calc(180px + (100% - 180px) * ${pct})`;
    tracksWrap.appendChild(playhead);

    for (const track of clip.tracks) {
      const row = document.createElement('div');
      row.className = 'anim-row';

      const nameCell = document.createElement('div');
      nameCell.className = 'anim-track-name';
      nameCell.style.justifyContent = 'space-between';
      nameCell.textContent = `${track.nodeName}:${track.property}`;

      const lane = document.createElement('div');
      lane.className = 'anim-track-lane';
      lane.title = 'Двойной клик — добавить ключ';

      for (const key of track.keyframes) {
        const dot = document.createElement('span');
        dot.className = 'anim-key';
        dot.style.left = `${(key.time / clip.duration) * 100}%`;
        dot.title = `${key.time.toFixed(2)}s = ${key.value} (клик — перейти, ПКМ — удалить)`;
        dot.addEventListener('click', (e) => {
          e.stopPropagation();
          applyAtTime(key.time);
        });
        dot.addEventListener('contextmenu', (e) => {
          e.preventDefault();
          track.keyframes = track.keyframes.filter((k) => k.id !== key.id);
          dirty = true;
          renderTracks();
          updateLabel();
        });
        lane.appendChild(dot);
      }

      lane.addEventListener('dblclick', (e) => {
        const rect = lane.getBoundingClientRect();
        const ratio = Math.max(0, Math.min(1, (e.clientX - rect.left) / rect.width));
        const t = Number((ratio * clip.duration).toFixed(2));
        const node = options.scene.nodes.find((n) => n.name === track.nodeName);
        const value =
          track.property === 'position.x'
            ? node?.position.x ?? 0
            : track.property === 'position.y'
              ? node?.position.y ?? 0
              : track.property === 'rotation'
                ? node?.rotation ?? 0
                : 1;
        track.keyframes.push({ id: `k_${Date.now()}`, time: t, value });
        dirty = true;
        renderTracks();
        updateLabel();
      });

      row.append(nameCell, lane);
      tracksWrap.appendChild(row);
    }

    body.append(rulerRow, tracksWrap);
  };

  root.append(toolbar, body);
  updateLabel();
  renderTracks();

  return {
    element: root,
    dispose: stopPlayback,
  };
}
