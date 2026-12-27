import { localToWorld, safeParent, worldToLocal } from '../../core/scene-graph';
import { Application, Container, Graphics, Texture } from 'pixi.js';
import { buildPixiNodeVisual, preloadTextures } from '../../core/runtime';
import type { EngineSettings, SceneData, SceneNode, VfsEntry, ViewportTab, WorkspaceMode } from '../../core/types';

export interface SceneTabItem {
  path: string;
  name: string;
  dirty: boolean;
}

export interface SceneViewOptions {
  settings: EngineSettings;
  onSelectNode: (nodeId: string | null) => void;
  onMoveNode: (nodeId: string, x: number, y: number) => void;
  onDropAsset?: (asset: { path: string; name: string; kind: string }, x: number, y: number) => void;
  onViewportTabChange?: (tab: ViewportTab) => void;
  onSelectSceneTab?: (path: string) => void;
  onCloseSceneTab?: (path: string) => void;
  onNewSceneTab?: () => void;
}

function getCssColor(varName: string, fallback: number): number {
  const raw = getComputedStyle(document.documentElement).getPropertyValue(varName).trim();
  if (raw.startsWith('#') && raw.length === 7) {
    return parseInt(raw.slice(1), 16);
  }
  return fallback;
}

export function renderSceneView(options: SceneViewOptions): {
  element: HTMLElement;
  overlayHost: HTMLElement;
  gameHost: HTMLElement;
  fpsLabel: HTMLElement;
  setWorkspace: (ws: WorkspaceMode) => void;
  setViewportTab: (tab: ViewportTab) => void;
  setSettings: (settings: EngineSettings) => void;
  setSceneTabs: (tabs: SceneTabItem[], activePath: string) => void;
  setSelection: (nodeId: string | null) => void;
  refreshScene: (scene: SceneData, selectedNodeId: string | null, entries: VfsEntry[]) => Promise<void>;
  refreshTheme: () => void;
  destroy: () => void;
} {
  let activeTab: ViewportTab = 'scene';
  let activeWorkspace: WorkspaceMode = 'scene';
  let settings = options.settings;
  let currentScene: SceneData | null = null;
  let currentSelectedId: string | null = null;
  let textures = new Map<string, Texture>();
  let destroyed = false;

  // Камера редактора (pan & zoom)
  let panX = 0;
  let panY = 0;
  let zoom = 1;

  const panel = document.createElement('section');
  panel.className = 'panel panel-center';

  // Вкладки открытых сцен (как в Godot)
  const sceneTabsBar = document.createElement('div');
  sceneTabsBar.className = 'scene-tabs-bar';

  const tabBarWrap = document.createElement('div');
  tabBarWrap.className = 'viewport-tabs';

  const tabBar = document.createElement('div');
  tabBar.className = 'tab-bar';

  const sceneTabBtn = document.createElement('button');
  sceneTabBtn.className = 'tab-btn active';
  sceneTabBtn.type = 'button';
  sceneTabBtn.textContent = 'Сцена';

  const gameTabBtn = document.createElement('button');
  gameTabBtn.className = 'tab-btn';
  gameTabBtn.type = 'button';
  gameTabBtn.textContent = 'Игра';

  tabBar.append(sceneTabBtn, gameTabBtn);

  const info = document.createElement('div');
  info.className = 'viewport-info';
  const zoomLabel = document.createElement('span');
  zoomLabel.textContent = '100%';
  const resetViewBtn = document.createElement('button');
  resetViewBtn.type = 'button';
  resetViewBtn.className = 'btn-icon';
  resetViewBtn.style.cssText = 'width:20px;height:20px;font-size:12px;';
  resetViewBtn.title = 'Сбросить вид (центр и 100%)';
  resetViewBtn.textContent = '⌂';
  resetViewBtn.addEventListener('click', () => {
    panX = 0;
    panY = 0;
    zoom = 1;
    drawGridAndSelection();
  });
  const fpsLabel = document.createElement('span');
  fpsLabel.textContent = 'PixiJS';
  info.append(resetViewBtn, zoomLabel, fpsLabel);

  tabBarWrap.append(tabBar, info);

  const stage = document.createElement('div');
  stage.className = 'viewport-stage';

  const canvasHost = document.createElement('div');
  canvasHost.className = 'viewport-canvas-host';
  stage.appendChild(canvasHost);

  const overlayHost = document.createElement('div');
  overlayHost.className = 'workspace-overlay ws-animate-in';
  overlayHost.style.display = 'none';
  stage.appendChild(overlayHost);

  const gameWrap = document.createElement('div');
  gameWrap.className = 'workspace-overlay ws-animate-in';
  gameWrap.style.display = 'none';
  const gameHud = document.createElement('div');
  gameHud.className = 'game-hud-bar';
  gameHud.innerHTML = `<span>Живой запуск · HTML5 / PixiJS</span>`;
  const gameFps = document.createElement('span');
  gameFps.textContent = '— FPS';
  gameHud.appendChild(gameFps);
  const gameHost = document.createElement('div');
  gameHost.className = 'game-canvas-host';
  gameWrap.append(gameHud, gameHost);
  stage.appendChild(gameWrap);

  let app: Application | null = null;
  let renderQueued = false;
  const gridGraphics = new Graphics();
  const nodesLayer = new Container();
  nodesLayer.sortableChildren = true;
  const selectionGraphics = new Graphics();

  const requestRender = () => {
    if (!app || destroyed || renderQueued || activeTab !== 'scene' || activeWorkspace !== 'scene') return;
    renderQueued = true;
    requestAnimationFrame(() => {
      renderQueued = false;
      if (app && !destroyed && activeTab === 'scene' && activeWorkspace === 'scene') {
        app.renderer.render(app.stage);
      }
    });
  };

  const drawSelectionOnly = () => {
    selectionGraphics.clear();
    if (currentScene && currentSelectedId) {
      const node = currentScene.nodes.find((n) => n.id === currentSelectedId);
      if (node) {
        const w = (node.props.width ?? 48) * node.scale.x;
        const h = (node.props.height ?? 48) * node.scale.y;
        const map = new Map(currentScene.nodes.map(n => [n.id, n]));
        const center = localToWorld({ x: 0, y: 0 }, node, map);
        const x = center.x;
        const y = center.y;
        const isTopLeft = node.type === 'Label';
        const rx = isTopLeft ? x - 4 : x - w / 2 - 4;
        const ry = isTopLeft ? y - 4 : y - h / 2 - 4;
        const rw = isTopLeft ? Math.max(80, (node.props.text?.length ?? 4) * (node.props.fontSize ?? 18) * 0.58) : w + 8;
        const rh = isTopLeft ? (node.props.fontSize ?? 20) + 8 : h + 8;
        selectionGraphics.rect(rx, ry, rw, rh).stroke({ width: 1.5 / zoom, color: 0xf97316 });
        selectionGraphics.circle(x, y, 4 / zoom).fill(0xf97316);

        // Угловые ручки изменения размера (gizmo)
        if (!isTopLeft && node.parentId !== null) {
          const hs = 6 / zoom;
          const corners = [
            [rx, ry],
            [rx + rw, ry],
            [rx, ry + rh],
            [rx + rw, ry + rh],
          ];
          for (const [cx, cy] of corners) {
            selectionGraphics.rect(cx - hs / 2, cy - hs / 2, hs, hs).fill(0xffffff);
            selectionGraphics.rect(cx - hs / 2, cy - hs / 2, hs, hs).stroke({ width: 1 / zoom, color: 0xf97316 });
          }
        }
      }
    }
    requestRender();
  };

  const drawGridAndSelection = () => {
    if (!app) return;
    const width = canvasHost.clientWidth || 800;
    const height = canvasHost.clientHeight || 500;
    const bg = getCssColor('--bg-viewport', 0x161616);
    const minor = getCssColor('--grid-minor', 0x222222);
    const major = getCssColor('--grid-major', 0x2d2d2d);
    const axisX = getCssColor('--axis-x', 0xb91c1c);
    const axisY = getCssColor('--axis-y', 0x15803d);

    app.renderer.background.color = bg;

    const originX = Math.floor(width / 2) + panX;
    const originY = Math.floor(height / 2) + panY;

    nodesLayer.position.set(originX, originY);
    nodesLayer.scale.set(zoom);
    selectionGraphics.position.set(originX, originY);
    selectionGraphics.scale.set(zoom);
    zoomLabel.textContent = `${Math.round(zoom * 100)}%`;

    gridGraphics.clear();
    if (settings.showGrid) {
      const step = settings.gridSize * zoom;
      if (step >= 8) {
        const startX = ((originX % step) + step) % step;
        const startY = ((originY % step) + step) % step;
        for (let x = startX; x < width; x += step) {
          gridGraphics.moveTo(x, 0).lineTo(x, height).stroke({ width: 1, color: minor });
        }
        for (let y = startY; y < height; y += step) {
          gridGraphics.moveTo(0, y).lineTo(width, y).stroke({ width: 1, color: minor });
        }

        const bigStep = step * 4;
        const bStartX = ((originX % bigStep) + bigStep) % bigStep;
        const bStartY = ((originY % bigStep) + bigStep) % bigStep;
        for (let x = bStartX; x < width; x += bigStep) {
          gridGraphics.moveTo(x, 0).lineTo(x, height).stroke({ width: 1, color: major });
        }
        for (let y = bStartY; y < height; y += bigStep) {
          gridGraphics.moveTo(0, y).lineTo(width, y).stroke({ width: 1, color: major });
        }
      }
      gridGraphics.moveTo(0, originY).lineTo(width, originY).stroke({ width: 1.5, color: axisX, alpha: 0.7 });
      gridGraphics.moveTo(originX, 0).lineTo(originX, height).stroke({ width: 1.5, color: axisY, alpha: 0.7 });
    }

    // Рамка экрана игры (базовый ориентир)
    const fw = 640 * zoom;
    const fh = 360 * zoom;
    gridGraphics.rect(originX - fw / 2, originY - fh / 2, fw, fh).stroke({
      width: 1.5,
      color: 0xf97316,
      alpha: 0.7,
    });

    // Подсветка выбранного узла
    drawSelectionOnly();
  };

  const rebuildNodes = () => {
    nodesLayer.removeChildren().forEach((c) => c.destroy({ children: true, texture: false, textureSource: false }));
    if (!currentScene) return;
    const map = new Map(currentScene.nodes.map(n => [n.id, n]));
    const visuals = new Map(currentScene.nodes.map(n => [n.id, buildPixiNodeVisual(n, textures, true)]));
    for (const node of currentScene.nodes) {
      const parent = safeParent(node, map);
      (parent ? visuals.get(parent.id)! : nodesLayer).addChild(visuals.get(node.id)!);
    }
    drawGridAndSelection();
  };

  const screenToWorld = (clientX: number, clientY: number) => {
    const rect = canvasHost.getBoundingClientRect();
    const sx = clientX - rect.left;
    const sy = clientY - rect.top;
    const originX = Math.floor(rect.width / 2) + panX;
    const originY = Math.floor(rect.height / 2) + panY;
    return {
      x: (sx - originX) / zoom,
      y: (sy - originY) / zoom,
    };
  };

  const hitTestNode = (wx: number, wy: number): SceneNode | null => {
    if (!currentScene) return null;
    const candidates = [...currentScene.nodes]
      .filter((n) => n.visible && n.parentId !== null)
      .sort((a, b) => (b.props.zIndex ?? 0) - (a.props.zIndex ?? 0));
    const map = new Map(currentScene.nodes.map(n => [n.id, n]));
    for (const node of candidates) {
      const p = worldToLocal({ x: wx, y: wy }, node, map);
      const w = node.props.width ?? 48;
      const h = node.props.height ?? 48;
      if (node.type === 'Label') {
        if (p.x >= 0 && p.x <= Math.max(80, (node.props.text?.length ?? 4) * 12) &&
          p.y >= 0 && p.y <= (node.props.fontSize ?? 20) + 10) return node;
      } else if (Math.abs(p.x) <= w / 2 + 6 && Math.abs(p.y) <= h / 2 + 6) return node;
    }
    return null;
  };

  // Интерактивное перетаскивание узлов, изменение размера (gizmo) и панорамирование
  let draggingNode: { id: string; offsetX: number; offsetY: number } | null = null;
  let resizingNode: { id: string; startX: number; startY: number; origW: number; origH: number } | null = null;
  let panning: { startX: number; startY: number; origPanX: number; origPanY: number } | null = null;

  const hitTestCorner = (wx: number, wy: number): SceneNode | null => {
    if (!currentScene || !currentSelectedId) return null;
    const node = currentScene.nodes.find((n) => n.id === currentSelectedId);
    if (!node || node.type === 'Label' || node.parentId === null) return null;
    const w = (node.props.width ?? 48) * node.scale.x;
    const h = (node.props.height ?? 48) * node.scale.y;
    const rx = node.position.x - w / 2 - 4;
    const ry = node.position.y - h / 2 - 4;
    const rw = w + 8;
    const rh = h + 8;
    const r = 10 / zoom;
    const corners = [
      [rx, ry],
      [rx + rw, ry],
      [rx, ry + rh],
      [rx + rw, ry + rh],
    ];
    for (const [cx, cy] of corners) {
      if (Math.abs(wx - cx) <= r && Math.abs(wy - cy) <= r) return node;
    }
    return null;
  };

  canvasHost.addEventListener('pointerdown', (e) => {
    if (activeTab !== 'scene' || activeWorkspace !== 'scene') return;
    if (e.button === 1 || e.button === 2 || e.altKey) {
      panning = { startX: e.clientX, startY: e.clientY, origPanX: panX, origPanY: panY };
      canvasHost.setPointerCapture(e.pointerId);
      return;
    }
    const worldPt = screenToWorld(e.clientX, e.clientY);
    const cornerHit = hitTestCorner(worldPt.x, worldPt.y);
    if (cornerHit) {
      resizingNode = {
        id: cornerHit.id,
        startX: worldPt.x,
        startY: worldPt.y,
        origW: cornerHit.props.width ?? 48,
        origH: cornerHit.props.height ?? 48,
      };
      canvasHost.setPointerCapture(e.pointerId);
      return;
    }
    const hit = hitTestNode(worldPt.x, worldPt.y);
    if (hit) {
      currentSelectedId = hit.id;
      options.onSelectNode(hit.id);
      const map = new Map(currentScene!.nodes.map(n => [n.id, n]));
      const center = localToWorld({ x: 0, y: 0 }, hit, map);
      draggingNode = { id: hit.id, offsetX: center.x - worldPt.x, offsetY: center.y - worldPt.y };
      canvasHost.setPointerCapture(e.pointerId);
      drawGridAndSelection();
    } else {
      currentSelectedId = null;
      options.onSelectNode(null);
      drawGridAndSelection();
    }
  });

  canvasHost.addEventListener('pointermove', (e) => {
    if (panning) {
      panX = panning.origPanX + (e.clientX - panning.startX);
      panY = panning.origPanY + (e.clientY - panning.startY);
      drawGridAndSelection();
      return;
    }
    if (resizingNode && currentScene) {
      const worldPt = screenToWorld(e.clientX, e.clientY);
      const target = currentScene.nodes.find((n) => n.id === resizingNode!.id);
      if (target) {
        let nw = Math.max(8, Math.round(resizingNode.origW + (worldPt.x - resizingNode.startX) * 2));
        let nh = Math.max(8, Math.round(resizingNode.origH + (worldPt.y - resizingNode.startY) * 2));
        if (settings.snapToGrid) {
          const gs = settings.gridSize;
          nw = Math.max(gs, Math.round(nw / gs) * gs);
          nh = Math.max(gs, Math.round(nh / gs) * gs);
        }
        target.props.width = nw;
        target.props.height = nh;
        rebuildNodes();
      }
      return;
    }
    if (draggingNode && currentScene) {
      const worldPt = screenToWorld(e.clientX, e.clientY);
      let nx = worldPt.x + draggingNode.offsetX;
      let ny = worldPt.y + draggingNode.offsetY;
      if (settings.snapToGrid) {
        const gs = settings.gridSize;
        nx = Math.round(nx / gs) * gs;
        ny = Math.round(ny / gs) * gs;
      } else {
        nx = Math.round(nx);
        ny = Math.round(ny);
      }
      const target = currentScene.nodes.find((n) => n.id === draggingNode!.id);
      if (target) {
        const map = new Map(currentScene.nodes.map(n => [n.id, n]));
        const local = worldToLocal({ x: nx, y: ny }, safeParent(target, map), map);
        target.position = local;
        rebuildNodes();
      }
    }
  });

  canvasHost.addEventListener('pointerup', (e) => {
    if (resizingNode && currentScene) {
      const target = currentScene.nodes.find((n) => n.id === resizingNode!.id);
      if (target) {
        options.onMoveNode(target.id, target.position.x, target.position.y);
      }
      resizingNode = null;
    }
    if (draggingNode && currentScene) {
      const target = currentScene.nodes.find((n) => n.id === draggingNode!.id);
      if (target) {
        options.onMoveNode(target.id, target.position.x, target.position.y);
      }
    }
    draggingNode = null;
    panning = null;
    try {
      canvasHost.releasePointerCapture(e.pointerId);
    } catch {
      // ignore
    }
  });

  canvasHost.addEventListener('contextmenu', (e) => e.preventDefault());

  // Приём изображений из панели «Файлы» -> создаём Sprite2D на сцене
  canvasHost.addEventListener('dragover', (e) => {
    if (e.dataTransfer?.types.includes('application/x-ket-asset')) {
      e.preventDefault();
    }
  });
  canvasHost.addEventListener('drop', (e) => {
    const raw = e.dataTransfer?.getData('application/x-ket-asset');
    if (!raw || !options.onDropAsset) return;
    e.preventDefault();
    try {
      const asset = JSON.parse(raw) as { path: string; name: string; kind: string };
      const pt = screenToWorld(e.clientX, e.clientY);
      const x = settings.snapToGrid ? Math.round(pt.x / settings.gridSize) * settings.gridSize : Math.round(pt.x);
      const y = settings.snapToGrid ? Math.round(pt.y / settings.gridSize) * settings.gridSize : Math.round(pt.y);
      options.onDropAsset(asset, x, y);
    } catch {
      // ignore invalid drop
    }
  });

  canvasHost.addEventListener(
    'wheel',
    (e) => {
      e.preventDefault();
      const factor = e.deltaY < 0 ? 1.1 : 0.9;
      zoom = Math.max(0.25, Math.min(4, zoom * factor));
      drawGridAndSelection();
    },
    { passive: false },
  );

  const resizeObserver = new ResizeObserver(() => {
    if (app && !destroyed && canvasHost.clientWidth > 0 && canvasHost.clientHeight > 0) {
      app.renderer.resize(canvasHost.clientWidth, canvasHost.clientHeight);
      drawGridAndSelection();
    }
  });

  const initPixi = async () => {
    try {
      const instance = new Application();
      await instance.init({
        background: getCssColor('--bg-viewport', 0x161616),
        width: canvasHost.clientWidth || 800,
        height: canvasHost.clientHeight || 500,
        antialias: false,
        powerPreference: 'high-performance',
        resolution: 1,
        autoDensity: false,
      });
      if (destroyed) {
        instance.destroy(true);
        return;
      }
      app = instance;
      instance.ticker.autoStart = false;
      instance.ticker.stop();
      canvasHost.appendChild(instance.canvas);
      instance.stage.addChild(gridGraphics, nodesLayer, selectionGraphics);
      rebuildNodes();
      resizeObserver.observe(canvasHost);
    } catch {
      fpsLabel.textContent = 'WebGL недоступен';
    }
  };

  void initPixi();

  const syncVisibility = () => {
    sceneTabBtn.classList.toggle('active', activeTab === 'scene');
    gameTabBtn.classList.toggle('active', activeTab === 'game');

    if (activeWorkspace !== 'scene') {
      overlayHost.style.display = 'flex';
      gameWrap.style.display = 'none';
      return;
    }

    overlayHost.style.display = 'none';
    const showGame = activeTab === 'game';
    gameWrap.style.display = showGame ? 'flex' : 'none';
    if (!showGame) {
      drawGridAndSelection();
    }
  };

  sceneTabBtn.addEventListener('click', () => {
    activeTab = 'scene';
    activeWorkspace = 'scene';
    syncVisibility();
    options.onViewportTabChange?.('scene');
  });

  gameTabBtn.addEventListener('click', () => {
    activeTab = 'game';
    activeWorkspace = 'scene';
    syncVisibility();
    options.onViewportTabChange?.('game');
  });

  const setSceneTabs = (tabs: SceneTabItem[], activePath: string) => {
    sceneTabsBar.innerHTML = '';
    for (const tab of tabs) {
      const btn = document.createElement('div');
      btn.className = tab.path === activePath ? 'scene-tab active' : 'scene-tab';
      btn.title = tab.path;

      const label = document.createElement('span');
      label.className = 'scene-tab-label';
      label.textContent = tab.dirty ? `${tab.name} *` : tab.name;

      btn.appendChild(label);

      if (tabs.length > 1) {
        const closeBtn = document.createElement('button');
        closeBtn.type = 'button';
        closeBtn.className = 'scene-tab-close';
        closeBtn.title = 'Закрыть вкладку';
        closeBtn.textContent = '×';
        closeBtn.addEventListener('click', (e) => {
          e.stopPropagation();
          options.onCloseSceneTab?.(tab.path);
        });
        btn.appendChild(closeBtn);
      }

      btn.addEventListener('click', () => {
        if (tab.path !== activePath) {
          options.onSelectSceneTab?.(tab.path);
        }
      });

      sceneTabsBar.appendChild(btn);
    }

    const addBtn = document.createElement('button');
    addBtn.type = 'button';
    addBtn.className = 'scene-tab-add';
    addBtn.title = 'Создать новую сцену';
    addBtn.textContent = '+';
    addBtn.addEventListener('click', () => options.onNewSceneTab?.());
    sceneTabsBar.appendChild(addBtn);
  };

  panel.append(sceneTabsBar, tabBarWrap, stage);

  return {
    element: panel,
    overlayHost,
    gameHost,
    fpsLabel: gameFps,
    setWorkspace(ws: WorkspaceMode) {
      activeWorkspace = ws;
      syncVisibility();
    },
    setViewportTab(tab: ViewportTab) {
      activeTab = tab;
      if (tab === 'game') activeWorkspace = 'scene';
      syncVisibility();
    },
    setSettings(next: EngineSettings) {
      settings = next;
      drawGridAndSelection();
    },
    setSceneTabs,
    setSelection(nodeId: string | null) {
      currentSelectedId = nodeId;
      drawSelectionOnly();
    },
    async refreshScene(scene: SceneData, selectedNodeId: string | null, entries: VfsEntry[]) {
      currentScene = scene;
      currentSelectedId = selectedNodeId;
      textures = await preloadTextures(entries);
      rebuildNodes();
    },
    refreshTheme() {
      drawGridAndSelection();
    },
    destroy() {
      destroyed = true;
      resizeObserver.disconnect();
      if (app) {
        app.destroy(true);
        app = null;
      }
    },
  };
}
