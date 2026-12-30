import { mascot } from '../../core/mascot';

export function showAboutModal(): void {
  const backdrop = document.createElement('div');
  backdrop.className = 'modal-backdrop modal-animate-in';

  const modal = document.createElement('div');
  modal.className = 'modal';
  modal.style.maxWidth = '500px';

  const header = document.createElement('div');
  header.className = 'modal-header';
  header.textContent = 'О движке';

  const body = document.createElement('div');
  body.className = 'modal-body';
  body.style.cssText = 'gap:12px;font-size:13px;';
  body.innerHTML = `
    <div style="display:flex;align-items:center;gap:14px;">
      <img src="${mascot.logo}" alt="KET Engine" style="width:64px;height:64px;object-fit:contain;flex-shrink:0;" />
      <div>
        <div style="font-size:18px;font-weight:700;color:var(--text-primary);">KET Engine v3.0.0-dev</div>
        <div style="font-size:12px;color:var(--text-secondary);">Лёгкий 2D-движок для создания браузерных и кроссплатформенных игр.</div>
        <div style="font-size:11px;color:var(--accent);margin-top:4px;font-family:var(--font-mono);">Лицензия: MIT (открытый исходный код)</div>
      </div>
    </div>
    <div style="border-top:1px solid var(--border-color);padding-top:10px;">
      <div style="font-weight:600;color:var(--text-primary);margin-bottom:6px;font-size:12px;">Используемые открытые технологии и лицензии:</div>
      <ul style="margin:0;padding-left:18px;font-size:12px;color:var(--text-secondary);line-height:1.65;">
        <li><b>PixiJS v8</b> — MIT License</li>
        <li><b>TypeScript v5</b> — Apache License 2.0</li>
        <li><b>Vite v6</b> — MIT License</li>
        <li><b>Node.js v22</b> (сборка) — MIT License</li>
        <li><b>GTK 3</b> (системная оболочка Linux) — LGPL-2.1-or-later</li>
        <li><b>WebKit2GTK 4.1</b> (системный WebView Linux) — LGPL-2.1 / BSD-2-Clause</li>
      </ul>
    </div>
    <div style="display:flex;align-items:center;justify-content:space-between;padding-top:6px;border-top:1px solid var(--border-color);">
      <span style="font-size:11px;color:var(--text-muted);">© 2026 KET Engine · Open Source</span>
      <img src="${mascot.sleep}" alt="KET sleep" style="height:36px;object-fit:contain;opacity:0.9;" />
    </div>
  `;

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
