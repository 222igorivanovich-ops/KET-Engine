import { t } from '../../core/i18n';
import { icons } from '../../core/icons';
import { loadSettings } from '../../core/settings';
import type { SceneNode } from '../../core/types';

export interface SceneHierarchyOptions {
  nodes: SceneNode[];
  selectedNodeId: string | null;
  onSelectNode: (nodeId: string) => void;
  onAddNode: () => void;
  onToggleVisible: (nodeId: string) => void;
  onDuplicateNode: (nodeId: string) => void;
  onDeleteNode: (nodeId: string) => void;
}

function getNodeIcon(type: SceneNode['type']): string {
  switch (type) {
    case 'Camera2D':
      return icons.camera;
    case 'Sprite2D':
    case 'AnimatedSprite2D':
      return icons.sprite;
    case 'TileMap':
      return icons.grid;
    case 'AudioPlayer':
      return icons.audio;
    default:
      return icons.node;
  }
}

export function renderSceneHierarchy(options: SceneHierarchyOptions): {
  element: HTMLElement;
  update: (nodes: SceneNode[], selectedNodeId: string | null) => void;
} {
  const panel = document.createElement('section');
  panel.className = 'panel panel-hierarchy';

  const header = document.createElement('div');
  header.className = 'panel-header';

  const title = document.createElement('span');
  title.textContent = t(loadSettings().language, 'panelHierarchy');

  const actions = document.createElement('div');
  actions.className = 'panel-header-actions';
  const addBtn = document.createElement('button');
  addBtn.className = 'btn-icon';
  addBtn.type = 'button';
  addBtn.title = 'Добавить узел';
  addBtn.innerHTML = icons.plus;
  addBtn.addEventListener('click', options.onAddNode);
  actions.appendChild(addBtn);

  header.append(title, actions);

  let lastNodes = options.nodes;
  let lastSelected = options.selectedNodeId;
  let searchQuery = '';

  const searchWrap = document.createElement('div');
  searchWrap.style.cssText = 'padding:4px 6px;border-bottom:1px solid var(--border-color);flex-shrink:0;';
  const searchInput = document.createElement('input');
  searchInput.type = 'search';
  searchInput.className = 'input input-sm';
  searchInput.placeholder = 'Поиск узла...';
  searchWrap.appendChild(searchInput);

  const body = document.createElement('div');
  body.className = 'panel-body';

  const list = document.createElement('div');
  list.className = 'tree-list';
  body.appendChild(list);

  const draw = (nodes: SceneNode[], selectedNodeId: string | null) => {
    lastNodes = nodes;
    lastSelected = selectedNodeId;
    list.innerHTML = '';
    const q = searchQuery.trim().toLowerCase();

    const renderBranch = (parentId: string | null, depth: number) => {
      const children = nodes.filter((node) => node.parentId === parentId);
      for (const node of children) {
        if (q && !node.name.toLowerCase().includes(q) && !node.type.toLowerCase().includes(q)) {
          renderBranch(node.id, depth);
          continue;
        }
        const item = document.createElement('div');
        const classes = ['tree-item'];
        if (node.id === selectedNodeId) classes.push('selected');
        if (!node.visible) classes.push('dimmed');
        item.className = classes.join(' ');
        item.style.paddingLeft = `${8 + depth * 14}px`;

        const rowActions = document.createElement('div');
        rowActions.className = 'tree-item-actions';

        const visBtn = document.createElement('button');
        visBtn.className = 'btn-icon';
        visBtn.type = 'button';
        visBtn.title = node.visible ? 'Скрыть' : 'Показать';
        visBtn.innerHTML = node.visible ? icons.eye : icons.eyeOff;
        visBtn.addEventListener('click', (e) => {
          e.stopPropagation();
          options.onToggleVisible(node.id);
        });

        rowActions.appendChild(visBtn);

        if (node.parentId !== null) {
          const dupBtn = document.createElement('button');
          dupBtn.className = 'btn-icon';
          dupBtn.type = 'button';
          dupBtn.title = 'Дублировать';
          dupBtn.innerHTML = icons.copy;
          dupBtn.addEventListener('click', (e) => {
            e.stopPropagation();
            options.onDuplicateNode(node.id);
          });

          const delBtn = document.createElement('button');
          delBtn.className = 'btn-icon';
          delBtn.type = 'button';
          delBtn.title = 'Удалить';
          delBtn.innerHTML = icons.trash;
          delBtn.addEventListener('click', (e) => {
            e.stopPropagation();
            options.onDeleteNode(node.id);
          });

          rowActions.append(dupBtn, delBtn);
        }

        const labelWrap = document.createElement('span');
        labelWrap.style.overflow = 'hidden';
        labelWrap.style.textOverflow = 'ellipsis';
        labelWrap.textContent = node.name;

        const typeSpan = document.createElement('span');
        typeSpan.className = 'tree-item-type';
        typeSpan.textContent = node.type;

        item.innerHTML = getNodeIcon(node.type);
        item.append(labelWrap, typeSpan, rowActions);

        item.addEventListener('click', () => options.onSelectNode(node.id));
        list.appendChild(item);
        renderBranch(node.id, depth + 1);
      }
    };
    renderBranch(null, 0);
  };

  searchInput.addEventListener('input', () => {
    searchQuery = searchInput.value;
    draw(lastNodes, lastSelected);
  });

  draw(options.nodes, options.selectedNodeId);
  panel.append(header, searchWrap, body);

  return {
    element: panel,
    update: draw,
  };
}
