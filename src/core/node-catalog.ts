import { createDefaultTileMapData } from './systems/tilemap';
import type { NodeProps, NodeType, SceneNode } from './types';

export interface NodeCatalogItem {
  type: NodeType;
  category: 'Базовые' | 'Графика' | 'Физика' | 'Интерфейс' | 'Система';
  description: string;
  defaultProps: () => NodeProps;
}

export const NODE_CATALOG: NodeCatalogItem[] = [
  {
    type: 'Node2D',
    category: 'Базовые',
    description: 'Базовый 2D-узел с позицией, поворотом и масштабом.',
    defaultProps: () => ({ opacity: 1, zIndex: 0 }),
  },
  {
    type: 'Camera2D',
    category: 'Базовые',
    description: 'Камера с поддержкой следования за игроком, границ и зума.',
    defaultProps: () => ({ zoom: 1, active: true, followSmooth: 0.25, opacity: 1, zIndex: 100 }),
  },
  {
    type: 'Sprite2D',
    category: 'Графика',
    description: 'Отображение 2D-изображения, текстуры или цветного спрайта.',
    defaultProps: () => ({ width: 64, height: 64, color: '#f97316', tint: '#ffffff', opacity: 1, zIndex: 1 }),
  },
  {
    type: 'AnimatedSprite2D',
    category: 'Графика',
    description: 'Спрайт с поддержкой покадровых и ключевых анимаций.',
    defaultProps: () => ({ width: 64, height: 64, color: '#fb923c', opacity: 1, zIndex: 1 }),
  },
  {
    type: 'TileMap',
    category: 'Графика',
    description: 'Сетка тайлов со слоями, палитрой TileSet и коллизиями.',
    defaultProps: () => ({
      width: 320,
      height: 160,
      color: '#334155',
      opacity: 1,
      zIndex: 0,
      tileMap: createDefaultTileMapData(32),
    }),
  },
  {
    type: 'Particles2D',
    category: 'Графика',
    description: 'Эмиттер простых 2D-частиц (искры, пыль, эффекты).',
    defaultProps: () => ({ color: '#f97316', particleCount: 16, particleSpeed: 48, opacity: 1, zIndex: 2 }),
  },
  {
    type: 'CharacterBody2D',
    category: 'Физика',
    description: 'Тело персонажа с управлением скоростью и коллизиями.',
    defaultProps: () => ({
      width: 48,
      height: 64,
      color: '#38bdf8',
      moveSpeed: 220,
      gravity: 480,
      solid: true,
      colliderShape: 'box',
      material: { friction: 0.3, restitution: 0.05, density: 1 },
      opacity: 1,
      zIndex: 2,
    }),
  },
  {
    type: 'RigidBody2D',
    category: 'Физика',
    description: 'Динамическое физическое тело с гравитацией и материалом.',
    defaultProps: () => ({
      width: 48,
      height: 48,
      color: '#a855f7',
      gravity: 520,
      solid: true,
      colliderShape: 'box',
      material: { friction: 0.35, restitution: 0.25, density: 1 },
      opacity: 1,
      zIndex: 2,
    }),
  },
  {
    type: 'StaticBody2D',
    category: 'Физика',
    description: 'Неподвижное препятствие, земля или платформа.',
    defaultProps: () => ({
      width: 280,
      height: 32,
      color: '#475569',
      solid: true,
      colliderShape: 'box',
      material: { friction: 0.5, restitution: 0.1, density: 1 },
      opacity: 1,
      zIndex: 1,
    }),
  },
  {
    type: 'Area2D',
    category: 'Физика',
    description: 'Зона триггера для обнаружения вхождения объектов.',
    defaultProps: () => ({
      width: 96,
      height: 64,
      color: '#22c55e',
      solid: false,
      isTrigger: true,
      colliderShape: 'box',
      opacity: 0.45,
      zIndex: 1,
    }),
  },
  {
    type: 'CollisionShape2D',
    category: 'Физика',
    description: 'Прямоугольная форма столкновения для физических тел.',
    defaultProps: () => ({ width: 48, height: 48, color: '#06b6d4', opacity: 0.5, zIndex: 5 }),
  },
  {
    type: 'Label',
    category: 'Интерфейс',
    description: 'Текстовая надпись на экране сцены или игры.',
    defaultProps: () => ({ text: 'Текст', fontSize: 22, color: '#ececec', opacity: 1, zIndex: 10 }),
  },
  {
    type: 'Button',
    category: 'Интерфейс',
    description: 'Интерактивная кнопка интерфейса.',
    defaultProps: () => ({ text: 'Кнопка', width: 140, height: 40, color: '#f97316', fontSize: 15, opacity: 1, zIndex: 10 }),
  },
  {
    type: 'Panel',
    category: 'Интерфейс',
    description: 'Прямоугольная подложка для элементов интерфейса.',
    defaultProps: () => ({ width: 220, height: 110, color: '#262626', opacity: 0.9, zIndex: 9 }),
  },
  {
    type: 'AudioPlayer',
    category: 'Система',
    description: 'Воспроизведение звуковых эффектов и музыки.',
    defaultProps: () => ({ volume: 0.8, loop: false, autoplay: false, opacity: 1, zIndex: 0 }),
  },
  {
    type: 'Timer',
    category: 'Система',
    description: 'Отсчёт интервалов времени и периодических событий.',
    defaultProps: () => ({ waitTime: 1, repeat: true, autostart: true, opacity: 1, zIndex: 0 }),
  },
];

export const NODE_CATEGORIES: Array<NodeCatalogItem['category']> = [
  'Базовые',
  'Графика',
  'Физика',
  'Интерфейс',
  'Система',
];

export function createNode(
  type: NodeType,
  name: string,
  parentId: string | null,
  overrides?: Partial<SceneNode>,
): SceneNode {
  const item = NODE_CATALOG.find((c) => c.type === type) ?? NODE_CATALOG[0];
  return {
    id: `node_${Math.random().toString(36).slice(2, 10)}`,
    name,
    type,
    parentId,
    position: overrides?.position ? { ...overrides.position } : { x: 0, y: 0 },
    scale: overrides?.scale ? { ...overrides.scale } : { x: 1, y: 1 },
    rotation: overrides?.rotation ?? 0,
    visible: overrides?.visible ?? true,
    props: { ...item.defaultProps(), ...(overrides?.props ?? {}) },
  };
}
