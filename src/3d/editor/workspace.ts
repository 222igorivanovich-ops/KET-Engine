import { spatialLabel as t } from './labels';
import { SpatialViewport } from '../runtime/viewport';
import { newSpatialNode, type SpatialKind, type SpatialScene } from '../model/types';
import type { PlayState, VfsEntry } from '../../core/types';

export interface SpatialEditorControl {
  setPlayState: (state: PlayState) => Promise<void>;
  dispose: () => void;
}
export function mountSpatialEditor(host: HTMLElement, data: SpatialScene, entries: VfsEntry[],
  beforeChange: () => void, changed: () => void, requestPlay: (state: PlayState) => void): SpatialEditorControl {
  const root = document.createElement('div'); root.className = 'babylon-workspace';
  const toolbar = document.createElement('div'); toolbar.className = 'babylon-toolbar';
  const canvas = document.createElement('canvas'); canvas.className = 'babylon-canvas';
  root.append(toolbar, canvas); host.append(root);
  const viewport = new SpatialViewport(canvas, () => {}, (id, next) => {
    const node = data.nodes.find(n => n.id === id);
    if (node) { beforeChange(); Object.assign(node, next); changed(); }
  });
  function button(label: string, action: () => void) {
    const b = document.createElement('button'); b.textContent = label; b.onclick = action;
    toolbar.append(b); return b;
  }
  let state: PlayState = 'stopped';
  const play = button(t('Play 3D'), () => requestPlay(state === 'stopped' ? 'playing' : 'stopped'));
  button('Babylon Inspector', () => { void viewport.showInspector().catch(console.error); });
  const kind = document.createElement('select');
  const kinds: SpatialKind[] = ['box','sphere','plane','cylinder','torus','light','camera','model'];
  kinds.forEach(k => kind.add(new Option(t(k), k))); toolbar.append(kind);
  function refresh() { void viewport.rebuild(data, entries); }
  button(t('Add'), () => {
    beforeChange(); data.nodes.push(newSpatialNode(kind.value as SpatialKind, data.nodes)); changed(); refresh();
  });
  for (const tool of ['select','move','rotate','scale'] as const)
    button(t(tool), () => viewport.setTool(tool));
  button(t('Export GLB'), () => { void viewport.exportGlb().catch(console.error); });
  refresh();
  return {
    async setPlayState(next) {
      if (next === state) return;
      if (next === 'paused') viewport.setPaused(true);
      else if (state === 'paused' && next === 'playing') viewport.setPaused(false);
      else await viewport.setPlaying(next === 'playing');
      state = next; play.textContent = t(state === 'stopped' ? 'Play 3D' : 'Stop 3D');
    },
    dispose() { viewport.dispose(); root.remove(); }
  };
}
