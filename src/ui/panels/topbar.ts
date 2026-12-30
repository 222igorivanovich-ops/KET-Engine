import { t } from '../../core/i18n';
import { icons } from '../../core/icons';
import { loadSettings } from '../../core/settings';
import type { EditorTool, PlayState, WorkspaceMode } from '../../core/types';
import { showDocsModal } from '../components/docs-modal';
import { openDropdown } from '../components/dropdown';

export interface TopbarOptions {
  projectName: string;
  sceneName: string;
  dirty: boolean;
  activeWorkspace: WorkspaceMode;
  activeTool: EditorTool;
  playState: PlayState;
  onBackToProjects: () => void;
  onTogglePanel: (panel: 'left' | 'right' | 'bottom' | 'focus') => void;
  onSaveScene: () => void;
  onNewScene: () => void;
  onExportHtml: () => void;
  onExportAndroid: () => void;
  onBackupProject: () => void;
  onOpenSettings: () => void;
  onAddNode: () => void;
  onUndo: () => void;
  onRedo: () => void;
  onDuplicateNode: () => void;
  onDeleteNode: () => void;
  onWorkspaceChange: (workspace: WorkspaceMode) => void;
  onToolChange: (tool: EditorTool) => void;
  onPlayStateChange: (state: PlayState) => void;
}

const WORKSPACES: Array<{ id: WorkspaceMode; key: string }> = [
  { id: 'scene', key: 'wsScene' },
  { id: '3d', key: '3D' },
  { id: 'tilemap', key: 'wsTilemap' },
  { id: 'visual', key: 'wsVisual' },
  { id: 'code', key: 'wsCode' },
  { id: 'animation', key: 'wsAnim' },
];

export function renderTopbar(options: TopbarOptions): {
  element: HTMLElement;
  setActiveWorkspace: (ws: WorkspaceMode) => void;
  setPlayState: (state: PlayState) => void;
  setSceneLabel: (name: string, dirty: boolean) => void;
} {
  const lang = loadSettings().language;
  let currentWorkspace = options.activeWorkspace;
  const bar = document.createElement('header');
  bar.className = 'topbar';

  const left = document.createElement('div');
  left.className = 'topbar-group';

  const backBtn = document.createElement('button');
  backBtn.className = 'btn-icon';
  backBtn.type = 'button';
  backBtn.title = 'К менеджеру проектов';
  backBtn.innerHTML = icons.back;
  backBtn.addEventListener('click', options.onBackToProjects);

  const brand = document.createElement('div');
  brand.className = 'topbar-brand';
  const sceneSpan = document.createElement('span');
  const setSceneLabel = (name: string, dirty: boolean) => {
    sceneSpan.innerHTML = `${options.projectName} · ${name}${dirty ? '<span class="dirty-dot">*</span>' : ''}`;
  };
  setSceneLabel(options.sceneName, options.dirty);
  brand.appendChild(sceneSpan);

  // Реальные выпадающие меню
  const menuGroup = document.createElement('div');
  menuGroup.className = 'topbar-group topbar-menu-group';

  const fileBtn = document.createElement('button');
  fileBtn.className = 'topbar-menu-btn';
  fileBtn.type = 'button';
  fileBtn.textContent = t(lang, 'menuFile');
  fileBtn.addEventListener('click', () => {
    const l = loadSettings().language;
    openDropdown(fileBtn, [
      { label: t(l, 'newScene'), onClick: options.onNewScene },
      { label: t(l, 'saveScene'), shortcut: 'Ctrl+S', onClick: options.onSaveScene },
      { separator: true },
      { label: t(l, 'engineSettings'), onClick: options.onOpenSettings },
      { separator: true },
      { label: t(l, 'backToProjects'), onClick: options.onBackToProjects },
    ]);
  });

  const editBtn = document.createElement('button');
  editBtn.className = 'topbar-menu-btn';
  editBtn.type = 'button';
  editBtn.textContent = t(lang, 'menuEdit');
  editBtn.addEventListener('click', () => {
    const l = loadSettings().language;
    openDropdown(editBtn, [
      { label: t(l, 'undo'), shortcut: 'Ctrl+Z', onClick: options.onUndo },
      { label: t(l, 'redo'), shortcut: 'Ctrl+Y', onClick: options.onRedo },
      { separator: true },
      { label: t(l, 'duplicateNode'), shortcut: 'Ctrl+D', onClick: options.onDuplicateNode },
      { label: t(l, 'deleteNode'), shortcut: 'Del', danger: true, onClick: options.onDeleteNode },
    ]);
  });

  const sceneBtn = document.createElement('button');
  sceneBtn.className = 'topbar-menu-btn';
  sceneBtn.type = 'button';
  sceneBtn.textContent = t(lang, 'menuScene');
  sceneBtn.addEventListener('click', () => {
    const l = loadSettings().language;
    openDropdown(sceneBtn, [
      { label: t(l, 'addNode'), onClick: options.onAddNode },
      { label: t(l, 'newScene'), onClick: options.onNewScene },
      { label: t(l, 'saveScene'), shortcut: 'Ctrl+S', onClick: options.onSaveScene },
    ]);
  });

  const projectBtn = document.createElement('button');
  projectBtn.className = 'topbar-menu-btn';
  projectBtn.type = 'button';
  projectBtn.textContent = t(lang, 'menuProject');
  projectBtn.addEventListener('click', () => {
    const l = loadSettings().language;
    openDropdown(projectBtn, [
      { label: t(l, 'runGame'), shortcut: 'F5', onClick: () => options.onPlayStateChange('playing') },
      { separator: true },
      { label: currentWorkspace === '3d' ? '3D HTML5 (.html)' : t(l, 'exportHtml'), onClick: options.onExportHtml },
      { label: 'Android APK / AAB (WebView)', onClick: options.onExportAndroid },
      { label: t(l, 'backupProject'), onClick: options.onBackupProject },
      { separator: true },
      { label: t(l, 'engineSettings'), onClick: options.onOpenSettings },
    ]);
  });

  menuGroup.append(fileBtn, editBtn, sceneBtn, projectBtn);

  const sep1 = document.createElement('div');
  sep1.className = 'topbar-sep topbar-menu-group';

  const toolBtns: Record<string, HTMLButtonElement> = {};
  const tools: Array<{ id: EditorTool; title: string; icon: string }> = [
    { id: 'select', title: 'Выбор (Q)', icon: icons.select },
    { id: 'move', title: 'Перемещение (W)', icon: icons.move },
    { id: 'rotate', title: 'Поворот (E)', icon: icons.rotate },
    { id: 'scale', title: 'Масштаб (R)', icon: icons.scale },
  ];
  for (const tool of tools) {
    const btn = document.createElement('button');
    btn.className = tool.id === options.activeTool ? 'btn-icon active' : 'btn-icon';
    btn.type = 'button';
    btn.title = tool.title;
    btn.setAttribute('aria-label', tool.title);
    btn.innerHTML = tool.icon;
    btn.addEventListener('click', () => {
      Object.values(toolBtns).forEach((b) => b.classList.remove('active'));
      btn.classList.add('active');
      options.onToolChange(tool.id);
    });
    toolBtns[tool.id] = btn;
  }

  left.append(backBtn, brand, menuGroup, sep1, ...Object.values(toolBtns));

  // Центр: рабочие области
  const center = document.createElement('div');
  center.className = 'workspace-tabs';
  const wsBtns = new Map<WorkspaceMode, HTMLButtonElement>();
  for (const ws of WORKSPACES) {
    const btn = document.createElement('button');
    btn.className = ws.id === options.activeWorkspace ? 'workspace-tab active' : 'workspace-tab';
    btn.type = 'button';
    btn.textContent = ws.id === '3d' ? '3D' : t(lang, ws.key);
    btn.addEventListener('click', () => options.onWorkspaceChange(ws.id));
    wsBtns.set(ws.id, btn);
    center.appendChild(btn);
  }

  // Право: Save + Play/Pause/Stop + Settings
  const right = document.createElement('div');
  right.className = 'topbar-group';

  const saveBtn = document.createElement('button');
  saveBtn.className = 'btn-icon';
  saveBtn.type = 'button';
  saveBtn.title = 'Сохранить сцену (Ctrl+S)';
  saveBtn.innerHTML = icons.save;
  saveBtn.addEventListener('click', options.onSaveScene);

  const playControls = document.createElement('div');
  playControls.className = 'play-controls';

  const playBtn = document.createElement('button');
  playBtn.className = 'btn-icon btn-play';
  playBtn.type = 'button';
  playBtn.title = 'Запустить игру (F5)';
  playBtn.innerHTML = icons.play;

  const pauseBtn = document.createElement('button');
  pauseBtn.className = 'btn-icon';
  pauseBtn.type = 'button';
  pauseBtn.title = 'Пауза';
  pauseBtn.innerHTML = icons.pause;

  const stopBtn = document.createElement('button');
  stopBtn.className = 'btn-icon';
  stopBtn.type = 'button';
  stopBtn.title = 'Остановить';
  stopBtn.innerHTML = icons.stop;

  const syncPlayButtons = (state: PlayState) => {
    playBtn.classList.toggle('active', state === 'playing');
    pauseBtn.classList.toggle('active', state === 'paused');
    pauseBtn.disabled = state === 'stopped';
    stopBtn.disabled = state === 'stopped';
  };
  syncPlayButtons(options.playState);

  playBtn.addEventListener('click', () => {
    playBtn.blur();
    options.onPlayStateChange('playing');
  });
  pauseBtn.addEventListener('click', () => {
    pauseBtn.blur();
    options.onPlayStateChange(pauseBtn.classList.contains('active') ? 'playing' : 'paused');
  });
  stopBtn.addEventListener('click', () => {
    stopBtn.blur();
    options.onPlayStateChange('stopped');
  });

  playControls.append(playBtn, pauseBtn, stopBtn);

  const settingsBtn = document.createElement('button');
  settingsBtn.className = 'btn-icon';
  settingsBtn.type = 'button';
  settingsBtn.title = 'Настройки движка';
  settingsBtn.innerHTML = icons.settings;
  settingsBtn.addEventListener('click', options.onOpenSettings);

  const helpBtn = document.createElement('button');
  helpBtn.className = 'btn-icon';
  helpBtn.type = 'button';
  helpBtn.title = 'Подсказки и горячие клавиши';
  helpBtn.style.cssText = 'font-weight:700;font-size:13px;';
  helpBtn.textContent = '?';
  helpBtn.addEventListener('click', () => {
    showDocsModal();
  });

  right.append(saveBtn, playControls, helpBtn, settingsBtn);
  bar.append(left, right);
  const chrome = document.createElement('div');
  chrome.className = 'editor-chrome';
  const navigation = document.createElement('nav');
  navigation.className = 'workspace-navigation';
  navigation.setAttribute('aria-label', 'Editor workspaces');
  const layout = document.createElement('button');
  layout.className = 'workspace-layout-button';
  layout.textContent = 'Panels';
  layout.title = 'Editor panels';
  layout.onclick = () => openDropdown(layout, [
    { label: 'Scene and files', onClick: () => options.onTogglePanel('left') },
    { label: 'Inspector', onClick: () => options.onTogglePanel('right') },
    { label: 'Console', onClick: () => options.onTogglePanel('bottom') },
    { separator: true },
    { label: 'Focus viewport', onClick: () => options.onTogglePanel('focus') },
  ]);
  navigation.append(center, layout);
  chrome.append(bar, navigation);

  return {
    element: chrome,
    setActiveWorkspace(ws: WorkspaceMode) {
      currentWorkspace = ws;
      wsBtns.forEach((btn, id) => {
        btn.classList.toggle('active', id === ws);
        btn.setAttribute('aria-current', id === ws ? 'page' : 'false');
      });
    },
    setPlayState: syncPlayButtons,
    setSceneLabel,
  };
}
