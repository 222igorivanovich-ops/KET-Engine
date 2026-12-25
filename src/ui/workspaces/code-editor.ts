import { icons } from '../../core/icons';
import type { VfsEntry } from '../../core/types';
import { putEntry } from '../../core/vfs';

export interface CodeEditorOptions {
  projectId: string;
  entries: VfsEntry[];
  activePath?: string | null;
  onSaved: (path: string) => Promise<void>;
  onLog: (level: 'info' | 'warn' | 'error', msg: string) => void;
}

export function renderCodeEditorWorkspace(options: CodeEditorOptions): HTMLElement {
  const scriptFiles = options.entries.filter((e) => e.kind === 'script' || e.kind === 'config');
  let activeFile: VfsEntry | null =
    scriptFiles.find((f) => f.path === options.activePath) ??
    scriptFiles.find((f) => f.kind === 'script') ??
    scriptFiles[0] ??
    null;
  let dirty = false;

  const root = document.createElement('div');
  root.className = 'ws-view ws-code';

  const toolbar = document.createElement('div');
  toolbar.className = 'ws-toolbar';

  const leftGroup = document.createElement('div');
  leftGroup.className = 'ws-toolbar-group';
  const fileLabel = document.createElement('span');
  fileLabel.className = 'ws-toolbar-label';

  const rightGroup = document.createElement('div');
  rightGroup.className = 'ws-toolbar-group';
  const saveBtn = document.createElement('button');
  saveBtn.type = 'button';
  saveBtn.className = 'btn';
  saveBtn.style.cssText = 'height:22px;font-size:11px;padding:0 8px';
  saveBtn.innerHTML = `${icons.save}<span>Сохранить</span>`;

  leftGroup.appendChild(fileLabel);
  rightGroup.appendChild(saveBtn);
  toolbar.append(leftGroup, rightGroup);

  const shell = document.createElement('div');
  shell.className = 'code-editor-shell';

  const fileList = document.createElement('aside');
  fileList.className = 'code-file-list';

  const editWrap = document.createElement('div');
  editWrap.className = 'code-input-wrap';

  const gutter = document.createElement('div');
  gutter.className = 'code-gutter';

  const textarea = document.createElement('textarea');
  textarea.className = 'code-textarea';
  textarea.spellcheck = false;

  const errorBar = document.createElement('div');
  errorBar.className = 'code-error-bar';
  errorBar.style.display = 'none';

  const updateGutter = () => {
    const count = Math.max(1, textarea.value.split('\n').length);
    gutter.textContent = Array.from({ length: count }, (_, i) => String(i + 1)).join('\n');
  };

  const updateHeader = () => {
    fileLabel.innerHTML = activeFile
      ? `${activeFile.name}${dirty ? '<span class="dirty-dot">*</span>' : ''}`
      : 'Нет файлов';
  };

  const validateSyntax = () => {
    if (!activeFile || activeFile.kind !== 'script') {
      if (activeFile?.name.endsWith('.json')) {
        try {
          JSON.parse(textarea.value);
          errorBar.style.display = 'none';
        } catch (err) {
          errorBar.style.display = 'block';
          errorBar.textContent = `JSON: ${String(err)}`;
        }
      } else {
        errorBar.style.display = 'none';
      }
      return;
    }
    try {
      // Проверка синтаксиса JS без запуска кода
      new Function('node', 'scene', 'input', 'time', 'log', textarea.value);
      errorBar.style.display = 'none';
    } catch (err) {
      errorBar.style.display = 'block';
      errorBar.textContent = String(err);
    }
  };

  const saveCurrent = async () => {
    if (!activeFile) return;
    validateSyntax();
    await putEntry(options.projectId, activeFile.path, activeFile.kind, textarea.value);
    activeFile.content = textarea.value;
    dirty = false;
    updateHeader();
    options.onLog('info', `Файл сохранён: ${activeFile.path}`);
    await options.onSaved(activeFile.path);
  };

  const loadFile = (entry: VfsEntry) => {
    activeFile = entry;
    textarea.value = entry.content ?? '';
    dirty = false;
    updateGutter();
    updateHeader();
    validateSyntax();
    renderFileList();
  };

  const renderFileList = () => {
    fileList.innerHTML = '';
    for (const f of scriptFiles) {
      const item = document.createElement('div');
      item.className = f.path === activeFile?.path ? 'code-file-item active' : 'code-file-item';
      item.innerHTML = `${f.kind === 'script' ? icons.code : icons.file}<span>${f.name}</span>`;
      item.addEventListener('click', () => loadFile(f));
      fileList.appendChild(item);
    }
  };

  textarea.addEventListener('input', () => {
    dirty = true;
    updateGutter();
    updateHeader();
    validateSyntax();
  });

  textarea.addEventListener('scroll', () => {
    gutter.scrollTop = textarea.scrollTop;
  });

  textarea.addEventListener('keydown', (e) => {
    if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 's') {
      e.preventDefault();
      void saveCurrent();
      return;
    }
    if (e.key === 'Tab') {
      e.preventDefault();
      const start = textarea.selectionStart;
      const end = textarea.selectionEnd;
      textarea.value = `${textarea.value.slice(0, start)}  ${textarea.value.slice(end)}`;
      textarea.selectionStart = textarea.selectionEnd = start + 2;
      dirty = true;
      updateHeader();
    }
  });

  saveBtn.addEventListener('click', () => void saveCurrent());

  editWrap.append(gutter, textarea);
  shell.append(fileList, editWrap);
  root.append(toolbar, shell, errorBar);

  if (activeFile) {
    loadFile(activeFile);
  } else {
    renderFileList();
    updateHeader();
    textarea.disabled = true;
    textarea.value = '// Создайте скрипт (.js) в панели «Файлы»';
    updateGutter();
  }

  return root;
}
