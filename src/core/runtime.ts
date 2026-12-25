import { Application, Container, Graphics, Sprite, Text, Texture } from 'pixi.js';
import { applyAnimatedValue, resolveActiveClip, sampleTrackValue } from './systems/animation';
import { AudioSystem } from './systems/audio';
import { findActiveCamera, stepCamera2D, type CameraState } from './systems/camera2d';
import { createPhysicsWorld, stepPhysicsWorld, type PhysicsWorldState } from './systems/physics2d';
import { parseTileKey } from './systems/tilemap';
import type {
  AnimationClip,
  LogicGraph,
  NodeType,
  SceneData,
  SceneNode,
  VfsEntry,
} from './types';

export { applyAnimatedValue, sampleTrackValue };

export interface RuntimeOptions {
  host: HTMLElement;
  scene: SceneData;
  entries: VfsEntry[];
  onLog: (level: 'info' | 'warn' | 'error', message: string) => void;
  viewportWidth: number;
  viewportHeight: number;
}

function parseHexColor(color: string | undefined, fallback: number): number {
  if (!color) return fallback;
  const clean = color.trim();
  if (/^#[0-9a-fA-F]{6}$/.test(clean)) {
    return parseInt(clean.slice(1), 16);
  }
  return fallback;
}

export function isPhysicsBody(type: NodeType): boolean {
  return type === 'CharacterBody2D' || type === 'RigidBody2D' || type === 'StaticBody2D' || type === 'Area2D';
}

export function buildPixiNodeVisual(
  node: SceneNode,
  textures: Map<string, Texture>,
  isEditor: boolean,
): Container {
  const container = new Container();
  container.label = node.id;
  container.x = node.position.x;
  container.y = node.position.y;
  container.scale.set(node.scale.x, node.scale.y);
  container.angle = node.rotation;
  container.alpha = node.props.opacity ?? 1;
  container.visible = node.visible;
  container.zIndex = node.props.zIndex ?? 0;

  const w = node.props.width ?? 64;
  const h = node.props.height ?? 64;
  const col = parseHexColor(node.props.color, 0xf97316);

  switch (node.type) {
    case 'Sprite2D':
    case 'AnimatedSprite2D': {
      const texPath = node.props.texturePath;
      const tex = texPath ? textures.get(texPath) : undefined;
      if (tex) {
        const spr = new Sprite(tex);
        spr.anchor.set(0.5);
        spr.width = w;
        spr.height = h;
        if (node.props.tint) {
          spr.tint = parseHexColor(node.props.tint, 0xffffff);
        }
        container.addChild(spr);
      } else {
        const g = new Graphics();
        g.roundRect(-w / 2, -h / 2, w, h, 4).fill(col);
        g.roundRect(-w / 2, -h / 2, w, h, 4).stroke({ width: 1.5, color: 0xffffff, alpha: 0.35 });
        container.addChild(g);
      }
      break;
    }

    case 'CharacterBody2D':
    case 'RigidBody2D':
    case 'StaticBody2D': {
      const g = new Graphics();
      if (node.props.colliderShape === 'circle') {
        const r = node.props.colliderRadius ?? Math.min(w, h) / 2;
        g.circle(0, 0, r).fill(col);
        g.circle(0, 0, r).stroke({ width: 1.5, color: 0xffffff, alpha: 0.4 });
      } else {
        const radius = node.type === 'StaticBody2D' ? 3 : 6;
        g.roundRect(-w / 2, -h / 2, w, h, radius).fill(col);
        g.roundRect(-w / 2, -h / 2, w, h, radius).stroke({
          width: 1.5,
          color: node.type === 'StaticBody2D' ? 0x94a3b8 : 0xffffff,
          alpha: 0.4,
        });
      }
      container.addChild(g);
      break;
    }

    case 'Area2D':
    case 'CollisionShape2D': {
      if (isEditor || node.type === 'Area2D') {
        const g = new Graphics();
        if (node.props.colliderShape === 'circle') {
          const r = node.props.colliderRadius ?? Math.min(w, h) / 2;
          g.circle(0, 0, r).fill({ color: col, alpha: isEditor ? 0.25 : 0.14 });
          g.circle(0, 0, r).stroke({ width: 1.5, color: col, alpha: 0.9 });
        } else {
          g.rect(-w / 2, -h / 2, w, h).fill({ color: col, alpha: isEditor ? 0.25 : 0.14 });
          g.rect(-w / 2, -h / 2, w, h).stroke({ width: 1.5, color: col, alpha: 0.9 });
        }
        container.addChild(g);
      }
      break;
    }

    case 'TileMap': {
      const g = new Graphics();
      const tm = node.props.tileMap;
      if (tm) {
        const ts = tm.tileSet.tileSize;
        const paletteMap = new Map(tm.tileSet.palette.map((p) => [p.id, p]));
        for (const layer of tm.layers) {
          if (!layer.visible) continue;
          for (const [k, tid] of Object.entries(layer.tiles)) {
            const tileDef = paletteMap.get(tid);
            if (!tileDef) continue;
            const { gx, gy } = parseTileKey(k);
            const tex = tileDef.texturePath ? textures.get(tileDef.texturePath) : undefined;
            if (tex) {
              const spr = new Sprite(tex);
              spr.x = gx * ts;
              spr.y = gy * ts;
              spr.width = ts;
              spr.height = ts;
              container.addChild(spr);
            } else {
              const tCol = parseHexColor(tileDef.color, col);
              g.rect(gx * ts, gy * ts, ts, ts).fill(tCol);
              if (isEditor) {
                g.rect(gx * ts, gy * ts, ts, ts).stroke({ width: 1, color: 0xffffff, alpha: 0.18 });
              }
            }
          }
        }
      } else {
        const tile = 32;
        g.rect(-w / 2, -h / 2, w, h).fill(col);
        for (let x = -w / 2; x <= w / 2; x += tile) {
          g.moveTo(x, -h / 2).lineTo(x, h / 2).stroke({ width: 1, color: 0xffffff, alpha: 0.15 });
        }
        for (let y = -h / 2; y <= h / 2; y += tile) {
          g.moveTo(-w / 2, y).lineTo(w / 2, y).stroke({ width: 1, color: 0xffffff, alpha: 0.15 });
        }
      }
      container.addChild(g);
      break;
    }

    case 'Panel': {
      const g = new Graphics();
      g.roundRect(-w / 2, -h / 2, w, h, 4).fill(col);
      g.roundRect(-w / 2, -h / 2, w, h, 4).stroke({ width: 1.5, color: 0xffffff, alpha: 0.25 });
      container.addChild(g);
      break;
    }

    case 'Button': {
      const g = new Graphics();
      g.roundRect(-w / 2, -h / 2, w, h, 5).fill(col);
      g.roundRect(-w / 2, -h / 2, w, h, 5).stroke({ width: 1, color: 0xffffff, alpha: 0.35 });
      const label = new Text({
        text: node.props.text ?? 'Кнопка',
        style: {
          fontFamily: 'system-ui, sans-serif',
          fontSize: node.props.fontSize ?? 14,
          fill: '#ffffff',
          fontWeight: '600',
        },
      });
      label.anchor.set(0.5);
      container.addChild(g, label);
      break;
    }

    case 'Label': {
      const label = new Text({
        text: node.props.text ?? 'Текст',
        style: {
          fontFamily: 'system-ui, sans-serif',
          fontSize: node.props.fontSize ?? 20,
          fill: node.props.color ?? '#ececec',
        },
      });
      label.anchor.set(0, 0);
      container.addChild(label);
      break;
    }

    case 'Camera2D': {
      if (isEditor) {
        const g = new Graphics();
        const fw = 320 / (node.props.zoom ?? 1);
        const fh = 180 / (node.props.zoom ?? 1);
        g.rect(-fw / 2, -fh / 2, fw, fh).stroke({ width: 1.5, color: 0x38bdf8, alpha: 0.7 });
        g.circle(0, 0, 5).fill(0x38bdf8);
        container.addChild(g);
      }
      break;
    }

    case 'Particles2D': {
      const count = Math.min(24, Math.max(4, node.props.particleCount ?? 12));
      const g = new Graphics();
      for (let i = 0; i < count; i += 1) {
        const angle = (i / count) * Math.PI * 2;
        const r = 10 + (i % 3) * 8;
        g.circle(Math.cos(angle) * r, Math.sin(angle) * r, 3).fill({ color: col, alpha: 0.85 });
      }
      container.addChild(g);
      break;
    }

    case 'Node2D':
    case 'AudioPlayer':
    case 'Timer':
    default: {
      if (isEditor) {
        const g = new Graphics();
        g.circle(0, 0, 6).fill({ color: 0xf97316, alpha: 0.85 });
        g.circle(0, 0, 9).stroke({ width: 1, color: 0xffffff, alpha: 0.4 });
        container.addChild(g);
      }
      break;
    }
  }

  return container;
}

const textureCache = new Map<string, { version: string; texture: Texture }>();

export async function preloadTextures(entries: VfsEntry[]): Promise<Map<string, Texture>> {
  const map = new Map<string, Texture>();
  const activePaths = new Set<string>();

  for (const entry of entries) {
    if (entry.kind === 'image' && entry.content) {
      activePaths.add(entry.path);
      const cached = textureCache.get(entry.path);
      if (cached && cached.version === entry.updatedAt) {
        map.set(entry.path, cached.texture);
        continue;
      }
      try {
        const img = new Image();
        img.src = entry.content;
        await img.decode();
        const tex = Texture.from(img);
        textureCache.set(entry.path, { version: entry.updatedAt, texture: tex });
        map.set(entry.path, tex);
      } catch {
        // Пропускаем повреждённое изображение
      }
    }
  }

  // Освобождаем удалённые текстуры из кэша
  for (const [path, cached] of textureCache.entries()) {
    if (!activePaths.has(path)) {
      cached.texture.destroy(false);
      textureCache.delete(path);
    }
  }

  return map;
}

interface CompiledScript {
  node: SceneNode;
  onStart?: () => void;
  onUpdate?: (dt: number) => void;
}

interface CompiledLogicBlock {
  kind: LogicGraph['blocks'][number]['kind'];
  params: Record<string, string>;
  next: CompiledLogicBlock[];
}

interface ActiveLogicRunner {
  node: SceneNode;
  onStart: CompiledLogicBlock[];
  onUpdate: CompiledLogicBlock[];
  onKey: CompiledLogicBlock[];
}

function compileLogicGraph(node: SceneNode, graph: LogicGraph): ActiveLogicRunner {
  const blockMap = new Map<string, CompiledLogicBlock>();
  for (const b of graph.blocks) {
    blockMap.set(b.id, { kind: b.kind, params: b.params, next: [] });
  }
  for (const edge of graph.edges) {
    const from = blockMap.get(edge.from);
    const to = blockMap.get(edge.to);
    if (from && to) from.next.push(to);
  }
  const onStart: CompiledLogicBlock[] = [];
  const onUpdate: CompiledLogicBlock[] = [];
  const onKey: CompiledLogicBlock[] = [];
  for (const b of blockMap.values()) {
    if (b.kind === 'on_start') onStart.push(b);
    else if (b.kind === 'on_update') onUpdate.push(b);
    else if (b.kind === 'on_key') onKey.push(b);
  }
  return { node, onStart, onUpdate, onKey };
}

export class GameRuntime {
  private app: Application | null = null;
  private world = new Container();
  private nodeMap = new Map<string, SceneNode>();
  private visualMap = new Map<string, Container>();
  private textures = new Map<string, Texture>();
  private scripts: CompiledScript[] = [];
  private logicRunners: ActiveLogicRunner[] = [];
  private animations: AnimationClip[] = [];
  private physicsWorld: PhysicsWorldState | null = null;
  private audioSystem: AudioSystem | null = null;
  private cameraState: CameraState = { x: 0, y: 0, zoom: 1 };
  private activeAnimStateId: string | null = null;
  private logicVars = new Map<string, number>();
  private timerNodes: SceneNode[] = [];
  private pressedKeys = new Set<string>();
  private paused = false;
  private destroyed = false;
  private elapsed = 0;
  private timers = new Map<string, number>();
  private resizeObserver: ResizeObserver | null = null;
  private fpsEl: HTMLElement | null = null;
  private fpsLastTime = 0;
  private fpsFrames = 0;
  private lastFpsShown = -1;
  private readonly visitedPool = new Set<CompiledLogicBlock>();

  private readonly onKeyDown = (event: KeyboardEvent) => {
    if (
      event.code === 'Space' ||
      event.code === 'ArrowUp' ||
      event.code === 'ArrowDown' ||
      event.code === 'ArrowLeft' ||
      event.code === 'ArrowRight'
    ) {
      const tag = (event.target as HTMLElement | null)?.tagName;
      if (tag !== 'INPUT' && tag !== 'TEXTAREA' && tag !== 'SELECT') {
        event.preventDefault();
      }
    }
    this.pressedKeys.add(event.code);
    this.pressedKeys.add(event.key);
  };

  private readonly onKeyUp = (event: KeyboardEvent) => {
    this.pressedKeys.delete(event.code);
    this.pressedKeys.delete(event.key);
  };

  constructor(private readonly options: RuntimeOptions) {}

  setFpsTarget(el: HTMLElement | null): void {
    this.fpsEl = el;
  }

  async start(): Promise<void> {
    const { host, scene, entries, onLog } = this.options;
    const app = new Application();
    await app.init({
      background: parseHexColor(scene.backgroundColor, 0x16161a),
      width: host.clientWidth || 800,
      height: host.clientHeight || 450,
      antialias: false,
      powerPreference: 'high-performance',
      resolution: 1,
      autoDensity: false,
    });

    if (this.destroyed) {
      app.destroy(true);
      return;
    }

    this.app = app;
    app.ticker.maxFPS = 60;
    host.innerHTML = '';
    host.appendChild(app.canvas);

    this.textures = await preloadTextures(entries);

    // Глубокий снимок сцены, чтобы игра не портила данные редактора
    const clonedNodes: SceneNode[] = scene.nodes.map((n) => ({
      ...n,
      position: { ...n.position },
      scale: { ...n.scale },
      props: {
        ...n.props,
        material: n.props.material ? { ...n.props.material } : undefined,
        spriteFrames: n.props.spriteFrames ? [...n.props.spriteFrames] : undefined,
        tileMap: n.props.tileMap
          ? {
              tileSet: {
                tileSize: n.props.tileMap.tileSet.tileSize,
                palette: n.props.tileMap.tileSet.palette.map((p) => ({ ...p })),
              },
              layers: n.props.tileMap.layers.map((l) => ({
                ...l,
                tiles: { ...l.tiles },
              })),
            }
          : undefined,
      },
    }));

    this.audioSystem = new AudioSystem(entries);
    this.audioSystem.startAutoplayNodes(clonedNodes);

    this.world.sortableChildren = true;
    app.stage.addChild(this.world);

    for (const node of clonedNodes) {
      this.nodeMap.set(node.id, node);
      const vis = buildPixiNodeVisual(node, this.textures, false);
      this.visualMap.set(node.id, vis);
      this.world.addChild(vis);
      if (node.type === 'Timer' && node.props.autostart) {
        this.timerNodes.push(node);
        this.timers.set(node.id, 0);
      }
    }

    this.physicsWorld = createPhysicsWorld(clonedNodes);
    const activeCam = findActiveCamera(clonedNodes);
    if (activeCam) {
      this.cameraState.x = activeCam.position.x;
      this.cameraState.y = activeCam.position.y;
      this.cameraState.zoom = activeCam.props.zoom ?? 1;
    }

    // Загрузка анимаций проекта
    for (const entry of entries) {
      if (entry.kind === 'animation' && entry.content) {
        try {
          const clip = JSON.parse(entry.content) as AnimationClip;
          if (clip && Array.isArray(clip.tracks)) {
            this.animations.push(clip);
          }
        } catch {
          // ignore invalid clip
        }
      }
    }

    // Подключение скриптов и визуальной логики к узлам
    const inputApi = {
      isDown: (codeOrKey: string) =>
        this.pressedKeys.has(codeOrKey) || this.pressedKeys.has(codeOrKey.toLowerCase()),
    };
    const sceneApi = {
      getNode: (name: string) => clonedNodes.find((n) => n.name === name) ?? null,
      nodes: clonedNodes,
    };

    for (const node of clonedNodes) {
      if (node.props.scriptPath) {
        const entry = entries.find((e) => e.path === node.props.scriptPath);
        if (entry?.content) {
          this.compileScript(node, entry.content, sceneApi, inputApi, onLog);
        }
      }
      if (node.props.logicPath) {
        const entry = entries.find((e) => e.path === node.props.logicPath);
        if (entry?.content) {
          try {
            const graph = JSON.parse(entry.content) as LogicGraph;
            if (graph && Array.isArray(graph.blocks) && Array.isArray(graph.edges)) {
              this.logicRunners.push(compileLogicGraph(node, graph));
            }
          } catch (err) {
            onLog('error', `Ошибка визуальной логики (${node.name}): ${String(err)}`);
          }
        }
      }
    }

    this.fitWorld();
    this.resizeObserver = new ResizeObserver(() => {
      if (this.app && !this.destroyed && host.clientWidth > 0 && host.clientHeight > 0) {
        this.app.renderer.resize(host.clientWidth, host.clientHeight);
        this.fitWorld();
      }
    });
    this.resizeObserver.observe(host);

    window.addEventListener('keydown', this.onKeyDown);
    window.addEventListener('keyup', this.onKeyUp);

    // Вызываем onStart
    for (const s of this.scripts) {
      try {
        s.onStart?.();
      } catch (err) {
        onLog('error', `Ошибка onStart (${s.node.name}): ${String(err)}`);
      }
    }
    for (const runner of this.logicRunners) {
      this.executeLogicTrigger(runner, 'on_start', 0, onLog);
    }

    onLog('info', `Игра запущена (${clonedNodes.length} узлов).`);
    this.fpsLastTime = performance.now();
    this.fpsFrames = 0;

    app.ticker.add((ticker) => {
      if (this.destroyed || this.paused) return;
      const dt = Math.min(ticker.deltaMS / 1000, 0.05);
      this.step(dt, clonedNodes, onLog);
    });
  }

  private compileScript(
    node: SceneNode,
    source: string,
    sceneApi: { getNode: (name: string) => SceneNode | null; nodes: SceneNode[] },
    inputApi: { isDown: (key: string) => boolean },
    onLog: (level: 'info' | 'warn' | 'error', msg: string) => void,
  ): void {
    try {
      const self = this;
      const factory = new Function(
        'node',
        'scene',
        'input',
        'time',
        'audio',
        'log',
        `${source}\nreturn { onStart: typeof onStart === 'function' ? onStart : undefined, onUpdate: typeof onUpdate === 'function' ? onUpdate : undefined };`,
      );
      const timeApi = {
        get elapsed() {
          return self.elapsed;
        },
      };
      const audioApi = {
        play: (path: string, volume?: number, loop?: boolean) => this.audioSystem?.play(path, volume, loop),
        stop: (path: string) => this.audioSystem?.stop(path),
      };
      const hooks = factory(
        node,
        sceneApi,
        inputApi,
        timeApi,
        audioApi,
        (m: unknown) => onLog('info', `[${node.name}] ${String(m)}`),
      );
      this.scripts.push({
        node,
        onStart: hooks.onStart,
        onUpdate: hooks.onUpdate,
      });
    } catch (err) {
      onLog('error', `Синтаксическая ошибка в скрипте «${node.props.scriptPath}»: ${String(err)}`);
    }
  }

  private executeLogicTrigger(
    runner: ActiveLogicRunner,
    kind: 'on_start' | 'on_update' | 'on_key',
    dt: number,
    onLog: (level: 'info' | 'warn' | 'error', msg: string) => void,
  ): void {
    const { node } = runner;
    const triggers = kind === 'on_start' ? runner.onStart : kind === 'on_update' ? runner.onUpdate : runner.onKey;
    if (triggers.length === 0) return;

    const visited = this.visitedPool;
    for (let i = 0; i < triggers.length; i += 1) {
      const trig = triggers[i];
      if (kind === 'on_key') {
        const key = (trig.params.key || '').trim();
        if (!key) continue;
        const matched =
          this.pressedKeys.has(key) ||
          this.pressedKeys.has(key.toLowerCase()) ||
          this.pressedKeys.has(`Key${key.toUpperCase()}`);
        if (!matched) continue;
      }

      visited.clear();
      const stack: CompiledLogicBlock[] = [];
      for (let j = 0; j < trig.next.length; j += 1) {
        stack.push(trig.next[j]);
      }

      while (stack.length > 0) {
        const block = stack.pop()!;
        if (visited.has(block)) continue;
        visited.add(block);

        switch (block.kind) {
          case 'log':
            onLog('info', `[Логика · ${node.name}] ${block.params.text ?? ''}`);
            break;
          case 'move_by': {
            const dx = Number(block.params.dx ?? 0) || 0;
            const dy = Number(block.params.dy ?? 0) || 0;
            node.position.x += dx * (dt || 1);
            node.position.y += dy * (dt || 1);
            break;
          }
          case 'set_pos': {
            node.position.x = Number(block.params.x ?? node.position.x) || 0;
            node.position.y = Number(block.params.y ?? node.position.y) || 0;
            break;
          }
          case 'rotate_by': {
            node.rotation += (Number(block.params.deg ?? 0) || 0) * (dt || 1);
            break;
          }
          case 'set_scale': {
            node.scale.x = Number(block.params.sx ?? node.scale.x) || 1;
            node.scale.y = Number(block.params.sy ?? node.scale.y) || 1;
            break;
          }
          case 'set_visible': {
            node.visible = block.params.visible !== '0' && block.params.visible !== 'false';
            break;
          }
          case 'set_text': {
            const targetName = (block.params.target || '').trim();
            const target = targetName ? Array.from(this.nodeMap.values()).find((n) => n.name === targetName) : node;
            if (target) target.props.text = block.params.text ?? '';
            break;
          }
          case 'set_var': {
            const k = (block.params.name || '').trim();
            if (k) this.logicVars.set(k, Number(block.params.value ?? 0) || 0);
            break;
          }
          case 'add_var': {
            const k = (block.params.name || '').trim();
            if (k) this.logicVars.set(k, (this.logicVars.get(k) ?? 0) + (Number(block.params.delta ?? 1) || 0));
            break;
          }
          case 'play_sound': {
            const p = (block.params.path || '').trim();
            if (p) this.audioSystem?.play(p);
            break;
          }
          case 'load_scene': {
            onLog('info', `[Логика] Запрос смены сцены: ${block.params.path ?? ''}`);
            break;
          }
          case 'if_cond': {
            const rawL = (block.params.left ?? '0').trim();
            const rawR = (block.params.right ?? '0').trim();
            const left = this.logicVars.has(rawL) ? this.logicVars.get(rawL)! : Number(rawL);
            const right = this.logicVars.has(rawR) ? this.logicVars.get(rawR)! : Number(rawR);
            if (!(left > right)) continue;
            break;
          }
        }
        for (let k = 0; k < block.next.length; k += 1) {
          stack.push(block.next[k]);
        }
      }
    }
  }

  private step(
    dt: number,
    nodes: SceneNode[],
    onLog: (level: 'info' | 'warn' | 'error', msg: string) => void,
  ): void {
    this.elapsed += dt;

    // 1. Скрипты
    for (const s of this.scripts) {
      try {
        s.onUpdate?.(dt);
      } catch (err) {
        onLog('error', `Ошибка onUpdate (${s.node.name}): ${String(err)}`);
        s.onUpdate = undefined;
      }
    }

    // 2. Визуальная логика
    for (const runner of this.logicRunners) {
      this.executeLogicTrigger(runner, 'on_update', dt, onLog);
      this.executeLogicTrigger(runner, 'on_key', dt, onLog);
    }

    // 3. Таймеры (используем предвыбранный массив без сканирования всех узлов)
    for (let i = 0; i < this.timerNodes.length; i += 1) {
      const node = this.timerNodes[i];
      const wait = Math.max(0.05, node.props.waitTime ?? 1);
      const acc = (this.timers.get(node.id) ?? 0) + dt;
      if (acc >= wait) {
        onLog('info', `[Timer · ${node.name}] сработал (${wait}с).`);
        this.timers.set(node.id, node.props.repeat ? acc - wait : -999999);
      } else if (acc >= 0) {
        this.timers.set(node.id, acc);
      }
    }

    // 4. Полноценная физика 2D (Box/Circle Colliders, материалы, триггеры, TileMap)
    if (this.physicsWorld) {
      stepPhysicsWorld(this.physicsWorld, nodes, dt, (ev) => {
        onLog('info', `[Trigger · ${ev.area.name}] вошёл объект «${ev.other.name}».`);
      });
    }

    // 5. Продвинутая система анимации (Animation State Machine + клипы)
    const activeClip = resolveActiveClip(this.animations, this.activeAnimStateId);
    if (activeClip && activeClip.duration > 0 && activeClip.tracks.length > 0) {
      const t = activeClip.loop ? this.elapsed % activeClip.duration : Math.min(this.elapsed, activeClip.duration);
      for (const track of activeClip.tracks) {
        const target = nodes.find((n) => n.name === track.nodeName);
        if (!target || target.props.scriptPath || target.props.logicPath) continue;
        const value = sampleTrackValue(track.keyframes, t);
        if (value === null) continue;
        applyAnimatedValue(target, track.property, value);
      }
    }

    // 6. Продвинутая система камер (мульти-камера, следование, границы, зум)
    const camNode = findActiveCamera(nodes);
    stepCamera2D(this.cameraState, camNode, nodes, dt);
    if (this.app) {
      const vw = this.app.renderer.width;
      const vh = this.app.renderer.height;
      const baseScale = Math.min(vw / this.options.viewportWidth, vh / this.options.viewportHeight, 1.35);
      const finalScale = Math.max(0.35, baseScale * 1.4 * this.cameraState.zoom);
      this.world.scale.set(finalScale);
      this.world.x = vw / 2 - this.cameraState.x * finalScale;
      this.world.y = vh / 2 - this.cameraState.y * finalScale;
    }

    // 7. Синхронизация PixiJS-объектов (включая Sprite Animation)
    for (const node of nodes) {
      const vis = this.visualMap.get(node.id);
      if (!vis) continue;
      vis.x = node.position.x;
      vis.y = node.position.y;
      vis.scale.set(node.scale.x, node.scale.y);
      vis.angle = node.rotation;
      vis.alpha = node.props.opacity ?? 1;
      vis.visible = node.visible;

      if (node.type === 'AnimatedSprite2D' && node.props.spriteFrames && node.props.spriteFrames.length > 0) {
        const fps = Math.max(1, node.props.spriteFps ?? 8);
        const frameIdx = Math.floor(this.elapsed * fps) % node.props.spriteFrames.length;
        const tex = this.textures.get(node.props.spriteFrames[frameIdx]);
        const spr = vis.children[0];
        if (tex && spr instanceof Sprite) {
          spr.texture = tex;
        }
      }
    }

    // 7. Стабильный сглаженный FPS-индикатор (по performance.now(), обновление DOM только при изменении)
    this.fpsFrames += 1;
    const now = performance.now();
    const span = now - this.fpsLastTime;
    if (span >= 500 && this.fpsEl) {
      const fps = Math.round((this.fpsFrames * 1000) / span);
      if (fps !== this.lastFpsShown) {
        this.lastFpsShown = fps;
        this.fpsEl.textContent = `${fps} FPS`;
      }
      this.fpsLastTime = now;
      this.fpsFrames = 0;
    }
  }

  private fitWorld(): void {
    if (!this.app) return;
    const vw = this.app.renderer.width;
    const vh = this.app.renderer.height;
    const scale = Math.min(vw / this.options.viewportWidth, vh / this.options.viewportHeight, 1.35);
    this.world.x = vw / 2;
    this.world.y = vh / 2;
    this.world.scale.set(Math.max(0.4, scale * 1.4));
  }

  setPaused(paused: boolean): void {
    this.paused = paused;
    this.audioSystem?.setPaused(paused);
  }

  destroy(): void {
    this.destroyed = true;
    this.audioSystem?.stopAll();
    this.audioSystem = null;
    window.removeEventListener('keydown', this.onKeyDown);
    window.removeEventListener('keyup', this.onKeyUp);
    this.resizeObserver?.disconnect();
    if (this.app) {
      this.app.destroy(true);
      this.app = null;
    }
    this.visualMap.clear();
    this.nodeMap.clear();
  }
}
