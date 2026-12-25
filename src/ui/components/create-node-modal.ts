import { icons } from '../../core/icons';
import { NODE_CATALOG, NODE_CATEGORIES, type NodeCatalogItem } from '../../core/node-catalog';
import type { SceneNode } from '../../core/types';

export interface CreateNodeModalOptions {
  onCreate: (type: SceneNode['type']) => void;
}

function getCatalogIcon(type: SceneNode['type']): string {
  switch (type) {
    case 'Camera2D':
      return icons.camera;
    case 'Sprite2D':
    case 'AnimatedSprite2D':
      return icons.sprite;
    case 'TileMap':
      return icons.grid;
    default:
      return icons.node;
  }
}

export function showCreateNodeModal(options: CreateNodeModalOptions): void {
  let selectedItem: NodeCatalogItem = NODE_CATALOG[0];
  let query = '';

  const backdrop = document.createElement('div');
  backdrop.className = 'modal-backdrop modal-animate-in';

  const modal = document.createElement('div');
  modal.className = 'modal modal-node-picker';

  const header = document.createElement('div');
  header.className = 'modal-header';
  header.textContent = 'Создать новый узел';

  const body = document.createElement('div');
  body.className = 'modal-body';

  const search = document.createElement('input');
  search.className = 'input';
  search.type = 'search';
  search.placeholder = 'Поиск узла (например: Sprite2D, Camera2D, Area2D)...';

  const listWrap = document.createElement('div');
  listWrap.className = 'node-picker-list';

  const descBox = document.createElement('div');
  descBox.className = 'node-picker-desc';

  const updateDesc = () => {
    descBox.innerHTML = `<span class="node-picker-desc-title">${selectedItem.type}</span><span>${selectedItem.description}</span>`;
  };

  const renderList = () => {
    listWrap.innerHTML = '';
    const q = query.trim().toLowerCase();
    let count = 0;

    for (const category of NODE_CATEGORIES) {
      const items = NODE_CATALOG.filter(
        (item) =>
          item.category === category &&
          (!q || item.type.toLowerCase().includes(q) || item.description.toLowerCase().includes(q)),
      );
      if (items.length === 0) continue;

      const groupLabel = document.createElement('div');
      groupLabel.className = 'node-picker-category';
      groupLabel.textContent = category;
      listWrap.appendChild(groupLabel);

      for (const item of items) {
        count += 1;
        const row = document.createElement('button');
        row.type = 'button';
        row.className =
          item.type === selectedItem.type ? 'node-picker-item selected' : 'node-picker-item';
        row.innerHTML = `${getCatalogIcon(item.type)}<span class="node-picker-name">${item.type}</span>`;
        row.addEventListener('click', () => {
          selectedItem = item;
          updateDesc();
          renderList();
        });
        row.addEventListener('dblclick', () => {
          close();
          options.onCreate(item.type);
        });
        listWrap.appendChild(row);
      }
    }

    if (count === 0) {
      const empty = document.createElement('div');
      empty.className = 'node-picker-empty';
      empty.textContent = 'Узлы не найдены.';
      listWrap.appendChild(empty);
    }
  };

  const footer = document.createElement('div');
  footer.className = 'modal-footer';

  const cancelBtn = document.createElement('button');
  cancelBtn.className = 'btn';
  cancelBtn.type = 'button';
  cancelBtn.textContent = 'Отмена';

  const createBtn = document.createElement('button');
  createBtn.className = 'btn btn-primary';
  createBtn.type = 'button';
  createBtn.textContent = 'Создать';

  const close = () => backdrop.remove();

  cancelBtn.addEventListener('click', close);
  createBtn.addEventListener('click', () => {
    close();
    options.onCreate(selectedItem.type);
  });
  backdrop.addEventListener('click', (event) => {
    if (event.target === backdrop) close();
  });
  search.addEventListener('input', () => {
    query = search.value;
    renderList();
  });
  search.addEventListener('keydown', (event) => {
    if (event.key === 'Escape') close();
    if (event.key === 'Enter') {
      event.preventDefault();
      close();
      options.onCreate(selectedItem.type);
    }
  });

  renderList();
  updateDesc();

  body.append(search, listWrap, descBox);
  footer.append(cancelBtn, createBtn);
  modal.append(header, body, footer);
  backdrop.appendChild(modal);
  document.body.appendChild(backdrop);
  search.focus();
}
