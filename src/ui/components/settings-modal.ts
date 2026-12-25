import { t, type Locale } from '../../core/i18n';
import { mascot } from '../../core/mascot';
import { loadSettings, updateSettings } from '../../core/settings';
import type { EngineSettings, ThemePreference, UiMode } from '../../core/types';
import { showAboutModal } from './about-modal';
import { showDocsModal } from './docs-modal';

export interface SettingsModalOptions {
  onChange?: (settings: EngineSettings) => void;
}

export function showSettingsModal(options: SettingsModalOptions = {}): void {
  const current = loadSettings();

  const backdrop = document.createElement('div');
  backdrop.className = 'modal-backdrop modal-animate-in';

  const modal = document.createElement('div');
  modal.className = 'modal modal-settings';

  const header = document.createElement('div');
  header.className = 'modal-header';
  header.textContent = 'Настройки движка';

  const body = document.createElement('div');
  body.className = 'modal-body';

  // Режим интерфейса (Полный / Упрощённый)
  const uiField = document.createElement('div');
  uiField.className = 'form-field';
  uiField.innerHTML = `<span class="form-label">Режим интерфейса</span>`;
  const uiGrid = document.createElement('div');
  uiGrid.className = 'mode-grid';

  const fullBtn = document.createElement('button');
  fullBtn.type = 'button';
  fullBtn.className = 'mode-option';
  fullBtn.innerHTML = `<span class="mode-option-title">Полный</span><span class="mode-option-desc">Все панели, меню, файлы, консоль и рабочие области.</span>`;

  const simpleBtn = document.createElement('button');
  simpleBtn.type = 'button';
  simpleBtn.className = 'mode-option';
  simpleBtn.innerHTML = `<span class="mode-option-title">Упрощённый</span><span class="mode-option-desc">Минималистичный и компактный интерфейс без лишних панелей.</span>`;

  let pendingMode: UiMode = current.uiMode;
  const syncUiButtons = (mode: UiMode) => {
    pendingMode = mode;
    fullBtn.classList.toggle('selected', mode === 'full');
    simpleBtn.classList.toggle('selected', mode === 'simple');
  };
  syncUiButtons(current.uiMode);

  fullBtn.addEventListener('click', () => {
    syncUiButtons('full');
    options.onChange?.(updateSettings({ uiMode: 'full' }));
  });
  simpleBtn.addEventListener('click', () => {
    syncUiButtons('simple');
    options.onChange?.(updateSettings({ uiMode: 'simple' }));
  });

  uiGrid.append(fullBtn, simpleBtn);
  uiField.appendChild(uiGrid);

  // Тема
  const themeField = document.createElement('div');
  themeField.className = 'settings-row';
  const themeLabel = document.createElement('span');
  themeLabel.textContent = 'Тема оформления';
  const themeSelect = document.createElement('select');
  themeSelect.className = 'select';
  themeSelect.style.width = '160px';
  themeSelect.innerHTML = `
    <option value="system">Авто (системная)</option>
    <option value="dark">Тёмная</option>
    <option value="light">Светлая</option>
  `;
  themeSelect.value = current.theme;
  themeSelect.addEventListener('change', () => {
    options.onChange?.(updateSettings({ theme: themeSelect.value as ThemePreference }));
  });
  themeField.append(themeLabel, themeSelect);

  // Масштаб интерфейса
  const scaleField = document.createElement('div');
  scaleField.className = 'settings-row';
  const scaleLabel = document.createElement('span');
  scaleLabel.textContent = 'Масштаб интерфейса';
  const scaleSelect = document.createElement('select');
  scaleSelect.className = 'select';
  scaleSelect.style.width = '160px';
  scaleSelect.innerHTML = `
    <option value="90">90% (Компактно)</option>
    <option value="100">100% (Обычно)</option>
    <option value="110">110% (Крупнее)</option>
  `;
  scaleSelect.value = String(current.uiScale);
  scaleSelect.addEventListener('change', () => {
    options.onChange?.(updateSettings({ uiScale: Number(scaleSelect.value) as 90 | 100 | 110 }));
  });
  scaleField.append(scaleLabel, scaleSelect);

  // Сетка
  const gridRow = document.createElement('div');
  gridRow.className = 'settings-row';
  const gridLabel = document.createElement('span');
  gridLabel.textContent = 'Показывать сетку';
  const gridCheck = document.createElement('input');
  gridCheck.type = 'checkbox';
  gridCheck.checked = current.showGrid;
  gridCheck.addEventListener('change', () => {
    options.onChange?.(updateSettings({ showGrid: gridCheck.checked }));
  });
  gridRow.append(gridLabel, gridCheck);

  const snapRow = document.createElement('div');
  snapRow.className = 'settings-row';
  const snapLabel = document.createElement('span');
  snapLabel.textContent = 'Привязка к сетке';
  const snapCheck = document.createElement('input');
  snapCheck.type = 'checkbox';
  snapCheck.checked = current.snapToGrid;
  snapCheck.addEventListener('change', () => {
    options.onChange?.(updateSettings({ snapToGrid: snapCheck.checked }));
  });
  snapRow.append(snapLabel, snapCheck);

  const gridSizeRow = document.createElement('div');
  gridSizeRow.className = 'settings-row';
  const gridSizeLabel = document.createElement('span');
  gridSizeLabel.textContent = 'Шаг сетки (px)';
  const gridSizeSelect = document.createElement('select');
  gridSizeSelect.className = 'select';
  gridSizeSelect.style.width = '160px';
  gridSizeSelect.innerHTML = `
    <option value="16">16 px</option>
    <option value="32">32 px</option>
    <option value="64">64 px</option>
  `;
  gridSizeSelect.value = String(current.gridSize);
  gridSizeSelect.addEventListener('change', () => {
    options.onChange?.(updateSettings({ gridSize: Number(gridSizeSelect.value) as 16 | 32 | 64 }));
  });
  gridSizeRow.append(gridSizeLabel, gridSizeSelect);

  const autosaveRow = document.createElement('div');
  autosaveRow.className = 'settings-row';
  const autosaveLabel = document.createElement('span');
  autosaveLabel.textContent = 'Автосохранение сцен';
  const autosaveCheck = document.createElement('input');
  autosaveCheck.type = 'checkbox';
  autosaveCheck.checked = current.autosave;
  autosaveCheck.addEventListener('change', () => {
    options.onChange?.(updateSettings({ autosave: autosaveCheck.checked }));
  });
  autosaveRow.append(autosaveLabel, autosaveCheck);

  const langField = document.createElement('div');
  langField.className = 'settings-row';
  const langLabel = document.createElement('span');
  langLabel.textContent = t(current.language, 'language');
  const langSelect = document.createElement('select');
  langSelect.className = 'select';
  langSelect.style.width = '160px';
  langSelect.innerHTML = `
    <option value="ru">Русский</option>
    <option value="en">English</option>
    <option value="uk">Українська</option>
  `;
  langSelect.value = current.language;
  langSelect.addEventListener('change', () => {
    options.onChange?.(updateSettings({ language: langSelect.value as Locale }));
  });
  langField.append(langLabel, langSelect);

  body.append(uiField, langField, themeField, scaleField, gridRow, snapRow, gridSizeRow, autosaveRow);

  const infoRow = document.createElement('div');
  infoRow.style.cssText =
    'display:flex;align-items:center;justify-content:space-between;gap:8px;padding-top:10px;border-top:1px solid var(--border-color);';
  const infoBtns = document.createElement('div');
  infoBtns.style.cssText = 'display:flex;gap:6px;';
  const docsBtn = document.createElement('button');
  docsBtn.type = 'button';
  docsBtn.className = 'btn';
  docsBtn.textContent = 'Документация';
  docsBtn.addEventListener('click', () => showDocsModal());
  const aboutBtn = document.createElement('button');
  aboutBtn.type = 'button';
  aboutBtn.className = 'btn';
  aboutBtn.textContent = 'О движке';
  aboutBtn.addEventListener('click', () => showAboutModal());
  infoBtns.append(docsBtn, aboutBtn);

  const sleepImg = document.createElement('img');
  sleepImg.src = mascot.sleep;
  sleepImg.alt = 'KET mascot';
  sleepImg.style.cssText = 'height:32px;object-fit:contain;opacity:0.9;';
  infoRow.append(infoBtns, sleepImg);
  body.appendChild(infoRow);

  const footer = document.createElement('div');
  footer.className = 'modal-footer';
  const closeBtn = document.createElement('button');
  closeBtn.className = 'btn btn-primary';
  closeBtn.type = 'button';
  closeBtn.textContent = 'Готово';
  const close = () => {
    updateSettings({ uiMode: pendingMode });
    backdrop.remove();
  };
  closeBtn.addEventListener('click', close);
  backdrop.addEventListener('click', (e) => {
    if (e.target === backdrop) close();
  });
  footer.appendChild(closeBtn);

  modal.append(header, body, footer);
  backdrop.appendChild(modal);
  document.body.appendChild(backdrop);
}
