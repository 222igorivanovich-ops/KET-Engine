import type { Locale } from './i18n';

export type ThemePreference = 'system' | 'light' | 'dark';
export type ResolvedTheme = 'light' | 'dark';
export type UiMode = 'full' | 'simple';
export type ProjectLogicMode = 'visual' | 'code';
export type ProjectTemplate = 'empty' | 'demo' | 'topdown';
export type WorkspaceMode = '3d' | 'scene' | 'visual' | 'code' | 'animation' | 'tilemap';
export type ViewportTab = 'scene' | 'game';
export type BottomTab = 'console' | 'output' | 'debug';
export type LogLevel = 'info' | 'warn' | 'error';
export type MobilePane = 'viewport' | 'hierarchy' | 'filesystem' | 'inspector' | 'console';
export type EditorTool = 'select' | 'move' | 'rotate' | 'scale';
export type PlayState = 'stopped' | 'playing' | 'paused';

export type NodeType =
  | 'Node2D'
  | 'Sprite2D'
  | 'AnimatedSprite2D'
  | 'Camera2D'
  | 'TileMap'
  | 'Particles2D'
  | 'CharacterBody2D'
  | 'RigidBody2D'
  | 'StaticBody2D'
  | 'Area2D'
  | 'CollisionShape2D'
  | 'Label'
  | 'Button'
  | 'Panel'
  | 'AudioPlayer'
  | 'Timer';

export interface Vec2 {
  x: number;
  y: number;
}

export type ColliderShape = 'box' | 'circle';
export type AspectPreset = '16:9' | '4:3' | '9:16' | '21:9';

export interface PhysicsMaterial {
  friction: number; // 0..1
  restitution: number; // bounciness 0..1
  density: number; // mass multiplier
}

export interface TileSetDef {
  tileSize: 16 | 32 | 64;
  palette: Array<{
    id: number;
    name: string;
    color: string;
    solid: boolean;
    texturePath?: string;
  }>;
}

export interface TileLayer {
  id: string;
  name: string;
  visible: boolean;
  solid: boolean;
  tiles: Record<string, number>; // "gx,gy" -> tileId
}

export interface TileMapData {
  tileSet: TileSetDef;
  layers: TileLayer[];
}

export interface NodeProps {
  // Общие / визуальные
  width?: number;
  height?: number;
  color?: string;
  opacity?: number;
  zIndex?: number;
  // Sprite2D / AnimatedSprite2D
  texturePath?: string;
  tint?: string;
  spriteFrames?: string[]; // paths to images in VFS
  spriteFps?: number;
  // Label / Button
  text?: string;
  fontSize?: number;
  // Camera2D (продвинутая система камер)
  zoom?: number;
  active?: boolean;
  followTarget?: string; // node name
  followSmooth?: number; // 0 = instant, 0.1..1 smooth
  limitLeft?: number;
  limitRight?: number;
  limitTop?: number;
  limitBottom?: number;
  // Физика 2D
  gravity?: number;
  moveSpeed?: number;
  solid?: boolean;
  colliderShape?: ColliderShape;
  colliderRadius?: number;
  isTrigger?: boolean;
  material?: PhysicsMaterial;
  // TileMap
  tileMap?: TileMapData;
  // Timer
  waitTime?: number;
  repeat?: boolean;
  autostart?: boolean;
  // AudioPlayer
  audioPath?: string;
  volume?: number;
  loop?: boolean;
  autoplay?: boolean;
  // Particles2D
  particleCount?: number;
  particleSpeed?: number;
  // Скрипт / визуальная логика / анимация
  scriptPath?: string;
  logicPath?: string;
  animPath?: string;
  animationParameters?: Record<string, string | number | boolean>;
}

export interface SceneNode {
  id: string;
  name: string;
  type: NodeType;
  parentId: string | null;
  position: Vec2;
  scale: Vec2;
  rotation: number;
  visible: boolean;
  props: NodeProps;
}

export interface SceneData {
  spatial?: import('../3d/model/types').SpatialScene;
  id: string;
  name: string;
  path: string;
  backgroundColor: string;
  nodes: SceneNode[];
}

export type VfsKind = 'folder' | 'scene' | 'script' | 'logic' | 'animation' | 'image' | 'audio' | 'model' | 'config';

export interface VfsEntry {
  id: string;
  projectId: string;
  name: string;
  path: string; // e.g. res://scenes/main.ketscene
  parentPath: string; // e.g. res://scenes or res://
  kind: VfsKind;
  mimeType?: string;
  sizeBytes: number;
  content?: string; // text content for scene/script/logic/animation/config, or DataURL for image/audio
  updatedAt: string;
}

export interface ProjectRecord {
  id: string;
  name: string;
  mode: ProjectLogicMode;
  template?: ProjectTemplate;
  projectFolder?: string;
  createdAt: string;
  updatedAt: string;
  mainScenePath: string;
  activeScenePath: string;
  viewportWidth: number;
  viewportHeight: number;
}

export interface EngineSettings {
  uiMode: UiMode;
  theme: ThemePreference;
  language: Locale;
  showGrid: boolean;
  snapToGrid: boolean;
  gridSize: 16 | 32 | 64;
  uiScale: 90 | 100 | 110;
  autosave: boolean;
}

export interface LogEntry {
  id: string;
  time: string;
  level: LogLevel;
  channel: BottomTab;
  message: string;
}

// Визуальная логика
export type LogicBlockKind =
  | 'platformer_move'
  | 'on_start'
  | 'on_update'
  | 'on_key'
  | 'set_pos'
  | 'move_by'
  | 'rotate_by'
  | 'set_scale'
  | 'set_visible'
  | 'set_text'
  | 'set_var'
  | 'add_var'
  | 'if_cond'
  | 'play_sound'
  | 'load_scene'
  | 'log';

export interface LogicBlock {
  id: string;
  kind: LogicBlockKind;
  x: number;
  y: number;
  params: Record<string, string>;
}

export interface LogicEdge {
  id: string;
  from: string;
  to: string;
}

export interface LogicGraph {
  blocks: LogicBlock[];
  edges: LogicEdge[];
}

// Анимация
export type AnimProperty = 'position.x' | 'position.y' | 'rotation' | 'scale.x' | 'scale.y' | 'opacity';

export interface AnimKeyframe {
  id: string;
  time: number; // seconds
  value: number;
}

export interface AnimTrack {
  id: string;
  nodeName: string;
  property: AnimProperty;
  keyframes: AnimKeyframe[];
}

export interface AnimStateTransition {
  id: string;
  from: string; // state id
  to: string; // state id
  condition: string; // e.g. "moving == true" or "always"
}

export interface AnimState {
  id: string;
  name: string;
  clipName: string;
}

export interface AnimStateMachine {
  initialStateId: string | null;
  states: AnimState[];
  transitions: AnimStateTransition[];
}

export interface AnimationClip {
  name: string;
  duration: number;
  fps: number;
  loop: boolean;
  tracks: AnimTrack[];
  stateMachine?: AnimStateMachine;
}
