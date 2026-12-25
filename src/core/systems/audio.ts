import type { SceneNode, VfsEntry } from '../types';

export class AudioSystem {
  private active = new Map<string, HTMLAudioElement>();
  private audioData = new Map<string, string>();

  constructor(entries: VfsEntry[]) {
    for (const entry of entries) {
      if (entry.kind === 'audio' && entry.content) {
        this.audioData.set(entry.path, entry.content);
      }
    }
  }

  play(path: string, volume = 0.8, loop = false): void {
    const src = this.audioData.get(path);
    if (!src) return;
    this.stop(path);
    const el = new Audio(src);
    el.volume = Math.max(0, Math.min(1, volume));
    el.loop = loop;
    this.active.set(path, el);
    el.play().catch(() => {
      // autoplay may be blocked until user interaction
    });
  }

  stop(path: string): void {
    const el = this.active.get(path);
    if (!el) return;
    el.pause();
    el.currentTime = 0;
    this.active.delete(path);
  }

  startAutoplayNodes(nodes: SceneNode[]): void {
    for (const node of nodes) {
      if (node.type === 'AudioPlayer' && node.props.autoplay && node.props.audioPath) {
        this.play(node.props.audioPath, node.props.volume ?? 0.8, Boolean(node.props.loop));
      }
    }
  }

  setPaused(paused: boolean): void {
    for (const el of this.active.values()) {
      if (paused) el.pause();
      else el.play().catch(() => {});
    }
  }

  stopAll(): void {
    for (const el of this.active.values()) {
      el.pause();
      el.currentTime = 0;
    }
    this.active.clear();
  }
}
