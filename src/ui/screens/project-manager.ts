import { importProjectBackup } from '../../core/backup';
import { t } from '../../core/i18n';
import { icons } from '../../core/icons';
import { mascot } from '../../core/mascot';
import { loadSettings } from '../../core/settings';
import { deleteProject, formatDate, loadProjects, renameProject } from '../../core/storage';
import type { ProjectRecord } from '../../core/types';
import { showConfirmModal, showPromptModal } from '../components/modal';
import { showSettingsModal } from '../components/settings-modal';

export interface ProjectManagerCallbacks {
  onOpenProject: (project: ProjectRecord) => void;
  onCreateProject: () => void;
}

export function renderProjectManager(container: HTMLElement, callbacks: ProjectManagerCallbacks): void {
  let projects = loadProjects();
  let selectedId: string | null = projects[0]?.id ?? null;
  let searchQuery = '';

  const screen = document.createElement('div');
  screen.className = 'pm-screen';

  const header = document.createElement('header');
  header.className = 'pm-header';

  const brand = document.createElement('div');
  brand.className = 'pm-brand';
  brand.innerHTML = `<img src="${mascot.logo}" alt="KET" style="width:26px;height:26px;object-fit:contain;" /><span>KET Engine</span><span class="pm-version">v3.0.0-dev</span>`;

  const headerActions = document.createElement('div');
  headerActions.className = 'pm-header-actions';

  const lang = loadSettings().language;

  const settingsBtn = document.createElement('button');
  settingsBtn.className = 'btn';
  settingsBtn.type = 'button';
  settingsBtn.innerHTML = `${icons.settings}<span>${t(lang, 'settings')}</span>`;
  settingsBtn.addEventListener('click', () =>
    showSettingsModal({
      onChange: (next) => {
        if (next.language !== lang) {
          renderProjectManager(container, callbacks);
        }
      },
    }),
  );

  headerActions.appendChild(settingsBtn);
  header.append(brand, headerActions);

  const body = document.createElement('main');
  body.className = 'pm-body';

  const toolbar = document.createElement('div');
  toolbar.className = 'pm-toolbar';

  const title = document.createElement('h1');
  title.className = 'pm-title';
  title.textContent = t(lang, 'pmTitle');

  const toolbarActions = document.createElement('div');
  toolbarActions.className = 'pm-toolbar-actions';

  const searchInput = document.createElement('input');
  searchInput.className = 'input pm-search';
  searchInput.type = 'search';
  searchInput.placeholder = t(lang, 'pmSearch');

  const importInput = document.createElement('input');
  importInput.type = 'file';
  importInput.accept = '.json,.ketbak.json';
  importInput.style.display = 'none';
  importInput.addEventListener('change', () => {
    const file = importInput.files?.[0];
    if (!file) return;
    void importProjectBackup(file)
      .then((proj) => {
        projects = loadProjects();
        selectedId = proj.id;
        renderList();
      })
      .catch((err) => {
        alert(`Ошибка импорта: ${String(err)}`);
      });
    importInput.value = '';
  });

  const importBtn = document.createElement('button');
  importBtn.className = 'btn';
  importBtn.type = 'button';
  importBtn.innerHTML = `${icons.upload}<span>${t(lang, 'pmImport')}</span>`;
  importBtn.title = 'Import (.ketbak.json)';
  importBtn.addEventListener('click', () => importInput.click());

  const createBtn = document.createElement('button');
  createBtn.className = 'btn btn-primary';
  createBtn.type = 'button';
  createBtn.innerHTML = `${icons.plus}<span>${t(lang, 'pmCreate')}</span>`;
  createBtn.addEventListener('click', callbacks.onCreateProject);

  toolbarActions.append(searchInput, importBtn, importInput, createBtn);
  toolbar.append(title, toolbarActions);

  const list = document.createElement('div');
  list.className = 'pm-list';

  const renderList = () => {
    list.innerHTML = '';
    const query = searchQuery.trim().toLowerCase();
    const filtered = projects.filter((project) => project.name.toLowerCase().includes(query));

    if (filtered.length === 0) {
      const empty = document.createElement('div');
      empty.className = 'pm-empty';
      empty.innerHTML = `<img src="${mascot.idle}" alt="KET" style="height:84px;object-fit:contain;margin-bottom:10px;opacity:0.92;" /><div>${query ? t(lang, 'pmNotFound') : t(lang, 'pmEmpty')}</div>`;
      list.appendChild(empty);
      return;
    }

    for (const project of filtered) {
      const row = document.createElement('div');
      row.className = project.id === selectedId ? 'pm-row selected' : 'pm-row';

      const preview = document.createElement('div');
      preview.className = 'pm-preview';
      preview.textContent = project.mode === 'visual' ? 'VL' : 'JS';

      const info = document.createElement('div');
      info.className = 'pm-info';

      const name = document.createElement('div');
      name.className = 'pm-name';
      name.textContent = project.name;

      const meta = document.createElement('div');
      meta.className = 'pm-meta';

      const modeBadge = document.createElement('span');
      modeBadge.className = 'pm-badge';
      modeBadge.textContent = project.mode === 'visual' ? t(lang, 'modeVisual') : t(lang, 'modeCode');

      const dateSpan = document.createElement('span');
      dateSpan.textContent = `${t(lang, 'pmModified')}: ${formatDate(project.updatedAt)}`;

      meta.append(modeBadge, dateSpan);
      info.append(name, meta);

      const actions = document.createElement('div');
      actions.className = 'pm-row-actions';

      const openBtn = document.createElement('button');
      openBtn.className = 'btn';
      openBtn.type = 'button';
      openBtn.textContent = t(lang, 'pmOpen');
      openBtn.addEventListener('click', (event) => {
        event.stopPropagation();
        callbacks.onOpenProject(project);
      });

      const renameBtn = document.createElement('button');
      renameBtn.className = 'btn btn-icon';
      renameBtn.type = 'button';
      renameBtn.title = 'Переименовать проект';
      renameBtn.innerHTML = icons.edit;
      renameBtn.addEventListener('click', (event) => {
        event.stopPropagation();
        showPromptModal({
          title: 'Переименовать проект',
          label: 'Новое название',
          initialValue: project.name,
          confirmText: 'Сохранить',
          onConfirm: (newName) => {
            projects = renameProject(project.id, newName);
            renderList();
          },
        });
      });

      const deleteBtn = document.createElement('button');
      deleteBtn.className = 'btn btn-icon';
      deleteBtn.type = 'button';
      deleteBtn.title = 'Удалить проект';
      deleteBtn.innerHTML = icons.trash;
      deleteBtn.addEventListener('click', (event) => {
        event.stopPropagation();
        showConfirmModal({
          title: 'Удаление проекта',
          message: `Удалить проект «${project.name}» и все его файлы?`,
          confirmText: 'Удалить',
          danger: true,
          onConfirm: () => {
            void deleteProject(project.id).then((remaining) => {
              projects = remaining;
              if (selectedId === project.id) {
                selectedId = projects[0]?.id ?? null;
              }
              renderList();
            });
          },
        });
      });

      actions.append(openBtn, renameBtn, deleteBtn);

      row.addEventListener('click', () => {
        selectedId = project.id;
        renderList();
      });
      row.addEventListener('dblclick', () => callbacks.onOpenProject(project));

      row.append(preview, info, actions);
      list.appendChild(row);
    }
  };

  searchInput.addEventListener('input', () => {
    searchQuery = searchInput.value;
    renderList();
  });

  renderList();
  body.append(toolbar, list);
  screen.append(header, body);

  container.innerHTML = '';
  container.appendChild(screen);
}
