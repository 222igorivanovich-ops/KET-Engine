import { t, type Locale } from '../../core/i18n';
import { mascot } from '../../core/mascot';
import { DEFAULT_SETTINGS, loadSettings, saveSettings, updateSettings } from '../../core/settings';
import type { EngineSettings, ThemePreference, UiMode } from '../../core/types';
import { showAboutModal } from './about-modal';
import { showDocsModal } from './docs-modal';
import { showFeedbackModal } from './feedback-modal';

export interface SettingsModalOptions {
  onChange?: (settings: EngineSettings) => void;
}

export function showSettingsModal(options: SettingsModalOptions = {}): void {
  const current = loadSettings();
  let pendingMode: UiMode = current.uiMode;
  let pendingLang: Locale = current.language;
  let pendingTheme: ThemePreference = current.theme;
  let pendingScale: 90 | 100 | 110 = current.uiScale;
  let pendingShowGrid = current.showGrid;
  let pendingSnapGrid = current.snapToGrid;
  let pendingGridSize: 16 | 32 | 64 = current.gridSize;
  let pendingAutosave = current.autosave;

  const backdrop = document.createElement('div');
  backdrop.className = 'modal-backdrop modal-animate-in';

  const modal = document.createElement('div');
  modal.className = 'modal modal-settings';

  const header = document.createElement('div');
  header.className = 'modal-header';

  const body = document.createElement('div');
  body.className = 'modal-body';

  // Режим интерфейса (Полный / Упрощённый)
  const uiField = document.createElement('div');
  uiField.className = 'form-field';
  const uiLabel = document.createElement('span');
  uiLabel.className = 'form-label';
  const uiGrid = document.createElement('div');
  uiGrid.className = 'mode-grid';

  const fullBtn = document.createElement('button');
  fullBtn.type = 'button';
  fullBtn.className = 'mode-option';

  const simpleBtn = document.createElement('button');
  simpleBtn.type = 'button';
  simpleBtn.className = 'mode-option';

  const syncUiButtons = (mode: UiMode) => {
    pendingMode = mode;
    fullBtn.classList.toggle('selected', mode === 'full');
    simpleBtn.classList.toggle('selected', mode === 'simple');
  };

  fullBtn.addEventListener('click', () => {
    syncUiButtons('full');
    options.onChange?.(updateSettings({ uiMode: 'full' }));
  });
  simpleBtn.addEventListener('click', () => {
    syncUiButtons('simple');
    options.onChange?.(updateSettings({ uiMode: 'simple' }));
  });

  uiGrid.append(fullBtn, simpleBtn);
  uiField.append(uiLabel, uiGrid);

  // Язык интерфейса
  const langField = document.createElement('div');
  langField.className = 'settings-row';
  const langLabel = document.createElement('span');
  const langSelect = document.createElement('select');
  langSelect.className = 'select';
  langSelect.style.width = '160px';
  langSelect.innerHTML = `
    <option value="ru">Русский</option>
    <option value="en">English</option>
    <option value="uk">Українська</option>
  `;
  langSelect.value = pendingLang;
  langSelect.addEventListener('change', () => {
    pendingLang = langSelect.value as Locale;
    options.onChange?.(updateSettings({ language: pendingLang }));
    applyLabels();
  });
  langField.append(langLabel, langSelect);

  // Тема
  const themeField = document.createElement('div');
  themeField.className = 'settings-row';
  const themeLabel = document.createElement('span');
  const themeSelect = document.createElement('select');
  themeSelect.className = 'select';
  themeSelect.style.width = '160px';
  themeSelect.addEventListener('change', () => {
    pendingTheme = themeSelect.value as ThemePreference;
    options.onChange?.(updateSettings({ theme: pendingTheme }));
  });
  themeField.append(themeLabel, themeSelect);

  // Масштаб интерфейса
  const scaleField = document.createElement('div');
  scaleField.className = 'settings-row';
  const scaleLabel = document.createElement('span');
  const scaleSelect = document.createElement('select');
  scaleSelect.className = 'select';
  scaleSelect.style.width = '160px';
  scaleSelect.innerHTML = `
    <option value="90">90%</option>
    <option value="100">100%</option>
    <option value="110">110%</option>
  `;
  scaleSelect.value = String(pendingScale);
  scaleSelect.addEventListener('change', () => {
    pendingScale = Number(scaleSelect.value) as 90 | 100 | 110;
    options.onChange?.(updateSettings({ uiScale: pendingScale }));
  });
  scaleField.append(scaleLabel, scaleSelect);

  // Сетка
  const gridRow = document.createElement('div');
  gridRow.className = 'settings-row';
  const gridLabel = document.createElement('span');
  const gridCheck = document.createElement('input');
  gridCheck.type = 'checkbox';
  gridCheck.checked = pendingShowGrid;
  gridCheck.addEventListener('change', () => {
    pendingShowGrid = gridCheck.checked;
    options.onChange?.(updateSettings({ showGrid: pendingShowGrid }));
  });
  gridRow.append(gridLabel, gridCheck);

  const snapRow = document.createElement('div');
  snapRow.className = 'settings-row';
  const snapLabel = document.createElement('span');
  const snapCheck = document.createElement('input');
  snapCheck.type = 'checkbox';
  snapCheck.checked = pendingSnapGrid;
  snapCheck.addEventListener('change', () => {
    pendingSnapGrid = snapCheck.checked;
    options.onChange?.(updateSettings({ snapToGrid: pendingSnapGrid }));
  });
  snapRow.append(snapLabel, snapCheck);

  const gridSizeRow = document.createElement('div');
  gridSizeRow.className = 'settings-row';
  const gridSizeLabel = document.createElement('span');
  const gridSizeSelect = document.createElement('select');
  gridSizeSelect.className = 'select';
  gridSizeSelect.style.width = '160px';
  gridSizeSelect.innerHTML = `
    <option value="16">16 px</option>
    <option value="32">32 px</option>
    <option value="64">64 px</option>
  `;
  gridSizeSelect.value = String(pendingGridSize);
  gridSizeSelect.addEventListener('change', () => {
    pendingGridSize = Number(gridSizeSelect.value) as 16 | 32 | 64;
    options.onChange?.(updateSettings({ gridSize: pendingGridSize }));
  });
  gridSizeRow.append(gridSizeLabel, gridSizeSelect);

  const autosaveRow = document.createElement('div');
  autosaveRow.className = 'settings-row';
  const autosaveLabel = document.createElement('span');
  const autosaveCheck = document.createElement('input');
  autosaveCheck.type = 'checkbox';
  autosaveCheck.checked = pendingAutosave;
  autosaveCheck.addEventListener('change', () => {
    pendingAutosave = autosaveCheck.checked;
    options.onChange?.(updateSettings({ autosave: pendingAutosave }));
  });
  autosaveRow.append(autosaveLabel, autosaveCheck);

  body.append(uiField, langField, themeField, scaleField, gridRow, snapRow, gridSizeRow, autosaveRow);

  const infoRow = document.createElement('div');
  infoRow.style.cssText =
    'display:flex;align-items:center;justify-content:space-between;gap:8px;padding-top:10px;border-top:1px solid var(--border-color);';
  const infoBtns = document.createElement('div');
  infoBtns.style.cssText = 'display:flex;gap:6px;';
  const docsBtn = document.createElement('button');
  docsBtn.type = 'button';
  docsBtn.className = 'btn';
  docsBtn.addEventListener('click', () => showDocsModal());
  const aboutBtn = document.createElement('button');
  aboutBtn.type = 'button';
  aboutBtn.className = 'btn';
  aboutBtn.addEventListener('click', () => showAboutModal());
  const feedbackBtn = document.createElement('button');
  feedbackBtn.type = 'button';
  feedbackBtn.className = 'btn';
  feedbackBtn.textContent = 'Отзыв';
  feedbackBtn.addEventListener('click', () => showFeedbackModal());
  infoBtns.append(docsBtn, aboutBtn, feedbackBtn);

  const sleepImg = document.createElement('img');
  sleepImg.src = mascot.sleep;
  sleepImg.alt = 'KET mascot';
  sleepImg.style.cssText = 'height:32px;object-fit:contain;opacity:0.9;';
  infoRow.append(infoBtns, sleepImg);
  body.appendChild(infoRow);

  const footer = document.createElement('div');
  footer.className = 'modal-footer';
  footer.style.justifyContent = 'space-between';

  const resetBtn = document.createElement('button');
  resetBtn.className = 'btn';
  resetBtn.type = 'button';
  resetBtn.addEventListener('click', () => {
    saveSettings({ ...DEFAULT_SETTINGS });
    pendingMode = DEFAULT_SETTINGS.uiMode;
    pendingLang = DEFAULT_SETTINGS.language;
    pendingTheme = DEFAULT_SETTINGS.theme;
    pendingScale = DEFAULT_SETTINGS.uiScale;
    pendingShowGrid = DEFAULT_SETTINGS.showGrid;
    pendingSnapGrid = DEFAULT_SETTINGS.snapToGrid;
    pendingGridSize = DEFAULT_SETTINGS.gridSize;
    pendingAutosave = DEFAULT_SETTINGS.autosave;
    langSelect.value = pendingLang;
    themeSelect.value = pendingTheme;
    scaleSelect.value = String(pendingScale);
    gridCheck.checked = pendingShowGrid;
    snapCheck.checked = pendingSnapGrid;
    gridSizeSelect.value = String(pendingGridSize);
    autosaveCheck.checked = pendingAutosave;
    applyLabels();
    options.onChange?.({ ...DEFAULT_SETTINGS });
  });

  const closeBtn = document.createElement('button');
  closeBtn.className = 'btn btn-primary';
  closeBtn.type = 'button';
  const close = () => {
    const finalSettings: EngineSettings = {
      uiMode: pendingMode,
      language: pendingLang,
      theme: pendingTheme,
      uiScale: pendingScale,
      showGrid: pendingShowGrid,
      snapToGrid: pendingSnapGrid,
      gridSize: pendingGridSize,
      autosave: pendingAutosave,
    };
    saveSettings(finalSettings);
    options.onChange?.(finalSettings);
    backdrop.remove();
  };
  closeBtn.addEventListener('click', close);
  backdrop.addEventListener('click', (e) => {
    if (e.target === backdrop) close();
  });
  footer.append(resetBtn, closeBtn);

  const applyLabels = () => {
    header.textContent = t(pendingLang, 'engineSettings');
    uiLabel.textContent = t(pendingLang, 'uiMode');
    fullBtn.innerHTML = `<span class="mode-option-title">${t(pendingLang, 'uiFull')}</span><span class="mode-option-desc">${t(pendingLang, 'uiFullDesc')}</span>`;
    simpleBtn.innerHTML = `<span class="mode-option-title">${t(pendingLang, 'uiSimple')}</span><span class="mode-option-desc">${t(pendingLang, 'uiSimpleDesc')}</span>`;
    syncUiButtons(pendingMode);
    langLabel.textContent = t(pendingLang, 'language');
    themeLabel.textContent = t(pendingLang, 'theme');
    themeSelect.innerHTML = `
      <option value="system">${t(pendingLang, 'themeSystem')}</option>
      <option value="dark">${t(pendingLang, 'themeDark')}</option>
      <option value="light">${t(pendingLang, 'themeLight')}</option>
    `;
    themeSelect.value = pendingTheme;
    scaleLabel.textContent = t(pendingLang, 'uiScale');
    gridLabel.textContent = t(pendingLang, 'showGrid');
    snapLabel.textContent = t(pendingLang, 'snapGrid');
    gridSizeLabel.textContent = t(pendingLang, 'gridSize');
    autosaveLabel.textContent = t(pendingLang, 'autosave');
    docsBtn.textContent = t(pendingLang, 'docs');
    aboutBtn.textContent = t(pendingLang, 'about');
    resetBtn.textContent = pendingLang === 'en' ? 'Reset' : pendingLang === 'uk' ? 'Скинути' : 'Сбросить';
    closeBtn.textContent = t(pendingLang, 'done');
  };

  applyLabels();

  modal.append(header, body, footer);
  backdrop.appendChild(modal);
  document.body.appendChild(backdrop);
}
