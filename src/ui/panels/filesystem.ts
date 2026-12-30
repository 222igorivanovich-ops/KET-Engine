import { t } from '../../core/i18n';
import { icons } from '../../core/icons';
import { loadSettings } from '../../core/settings';
import type { VfsEntry } from '../../core/types';
import {
  deleteEntryRecursive,
  ensureFolder,
  formatBytes,
  inferKindFromName,
  putEntry,
  readFileAsDataUrl,
  readFileAsText,
  renameEntry,
} from '../../core/vfs';
import { showConfirmModal, showPromptModal } from '../components/modal';

export interface FileSystemOptions {
  projectId: string;
  entries: VfsEntry[];
  onEntriesChanged: () => Promise<void>;
  onRenamed?: (oldPath: string, newPath: string) => Promise<void>;
  onOpenFile: (entry: VfsEntry) => void;
  onLog: (level: 'info' | 'warn' | 'error', msg: string) => void;
}

function getFileIcon(kind: VfsEntry['kind']): string {
  switch (kind) {
    case 'folder':
      return icons.folder;
    case 'scene':
      return icons.scene;
    case 'script':
      return icons.code;
    case 'logic':
      return icons.logic;
    case 'animation':
      return icons.anim;
    case 'image':
      return icons.image;
    case 'audio':
      return icons.audio;
    default:
      return icons.file;
  }
}

export function renderFileSystem(options: FileSystemOptions): {
  element: HTMLElement;
  update: (entries: VfsEntry[]) => void;
} {
  let entries = options.entries;
  let selectedPath: string | null = null;
  let searchQuery = '';
  let kindFilter: 'all' | 'scene' | 'script' | 'image' | 'audio' = 'all';

  const panel = document.createElement('section');
  panel.className = 'panel panel-filesystem';

  const header = document.createElement('div');
  header.className = 'panel-header';

  const title = document.createElement('span');
  title.textContent = t(loadSettings().language, 'panelFiles');

  const actions = document.createElement('div');
  actions.className = 'panel-header-actions';

  const fileInput = document.createElement('input');
  fileInput.type = 'file';
  fileInput.multiple = true;
  fileInput.style.display = 'none';

  const getTargetFolder = (): string => {
    if (!selectedPath) return 'res://';
    const found = entries.find((e) => e.path === selectedPath);
    if (!found) return 'res://';
    return found.kind === 'folder' ? found.path : found.parentPath;
  };

  const importFiles = async (files: FileList | File[]) => {
    const folder = getTargetFolder();
    let imported = 0;
    for (const file of Array.from(files)) {
      const kind = inferKindFromName(file.name);
      const targetPath = folder === 'res://' ? `res://${file.name}` : `${folder}/${file.name}`;
      if (kind === 'image' || kind === 'audio' || kind === 'model') {
        const dataUrl = await readFileAsDataUrl(file);
        await putEntry(options.projectId, targetPath, kind, dataUrl, file.type);
      } else {
        const text = await readFileAsText(file);
        await putEntry(options.projectId, targetPath, kind, text, file.type);
      }
      imported += 1;
    }
    if (imported > 0) {
      options.onLog('info', `Импортировано файлов: ${imported} в ${folder}`);
      await options.onEntriesChanged();
    }
  };

  fileInput.addEventListener('change', () => {
    if (fileInput.files && fileInput.files.length > 0) {
      void importFiles(fileInput.files);
      fileInput.value = '';
    }
  });

  const newFolderBtn = document.createElement('button');
  newFolderBtn.className = 'btn-icon';
  newFolderBtn.type = 'button';
  newFolderBtn.title = 'Новая папка';
  newFolderBtn.innerHTML = icons.folderPlus;
  newFolderBtn.addEventListener('click', () => {
    showPromptModal({
      title: 'Новая папка',
      label: 'Имя папки',
      initialValue: 'new_folder',
      confirmText: 'Создать',
      onConfirm: (name) => {
        const folder = getTargetFolder();
        const path = folder === 'res://' ? `res://${name}` : `${folder}/${name}`;
        void ensureFolder(options.projectId, path).then(async () => {
          options.onLog('info', `Создана папка: ${path}`);
          await options.onEntriesChanged();
        });
      },
    });
  });

  const newFileBtn = document.createElement('button');
  newFileBtn.className = 'btn-icon';
  newFileBtn.type = 'button';
  newFileBtn.title = 'Новый скрипт / файл';
  newFileBtn.innerHTML = icons.filePlus;
  newFileBtn.addEventListener('click', () => {
    showPromptModal({
      title: 'Новый файл',
      label: 'Имя файла (.js, .ketscene, .ketlogic, .ketanim)',
      initialValue: 'script.js',
      confirmText: 'Создать',
      onConfirm: (name) => {
        const folder = getTargetFolder();
        const path = folder === 'res://' ? `res://${name}` : `${folder}/${name}`;
        const kind = inferKindFromName(name);
        const template =
          kind === 'script'
            ? '// Новый скрипт KET Engine\nfunction onStart() {}\nfunction onUpdate(dt) {}\n'
            : kind === 'scene'
              ? JSON.stringify({ id: `scene_${Date.now()}`, name: name.replace(/\.ketscene$/i, ''), path, backgroundColor: '#16161a', nodes: [] }, null, 2)
              : kind === 'logic'
                ? JSON.stringify({ blocks: [], edges: [] }, null, 2)
                : kind === 'animation'
                  ? JSON.stringify({ name: name.replace(/\.ketanim$/i, ''), duration: 1.0, fps: 60, loop: true, tracks: [] }, null, 2)
                  : '{}';
        void putEntry(options.projectId, path, kind, template).then(async () => {
          options.onLog('info', `Создан файл: ${path}`);
          await options.onEntriesChanged();
        });
      },
    });
  });

  const uploadBtn = document.createElement('button');
  uploadBtn.className = 'btn-icon';
  uploadBtn.type = 'button';
  uploadBtn.title = 'Импортировать файлы';
  uploadBtn.innerHTML = icons.upload;
  uploadBtn.addEventListener('click', () => fileInput.click());

  actions.append(newFolderBtn, newFileBtn, uploadBtn, fileInput);
  header.append(title, actions);

  const filterWrap = document.createElement('div');
  filterWrap.style.cssText = 'display:flex;gap:4px;padding:4px 6px;border-bottom:1px solid var(--border-color);flex-shrink:0;';
  const searchInput = document.createElement('input');
  searchInput.type = 'search';
  searchInput.className = 'input input-sm';
  searchInput.placeholder = 'Поиск...';
  const kindSel = document.createElement('select');
  kindSel.className = 'select input-sm';
  kindSel.style.width = '78px';
  kindSel.innerHTML = `<option value="all">Все</option><option value="scene">Сцены</option><option value="script">Код</option><option value="image">Фото</option><option value="audio">Аудио</option>`;
  searchInput.addEventListener('input', () => {
    searchQuery = searchInput.value;
    draw();
  });
  kindSel.addEventListener('change', () => {
    kindFilter = kindSel.value as typeof kindFilter;
    draw();
  });
  filterWrap.append(searchInput, kindSel);

  const body = document.createElement('div');
  body.className = 'panel-body';

  const list = document.createElement('div');
  list.className = 'tree-list';
  body.appendChild(list);

  // Drag & Drop импорт с компьютера
  panel.addEventListener('dragover', (e) => {
    e.preventDefault();
    panel.classList.add('drag-over');
  });
  panel.addEventListener('dragleave', () => {
    panel.classList.remove('drag-over');
  });
  panel.addEventListener('drop', (e) => {
    e.preventDefault();
    panel.classList.remove('drag-over');
    if (e.dataTransfer?.files && e.dataTransfer.files.length > 0) {
      void importFiles(e.dataTransfer.files);
    }
  });

  const draw = () => {
    list.innerHTML = '';
    const q = searchQuery.trim().toLowerCase();
    for (const file of entries) {
      if (q && !file.name.toLowerCase().includes(q)) continue;
      if (kindFilter !== 'all' && file.kind !== 'folder') {
        if (kindFilter === 'script' && file.kind !== 'script' && file.kind !== 'logic') continue;
        if (kindFilter !== 'script' && file.kind !== kindFilter) continue;
      }
      const depth = Math.max(0, file.path.replace('res://', '').split('/').length - 1);
      const item = document.createElement('div');
      item.className = file.path === selectedPath ? 'tree-item selected' : 'tree-item';
      item.style.paddingLeft = `${8 + depth * 12}px`;

      const nameSpan = document.createElement('span');
      nameSpan.style.overflow = 'hidden';
      nameSpan.style.textOverflow = 'ellipsis';
      nameSpan.textContent = file.name;

      const sizeSpan = document.createElement('span');
      sizeSpan.className = 'tree-item-type';
      sizeSpan.textContent = file.kind === 'folder' ? '' : formatBytes(file.sizeBytes);

      const rowActions = document.createElement('div');
      rowActions.className = 'tree-item-actions';

      const renBtn = document.createElement('button');
      renBtn.className = 'btn-icon';
      renBtn.type = 'button';
      renBtn.title = 'Переименовать';
      renBtn.innerHTML = icons.edit;
      renBtn.addEventListener('click', (e) => {
        e.stopPropagation();
        showPromptModal({
          title: 'Переименовать',
          label: 'Новое имя',
          initialValue: file.name,
          confirmText: 'Сохранить',
          onConfirm: (newName) => {
            void renameEntry(options.projectId, file.path, newName).then(async (res) => {
              if (!res) {
                options.onLog('warn', 'Не удалось переименовать (имя занято или некорректно).');
                return;
              }
              selectedPath = res.path;
              await options.onRenamed?.(file.path, res.path);
              await options.onEntriesChanged();
            });
          },
        });
      });

      const delBtn = document.createElement('button');
      delBtn.className = 'btn-icon';
      delBtn.type = 'button';
      delBtn.title = 'Удалить';
      delBtn.innerHTML = icons.trash;
      delBtn.addEventListener('click', (e) => {
        e.stopPropagation();
        showConfirmModal({
          title: 'Удаление',
          message: `Удалить «${file.name}»?`,
          confirmText: 'Удалить',
          danger: true,
          onConfirm: () => {
            void deleteEntryRecursive(options.projectId, file.path).then(async () => {
              if (selectedPath === file.path) selectedPath = null;
              options.onLog('info', `Удалено: ${file.path}`);
              await options.onEntriesChanged();
            });
          },
        });
      });

      rowActions.append(renBtn, delBtn);

      item.innerHTML = getFileIcon(file.kind);
      item.append(nameSpan, sizeSpan, rowActions);

      if (file.kind === 'image' || file.kind === 'audio') {
        item.draggable = true;
        item.addEventListener('dragstart', (e) => {
          e.dataTransfer?.setData(
            'application/x-ket-asset',
            JSON.stringify({ path: file.path, name: file.name, kind: file.kind }),
          );
        });
      }

      item.addEventListener('click', () => {
        selectedPath = file.path;
        draw();
      });
      item.addEventListener('dblclick', () => {
        if (file.kind !== 'folder') {
          options.onOpenFile(file);
        }
      });
      list.appendChild(item);
    }
  };

  draw();
  panel.append(header, filterWrap, body);

  return {
    element: panel,
    update(nextEntries: VfsEntry[]) {
      entries = nextEntries;
      draw();
    },
  };
}
