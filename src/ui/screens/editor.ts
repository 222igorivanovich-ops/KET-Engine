import { remapResourcePath, remapSceneReferences } from '../../core/vfs';
import { cloneSubtree } from '../../core/scene-graph';
import { connectAiBridge } from '../../ai/bridge';
import { downloadProjectBackup } from '../../core/backup';
import { exportAndroidProjectGuide } from '../../core/export-android';
import { exportProjectToHtml } from '../../core/export-html';
import { t } from '../../core/i18n';
import { syncProjectToDisk } from '../../core/native-bridge';
import { createNode } from '../../core/node-catalog';
import { GameRuntime } from '../../core/runtime';
import { loadSettings, onSettingsChange } from '../../core/settings';
import { SceneHistory } from '../../core/systems/history';
import {
  createEmptyScene,
  ensureProjectWorkspace,
  parseSceneJson,
  updateProjectRecord,
} from '../../core/storage';
import type {
  EditorTool,
  EngineSettings,
  MobilePane,
  PlayState,
  ProjectRecord,
  SceneData,
  VfsEntry,
  WorkspaceMode,
} from '../../core/types';
import { getEntry, listEntries, putEntry } from '../../core/vfs';
import { showAssetPreviewModal } from '../components/asset-preview-modal';
import { showCreateNodeModal } from '../components/create-node-modal';
import { showPromptModal } from '../components/modal';
import { showSettingsModal } from '../components/settings-modal';
import { showToast } from '../components/toast';
import { renderBottomPanel } from '../panels/bottom-panel';
import { renderFileSystem } from '../panels/filesystem';
import { renderInspector } from '../panels/inspector';
import { renderSceneHierarchy } from '../panels/scene-hierarchy';
import { renderSceneView } from '../panels/scene-view';
import { renderTopbar } from '../panels/topbar';
import { renderAnimationWorkspace } from '../workspaces/animation-editor';
import { renderCodeEditorWorkspace } from '../workspaces/code-editor';
import { renderTileMapWorkspace } from '../workspaces/tilemap-editor';
import { renderVisualLogicWorkspace } from '../workspaces/visual-logic';

export interface EditorCallbacks {
  onBackToProjects: () => void;
}

export function renderEditor(
  container: HTMLElement,
  initialProject: ProjectRecord,
  callbacks: EditorCallbacks,
): () => void {
  const project: ProjectRecord = { ...initialProject };
  let settings: EngineSettings = loadSettings();
  let entries: VfsEntry[] = [];
  let openScenePaths: string[] = [];
  let scene: SceneData = createEmptyScene('MainScene', project.activeScenePath);
  let sceneLoaded = false;
  let selectedNodeId: string | null = null;
  let activeWorkspace: WorkspaceMode = 'scene';
  let activeTool: EditorTool = 'select';
  let playState: PlayState = 'stopped';
  let mobilePane: MobilePane = 'viewport';
  let dirty = false;
  let sceneRevision = 0;
  let saveQueue: Promise<void> = Promise.resolve();
  let runtimeGeneration = 0;
  let autosaveTimer: number | null = null;
  let runtime: GameRuntime | null = null;
  let activeWorkspaceCleanup: (() => void) | null = null;
  let activeScriptPath: string | null = null;
  let activeLogicPath: string | null = null;
  let activeAnimPath: string | null = null;
  let clipboardTree: { rootId: string; nodes: SceneData['nodes'] } | null = null;
  const history = new SceneHistory();

  const recordHistory = () => {
    history.push(scene);
  };

  const applyRestoredScene = (restored: SceneData, label: string) => {
    scene = restored;
    if (selectedNodeId && !scene.nodes.some((n) => n.id === selectedNodeId)) {
      selectedNodeId = scene.nodes[0]?.id ?? null;
    }
    refreshSceneOnly();
    inspector.update(scene.nodes.find((n) => n.id === selectedNodeId) ?? null, entries, scene.nodes);
    setDirty(true);
    log('debug', 'info', label);
  };

  const performUndo = () => {
    const prev = history.undo(scene);
    if (!prev) return;
    applyRestoredScene(prev, 'Отмена действия (Undo).');
  };

  const performRedo = () => {
    const next = history.redo(scene);
    if (!next) return;
    applyRestoredScene(next, 'Повтор действия (Redo).');
  };

  const shell = document.createElement('div');
  shell.className = 'editor-shell';

  const bottomPanel = renderBottomPanel();
  const log = (channel: 'console' | 'output' | 'debug', level: 'info' | 'warn' | 'error', msg: string) => {
    bottomPanel.addLog(channel, level, msg);
  };

  const syncSceneTabs = () => {
    const tabs = openScenePaths.map((path) => {
      const entry = entries.find((e) => e.path === path);
      const rawName = path === scene.path ? scene.name : (entry?.name.replace(/\.ketscene$/i, '') ?? path);
      return {
        path,
        name: rawName,
        dirty: path === scene.path && dirty,
      };
    });
    sceneView.setSceneTabs(tabs, scene.path);
  };

  const setDirty = (value: boolean) => {
    dirty = value;
    if (value) sceneRevision++;
    topbar.setSceneLabel(scene.name, dirty);
    syncSceneTabs();
    if (dirty && settings.autosave) {
      if (autosaveTimer !== null) window.clearTimeout(autosaveTimer);
      autosaveTimer = window.setTimeout(() => {
        void saveScene(true);
      }, 450);
    }
  };

  const saveScene = async (silent = false) => {
    if (!sceneLoaded) return;
    const path = scene.path;
    const revision = sceneRevision;
    const content = JSON.stringify(scene, null, 2);
    const write = saveQueue.catch(() => {}).then(async () => { await putEntry(project.id, path, 'scene', content); });
    saveQueue = write;
    await write;
    if (scene.path === path && sceneRevision === revision) {
      updateProjectRecord(project.id, { activeScenePath: path });
      dirty = false;
      topbar.setSceneLabel(scene.name, false);
      syncSceneTabs();
    }
    if (!silent) {
      log('output', 'info', `Сцена сохранена: ${scene.path}`);
    }
    await reloadEntries();
    void syncProjectToDisk(project, entries);
  };

  const reloadEntries = async () => {
    entries = await listEntries(project.id);
    fileSystem.update(entries);
    if (openScenePaths.length === 0) {
      openScenePaths = entries.filter((e) => e.kind === 'scene').map((e) => e.path);
    }
    if (!openScenePaths.includes(scene.path)) {
      openScenePaths.push(scene.path);
    }
    syncSceneTabs();
    const sel = scene.nodes.find((n) => n.id === selectedNodeId) ?? null;
    inspector.update(sel, entries, scene.nodes);
  };

  const loadSceneFromVfs = async (path: string) => {
    if (dirty && path !== scene.path) {
      await saveScene(true);
    }
    const entry = await getEntry(project.id, path);
    scene = parseSceneJson(entry?.content, path);
    project.activeScenePath = path;
    if (!openScenePaths.includes(path)) {
      openScenePaths.push(path);
    }
    updateProjectRecord(project.id, { activeScenePath: path });
    selectedNodeId = scene.nodes[3]?.id ?? scene.nodes[1]?.id ?? scene.nodes[0]?.id ?? null;
    dirty = false;
    topbar.setSceneLabel(scene.name, false);
    syncSceneTabs();
    hierarchy.update(scene.nodes, selectedNodeId);
    inspector.update(scene.nodes.find((n) => n.id === selectedNodeId) ?? null, entries, scene.nodes);
    await sceneView.refreshScene(scene, selectedNodeId, entries);
  };

  const refreshSceneOnly = () => {
    hierarchy.update(scene.nodes, selectedNodeId);
    void sceneView.refreshScene(scene, selectedNodeId, entries);
  };

  const sceneView = renderSceneView({
    settings,
    onSelectNode(nodeId) {
      selectedNodeId = nodeId;
      hierarchy.update(scene.nodes, selectedNodeId);
      inspector.update(scene.nodes.find((n) => n.id === nodeId) ?? null, entries, scene.nodes);
      sceneView.setSelection(nodeId);
    },
    onMoveNode(nodeId, x, y) {
      const target = scene.nodes.find((n) => n.id === nodeId);
      if (!target) return;
      recordHistory();
      target.position.x = x;
      target.position.y = y;
      inspector.update(target, entries, scene.nodes);
      setDirty(true);
    },
    onDropAsset(asset, x, y) {
      if (asset.kind !== 'image') return;
      recordHistory();
      const baseName = asset.name.replace(/\.[^.]+$/, '') || 'Sprite';
      const spr = createNode('Sprite2D', baseName, scene.nodes[0]?.id ?? null, {
        position: { x, y },
        props: { width: 64, height: 64, texturePath: asset.path, color: '#ffffff' },
      });
      scene.nodes.push(spr);
      selectedNodeId = spr.id;
      refreshSceneOnly();
      inspector.update(spr, entries, scene.nodes);
      setDirty(true);
      log('console', 'info', `Добавлен спрайт «${spr.name}» из ${asset.path}.`);
    },
    onViewportTabChange(tab) {
      if (tab === 'scene') {
        if (playState !== 'stopped') stopRuntime();
        activeWorkspace = 'scene';
        topbar.setActiveWorkspace('scene');
      } else if (tab === 'game' && playState === 'stopped') {
        void startRuntime();
      }
    },
    onSelectSceneTab(path) {
      void loadSceneFromVfs(path).then(() => {
        switchWorkspace('scene');
      });
    },
    onCloseSceneTab(path) {
      if (openScenePaths.length <= 1) return;
      openScenePaths = openScenePaths.filter((p) => p !== path);
      if (path === scene.path) {
        void loadSceneFromVfs(openScenePaths[0]);
      } else {
        syncSceneTabs();
      }
    },
    onNewSceneTab: () => createNewSceneDialog(),
  });

  const duplicateSelected = (nodeId?: string) => {
    const id = nodeId ?? selectedNodeId;
    const src = scene.nodes.find((n) => n.id === id);
    if (!src || src.parentId === null) return;
    recordHistory();
    const copies = cloneSubtree(src.id, scene.nodes, src.parentId, () => `node_${Math.random().toString(36).slice(2, 10)}`);
    const copy = copies[0];
    scene.nodes.push(...copies);
    selectedNodeId = copy.id;
    refreshSceneOnly();
    inspector.update(copy, entries, scene.nodes);
    setDirty(true);
    log('console', 'info', `Дублирован узел: ${copy.name}`);
  };

  const deleteSelected = (nodeId?: string) => {
    const id = nodeId ?? selectedNodeId;
    const target = scene.nodes.find((n) => n.id === id);
    if (!target || target.parentId === null) return;
    recordHistory();
    const toRemove = new Set<string>([target.id]);
    let added = true;
    while (added) {
      added = false;
      for (const n of scene.nodes) {
        if (n.parentId && toRemove.has(n.parentId) && !toRemove.has(n.id)) {
          toRemove.add(n.id);
          added = true;
        }
      }
    }
    scene.nodes = scene.nodes.filter((n) => !toRemove.has(n.id));
    selectedNodeId = scene.nodes[0]?.id ?? null;
    refreshSceneOnly();
    inspector.update(scene.nodes.find((n) => n.id === selectedNodeId) ?? null, entries, scene.nodes);
    setDirty(true);
    log('console', 'info', `Удалён узел: ${target.name}`);
  };

  const openAddNodeModal = () => {
    showCreateNodeModal({
      onCreate(nodeType) {
        recordHistory();
        const nextIndex = scene.nodes.length + 1;
        const parent = scene.nodes.find((n) => n.id === selectedNodeId) ?? scene.nodes[0];
        const newNode = createNode(nodeType, `${nodeType}_${nextIndex}`, parent?.id ?? null);
        scene.nodes.push(newNode);
        selectedNodeId = newNode.id;
        refreshSceneOnly();
        inspector.update(newNode, entries, scene.nodes);
        setDirty(true);
        log('console', 'info', `Добавлен узел «${newNode.name}» (${nodeType}).`);
      },
    });
  };

  const createNewSceneDialog = () => {
    const existingCount = entries.filter((e) => e.kind === 'scene').length;
    showPromptModal({
      title: 'Новая сцена',
      label: 'Имя сцены',
      initialValue: `level_${existingCount + 1}`,
      confirmText: 'Создать',
      onConfirm: (rawName) => {
        const clean = rawName.replace(/\.ketscene$/i, '').trim();
        if (!clean) return;
        const path = `res://scenes/${clean}.ketscene`;
        void (async () => {
          const existing = await getEntry(project.id, path);
          if (!existing) {
            const newScene = createEmptyScene(clean, path);
            await putEntry(project.id, path, 'scene', JSON.stringify(newScene, null, 2));
          }
          if (!openScenePaths.includes(path)) {
            openScenePaths.push(path);
          }
          await reloadEntries();
          await loadSceneFromVfs(path);
          switchWorkspace('scene');
          syncSceneTabs();
          log('output', 'info', existing ? `Открыта сцена: ${path}` : `Создана и открыта сцена: ${path}`);
        })();
      },
    });
  };

  const inspector = renderInspector({
    onNodeChange() {
      refreshSceneOnly();
      setDirty(true);
    },
    onDuplicateNode: (id) => duplicateSelected(id),
    onDeleteNode: (id) => deleteSelected(id),
  });

  const hierarchy = renderSceneHierarchy({
    nodes: scene.nodes,
    selectedNodeId,
    onSelectNode(nodeId) {
      selectedNodeId = nodeId;
      hierarchy.update(scene.nodes, selectedNodeId);
      sceneView.setSelection(nodeId);
      inspector.update(scene.nodes.find((n) => n.id === nodeId) ?? null, entries, scene.nodes);
    },
    onAddNode: openAddNodeModal,
    onToggleVisible(nodeId) {
      const target = scene.nodes.find((n) => n.id === nodeId);
      if (!target) return;
      target.visible = !target.visible;
      refreshSceneOnly();
      setDirty(true);
    },
    onDuplicateNode: (id) => duplicateSelected(id),
    onDeleteNode: (id) => deleteSelected(id),
  });

  const fileSystem = renderFileSystem({
    projectId: project.id,
    entries,
    onEntriesChanged: reloadEntries,
    async onRenamed(oldPath, newPath) {
      const remap = (path: string) => remapResourcePath(path, oldPath, newPath);
      remapSceneReferences(scene, oldPath, newPath);
      project.mainScenePath = remap(project.mainScenePath);
      project.activeScenePath = remap(project.activeScenePath);
      openScenePaths = openScenePaths.map(remap);
      updateProjectRecord(project.id, { mainScenePath: project.mainScenePath, activeScenePath: project.activeScenePath });
      setDirty(true);
      await saveScene(true);
    },
    onOpenFile(entry) {
      if (entry.kind === 'scene') {
        void loadSceneFromVfs(entry.path).then(() => {
          switchWorkspace('scene');
          log('output', 'info', `Открыта сцена: ${entry.path}`);
        });
      } else if (entry.kind === 'script' || entry.kind === 'config') {
        activeScriptPath = entry.path;
        switchWorkspace('code');
      } else if (entry.kind === 'logic') {
        activeLogicPath = entry.path;
        switchWorkspace('visual');
      } else if (entry.kind === 'animation') {
        activeAnimPath = entry.path;
        switchWorkspace('animation');
      } else if (entry.kind === 'image' || entry.kind === 'audio') {
        showAssetPreviewModal(entry);
      } else {
        log('output', 'info', `Выбран ресурс: ${entry.path}`);
      }
    },
    onLog: (lvl, msg) => log('output', lvl, msg),
  });

  const mountWorkspaceOverlay = (ws: WorkspaceMode) => {
    if (activeWorkspaceCleanup) {
      activeWorkspaceCleanup();
      activeWorkspaceCleanup = null;
    }
    sceneView.overlayHost.innerHTML = '';

    if (ws === 'code') {
      const el = renderCodeEditorWorkspace({
        projectId: project.id,
        entries,
        activePath: activeScriptPath,
        onSaved: async () => reloadEntries(),
        onLog: (lvl, msg) => log('output', lvl, msg),
      });
      sceneView.overlayHost.appendChild(el);
    } else if (ws === 'visual') {
      const el = renderVisualLogicWorkspace({
        projectId: project.id,
        entries,
        activePath: activeLogicPath,
        onSaved: async () => reloadEntries(),
        onLog: (lvl, msg) => log('output', lvl, msg),
      });
      sceneView.overlayHost.appendChild(el);
    } else if (ws === 'tilemap') {
      const el = renderTileMapWorkspace({
        scene,
        entries,
        onCreateTileMapNode: () => {
          recordHistory();
          const tmNode = createNode('TileMap', 'TileMap', scene.nodes[0]?.id ?? null);
          scene.nodes.push(tmNode);
          selectedNodeId = tmNode.id;
          refreshSceneOnly();
          inspector.update(tmNode, entries, scene.nodes);
          setDirty(true);
          return tmNode;
        },
        onChanged: () => {
          refreshSceneOnly();
          setDirty(true);
        },
        onLog: (lvl, msg) => log('output', lvl, msg),
      });
      sceneView.overlayHost.appendChild(el);
    } else if (ws === 'animation') {
      const anim = renderAnimationWorkspace({
        projectId: project.id,
        entries,
        scene,
        activePath: activeAnimPath,
        onPreviewUpdate: () => refreshSceneOnly(),
        onSaved: async () => reloadEntries(),
        onLog: (lvl, msg) => log('output', lvl, msg),
      });
      sceneView.overlayHost.appendChild(anim.element);
      activeWorkspaceCleanup = anim.dispose;
    }
  };

  const switchWorkspace = (ws: WorkspaceMode) => {
    if (ws !== 'scene' && playState !== 'stopped') {
      stopRuntime();
    }
    activeWorkspace = ws;
    topbar.setActiveWorkspace(ws);
    if (ws === 'scene') {
      if (activeWorkspaceCleanup) {
        activeWorkspaceCleanup();
        activeWorkspaceCleanup = null;
      }
      sceneView.setWorkspace('scene');
      sceneView.setViewportTab('scene');
      void sceneView.refreshScene(scene, selectedNodeId, entries);
    } else {
      mountWorkspaceOverlay(ws);
      sceneView.setWorkspace(ws);
    }
    mobilePane = 'viewport';
    main.setAttribute('data-mobile-pane', mobilePane);
    updateMobileBtns();
  };

  const stopRuntime = () => {
    runtimeGeneration++;
    if (runtime) {
      runtime.destroy();
      runtime = null;
    }
    playState = 'stopped';
    topbar.setPlayState('stopped');
    sceneView.fpsLabel.textContent = '— FPS';
    log('console', 'info', 'Игра остановлена.');
  };

  const startRuntime = async (playScene: SceneData = scene) => {
    stopRuntime();
    const generation = runtimeGeneration;
    await reloadEntries();
    if (generation !== runtimeGeneration) return;
    sceneView.setViewportTab('game');
    playState = 'playing';
    topbar.setPlayState('playing');
    runtime = new GameRuntime({
      host: sceneView.gameHost,
      scene: playScene,
      entries,
      viewportWidth: project.viewportWidth,
      viewportHeight: project.viewportHeight,
      onLog: (lvl, msg) => log('console', lvl, msg),
      onRequestScene: path => {
        if (!entries.some(e => e.kind === 'scene' && e.path === path)) {
          log('console', 'error', `Сцена не найдена: ${path}`);
          return;
        }
        const entry = entries.find(e => e.kind === 'scene' && e.path === path);
        if (!entry?.content) return;
        const next = parseSceneJson(entry.content, path);
        queueMicrotask(() => { if (generation === runtimeGeneration) void startRuntime(next); });
      },
    });
    runtime.setFpsTarget(sceneView.fpsLabel);
    await runtime.start();
  };

  const handlePlayStateChange = (next: PlayState) => {
    if (next === 'playing') {
      if (playState === 'paused' && runtime) {
        runtime.setPaused(false);
        playState = 'playing';
        topbar.setPlayState('playing');
        log('console', 'info', 'Игра возобновлена.');
      } else {
        void startRuntime();
      }
    } else if (next === 'paused') {
      if (runtime) {
        runtime.setPaused(true);
        playState = 'paused';
        topbar.setPlayState('paused');
        log('console', 'info', 'Игра на паузе.');
      }
    } else {
      stopRuntime();
      sceneView.setViewportTab('scene');
    }
  };

  const topbar = renderTopbar({
    projectName: project.name,
    sceneName: scene.name,
    dirty,
    activeWorkspace,
    activeTool,
    playState,
    onBackToProjects() {
      void saveScene(true).finally(() => {
        dispose();
        callbacks.onBackToProjects();
      });
    },
    onSaveScene: () => void saveScene(false),
    onNewScene: createNewSceneDialog,
    onExportHtml() {
      exportProjectToHtml(project, scene, entries);
      showToast(`Готово! Файл «${project.name}.html» сохранён в Загрузки.`);
      log('output', 'info', `Проект экспортирован в HTML5 (${project.name}.html).`);
    },
    onExportAndroid() {
      exportAndroidProjectGuide(project, scene, entries);
      showToast('Готово! Пакет Android WebView сохранён в Загрузки.');
      log('output', 'info', `Экспортирован Android WebView-пакет (APK/AAB, targetSdk 36).`);
    },
    onBackupProject() {
      void saveScene(true).then(() => {
        downloadProjectBackup(project, entries);
        showToast(`Готово! Резервная копия «${project.name}.ketbak.json» сохранена.`);
        log('output', 'info', `Создана резервная копия проекта: ${project.name}.ketbak.json`);
      });
    },
    onOpenSettings: () => showSettingsModal(),
    onAddNode: openAddNodeModal,
    onUndo: performUndo,
    onRedo: performRedo,
    onDuplicateNode: () => duplicateSelected(),
    onDeleteNode: () => deleteSelected(),
    onWorkspaceChange: switchWorkspace,
    onToolChange(tool) {
      activeTool = tool;
    },
    onPlayStateChange: handlePlayStateChange,
  });

  // Горячие клавиши редактора
  const onKeyDown = (e: KeyboardEvent) => {
    const tag = (e.target as HTMLElement | null)?.tagName;
    const isEditingText = tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT';

    if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 's') {
      if (activeWorkspace === 'scene') {
        e.preventDefault();
        void saveScene(false);
      }
      return;
    }
    if (e.key === 'F5') {
      e.preventDefault();
      handlePlayStateChange(playState === 'stopped' ? 'playing' : 'stopped');
      return;
    }
    if (isEditingText || activeWorkspace !== 'scene') return;

    if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'z' && !e.shiftKey) {
      e.preventDefault();
      performUndo();
    } else if ((e.ctrlKey || e.metaKey) && (e.key.toLowerCase() === 'y' || (e.shiftKey && e.key.toLowerCase() === 'z'))) {
      e.preventDefault();
      performRedo();
    } else if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'c') {
      const src = scene.nodes.find((n) => n.id === selectedNodeId);
      if (src && src.parentId !== null) {
        clipboardTree = { rootId: src.id, nodes: JSON.parse(JSON.stringify(scene.nodes)) as SceneData['nodes'] };
        log('debug', 'info', `Скопирован узел: ${src.name}`);
      }
    } else if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'v') {
      if (clipboardTree) {
        e.preventDefault();
        const root = clipboardTree.nodes.find(n => n.id === clipboardTree!.rootId);
        if (!root) return;
        recordHistory();
        const parent = scene.nodes.some(n => n.id === root.parentId) ? root.parentId : scene.nodes[0]?.id ?? null;
        const copies = cloneSubtree(root.id, clipboardTree.nodes, parent,
          () => `node_${Math.random().toString(36).slice(2, 10)}`, 24, scene.nodes.map(n => n.name));
        const pasted = copies[0];
        scene.nodes.push(...copies);
        selectedNodeId = pasted.id;
        refreshSceneOnly();
        inspector.update(pasted, entries, scene.nodes);
        setDirty(true);
        log('console', 'info', `Вставлен узел: ${pasted.name}`);
      }
    } else if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'd') {
      e.preventDefault();
      duplicateSelected();
    } else if (e.key === 'Delete') {
      deleteSelected();
    }
  };
  window.addEventListener('keydown', onKeyDown);

  const unsubscribeSettings = onSettingsChange((next) => {
    settings = next;
    sceneView.setSettings(next);
    sceneView.refreshTheme();
  });

  const main = document.createElement('main');
  main.className = 'editor-main';
  main.setAttribute('data-mobile-pane', mobilePane);

  const leftColumn = document.createElement('div');
  leftColumn.className = 'panel-left-column';
  leftColumn.append(hierarchy.element, fileSystem.element);
  main.append(leftColumn, sceneView.element, inspector.element, bottomPanel.element);

  const mobileSwitcher = document.createElement('nav');
  mobileSwitcher.className = 'mobile-panel-switcher';
  const mobileLang = loadSettings().language;
  const mobileDefs: Array<{ id: MobilePane; label: string }> = [
    { id: 'viewport', label: t(mobileLang, 'mobScene') },
    { id: 'hierarchy', label: t(mobileLang, 'mobNodes') },
    { id: 'filesystem', label: t(mobileLang, 'mobFiles') },
    { id: 'inspector', label: t(mobileLang, 'mobProps') },
    { id: 'console', label: t(mobileLang, 'mobConsole') },
  ];
  const mobileBtns = new Map<MobilePane, HTMLButtonElement>();
  const updateMobileBtns = () => {
    mobileBtns.forEach((btn, id) => btn.classList.toggle('active', id === mobilePane));
  };
  for (const def of mobileDefs) {
    const btn = document.createElement('button');
    btn.className = def.id === mobilePane ? 'mobile-panel-btn active' : 'mobile-panel-btn';
    btn.type = 'button';
    btn.textContent = def.label;
    btn.addEventListener('click', () => {
      mobilePane = def.id;
      main.setAttribute('data-mobile-pane', mobilePane);
      updateMobileBtns();
    });
    mobileBtns.set(def.id, btn);
    mobileSwitcher.appendChild(btn);
  }

  const statusbar = document.createElement('footer');
  statusbar.className = 'statusbar';
  const modeLabel = project.mode === 'visual' ? t(mobileLang, 'modeVisual') : t(mobileLang, 'modeCode');
  statusbar.innerHTML = `<div class="statusbar-group"><span>KET Engine v2.1.0.5</span><span>${modeLabel}</span></div><div class="statusbar-group"><span>HTML5 · PixiJS (WebGL) · MIT</span></div>`;

  shell.append(topbar.element, main, mobileSwitcher, statusbar);
  container.innerHTML = '';
  container.appendChild(shell);

  // Асинхронная инициализация VFS и активной сцены
  void (async () => {
    await ensureProjectWorkspace(project, project.template ?? 'empty');
    await reloadEntries();
    await loadSceneFromVfs(project.activeScenePath || project.mainScenePath);
    sceneLoaded = true;
    log('console', 'info', `Проект «${project.name}» загружен.`);
    log('output', 'info', `Файлов в проекте: ${entries.length}.`);
    log('debug', 'info', 'Нажмите F5 или ▶ для живого запуска сцены.');
  })();

  const stopAiBridge = connectAiBridge(async (tool, args) => {
    switch (tool) {
      case 'project_inspect':
        return {
          project: { id: project.id, name: project.name, mode: project.mode, activeScenePath: scene.path },
          scene: { name: scene.name, path: scene.path, nodes: scene.nodes },
          files: entries.map((e) => ({ path: e.path, kind: e.kind, sizeBytes: e.sizeBytes })),
        };
      case 'scene_create': {
        const rawPath = String(args.path ?? 'res://scenes/new_scene.ketscene');
        const path = rawPath.endsWith('.ketscene') ? rawPath : `${rawPath}.ketscene`;
        const name = String(args.name ?? path.split('/').pop()?.replace(/\.ketscene$/i, '') ?? 'NewScene');
        const created = createEmptyScene(name, path);
        await putEntry(project.id, path, 'scene', JSON.stringify(created, null, 2));
        await reloadEntries();
        await loadSceneFromVfs(path);
        switchWorkspace('scene');
        return { ok: true, path, name };
      }
      case 'scene_open': {
        const path = String(args.path ?? project.mainScenePath);
        await loadSceneFromVfs(path);
        switchWorkspace('scene');
        return { ok: true, path };
      }
      case 'scene_save':
        await saveScene(false);
        return { ok: true, path: scene.path };
      case 'node_create': {
        recordHistory();
        const type = String(args.type ?? 'Node2D') as import('../../core/types').NodeType;
        const name = String(args.name ?? `${type}_${scene.nodes.length + 1}`);
        const parentId = typeof args.parentId === 'string' ? args.parentId : (scene.nodes[0]?.id ?? null);
        const node = createNode(type, name, parentId, {
          position: { x: Number(args.x ?? 0) || 0, y: Number(args.y ?? 0) || 0 },
          props: {
            ...(typeof args.width === 'number' ? { width: args.width } : {}),
            ...(typeof args.height === 'number' ? { height: args.height } : {}),
            ...(typeof args.color === 'string' ? { color: args.color } : {}),
            ...(typeof args.text === 'string' ? { text: args.text } : {}),
            ...(typeof args.scriptPath === 'string' ? { scriptPath: args.scriptPath } : {}),
            ...(typeof args.logicPath === 'string' ? { logicPath: args.logicPath } : {}),
          },
        });
        scene.nodes.push(node);
        selectedNodeId = node.id;
        refreshSceneOnly();
        inspector.update(node, entries, scene.nodes);
        setDirty(true);
        return { ok: true, node };
      }
      case 'node_update': {
        const target = scene.nodes.find((n) => n.id === String(args.id ?? ''));
        if (!target) throw new Error('Node not found');
        recordHistory();
        if (typeof args.name === 'string') target.name = args.name;
        if (typeof args.visible === 'boolean') target.visible = args.visible;
        if (typeof args.rotation === 'number') target.rotation = args.rotation;
        if (args.position && typeof args.position === 'object') {
          const p = args.position as { x?: number; y?: number };
          if (typeof p.x === 'number') target.position.x = p.x;
          if (typeof p.y === 'number') target.position.y = p.y;
        }
        if (args.scale && typeof args.scale === 'object') {
          const s = args.scale as { x?: number; y?: number };
          if (typeof s.x === 'number') target.scale.x = s.x;
          if (typeof s.y === 'number') target.scale.y = s.y;
        }
        if (args.props && typeof args.props === 'object') {
          target.props = { ...target.props, ...(args.props as Record<string, unknown>) };
        }
        refreshSceneOnly();
        inspector.update(target, entries, scene.nodes);
        setDirty(true);
        return { ok: true, node: target };
      }
      case 'node_delete': {
        const id = String(args.id ?? '');
        deleteSelected(id);
        return { ok: true, id };
      }
      case 'script_write': {
        const path = String(args.path ?? '');
        const content = String(args.content ?? '');
        await putEntry(project.id, path, 'script', content);
        await reloadEntries();
        return { ok: true, path };
      }
      case 'logic_write': {
        const path = String(args.path ?? '');
        const content = String(args.content ?? '');
        JSON.parse(content);
        await putEntry(project.id, path, 'logic', content);
        await reloadEntries();
        return { ok: true, path };
      }
      case 'animation_write': {
        const path = String(args.path ?? '');
        const content = String(args.content ?? '');
        JSON.parse(content);
        await putEntry(project.id, path, 'animation', content);
        await reloadEntries();
        return { ok: true, path };
      }
      case 'editor_undo':
        performUndo();
        return { ok: true };
      case 'editor_redo':
        performRedo();
        return { ok: true };
      case 'game_run':
        await startRuntime();
        return { ok: true };
      case 'game_stop':
        stopRuntime();
        sceneView.setViewportTab('scene');
        return { ok: true };
      default:
        throw new Error(`Unknown MCP tool: ${tool}`);
    }
  });

  const dispose = () => {
    stopAiBridge();
    if (autosaveTimer !== null) window.clearTimeout(autosaveTimer);
    if (activeWorkspaceCleanup) activeWorkspaceCleanup();
    stopRuntime();
    unsubscribeSettings();
    window.removeEventListener('keydown', onKeyDown);
    sceneView.destroy();
  };

  return dispose;
}
