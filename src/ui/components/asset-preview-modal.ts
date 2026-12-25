import { formatBytes } from '../../core/vfs';
import type { VfsEntry } from '../../core/types';

export function showAssetPreviewModal(entry: VfsEntry): void {
  const backdrop = document.createElement('div');
  backdrop.className = 'modal-backdrop modal-animate-in';

  const modal = document.createElement('div');
  modal.className = 'modal';
  modal.style.maxWidth = '520px';

  const header = document.createElement('div');
  header.className = 'modal-header';
  header.textContent = entry.name;

  const body = document.createElement('div');
  body.className = 'modal-body';
  body.style.alignItems = 'center';

  if (entry.kind === 'image' && entry.content) {
    const img = document.createElement('img');
    img.src = entry.content;
    img.alt = entry.name;
    img.style.cssText =
      'max-width:100%;max-height:320px;object-fit:contain;border:1px solid var(--border-color);border-radius:4px;background:var(--bg-input);';
    const meta = document.createElement('div');
    meta.style.cssText = 'font-size:11px;color:var(--text-muted);font-family:var(--font-mono);';
    meta.textContent = `${entry.path} · ${formatBytes(entry.sizeBytes)}`;
    img.onload = () => {
      meta.textContent = `${entry.path} · ${img.naturalWidth}×${img.naturalHeight} · ${formatBytes(entry.sizeBytes)}`;
    };
    body.append(img, meta);
  } else if (entry.kind === 'audio' && entry.content) {
    const audio = document.createElement('audio');
    audio.src = entry.content;
    audio.controls = true;
    audio.style.width = '100%';
    const meta = document.createElement('div');
    meta.style.cssText = 'font-size:11px;color:var(--text-muted);font-family:var(--font-mono);';
    meta.textContent = `${entry.path} · ${formatBytes(entry.sizeBytes)}`;
    body.append(audio, meta);
  } else {
    const text = document.createElement('div');
    text.style.cssText = 'font-size:12px;color:var(--text-secondary);';
    text.textContent = `${entry.path} (${formatBytes(entry.sizeBytes)})`;
    body.appendChild(text);
  }

  const footer = document.createElement('div');
  footer.className = 'modal-footer';
  const closeBtn = document.createElement('button');
  closeBtn.className = 'btn btn-primary';
  closeBtn.type = 'button';
  closeBtn.textContent = 'Закрыть';
  const close = () => backdrop.remove();
  closeBtn.addEventListener('click', close);
  backdrop.addEventListener('click', (e) => {
    if (e.target === backdrop) close();
  });
  footer.appendChild(closeBtn);

  modal.append(header, body, footer);
  backdrop.appendChild(modal);
  document.body.appendChild(backdrop);
}
