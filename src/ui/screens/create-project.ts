import { t } from '../../core/i18n';
import { icons } from '../../core/icons';
import { loadSettings } from '../../core/settings';
import { createProject } from '../../core/storage';
import type { ProjectLogicMode, ProjectRecord, ProjectTemplate } from '../../core/types';
import { inferKindFromName, readFileAsDataUrl, readFileAsText } from '../../core/vfs';
import { showSettingsModal } from '../components/settings-modal';

export interface CreateProjectCallbacks {
  onCreated: (project: ProjectRecord) => void;
  onCancel: () => void;
}

export function renderCreateProject(container: HTMLElement, callbacks: CreateProjectCallbacks): void {
  const lang = loadSettings().language;
  let mode: ProjectLogicMode = 'visual';
  let template: ProjectTemplate = 'empty';
  let selectedFiles: File[] = [];

  const screen = document.createElement('div');
  screen.className = 'pm-screen';

  const header = document.createElement('header');
  header.className = 'pm-header';

  const brand = document.createElement('div');
  brand.className = 'pm-brand';
  brand.innerHTML = `<span>KET Engine</span><span class="pm-version">Новый проект</span>`;

  const settingsBtn = document.createElement('button');
  settingsBtn.className = 'btn';
  settingsBtn.type = 'button';
  settingsBtn.innerHTML = `${icons.settings}<span>Настройки</span>`;
  settingsBtn.addEventListener('click', () => showSettingsModal());

  header.append(brand, settingsBtn);

  const main = document.createElement('main');
  main.className = 'create-screen';

  const form = document.createElement('form');
  form.className = 'create-form';

  const formHeader = document.createElement('div');
  formHeader.className = 'create-form-header';
  formHeader.textContent = 'Создание проекта';

  const formBody = document.createElement('div');
  formBody.className = 'create-form-body';

  const nameField = document.createElement('div');
  nameField.className = 'form-field';
  const nameLabel = document.createElement('label');
  nameLabel.className = 'form-label';
  nameLabel.textContent = 'Название проекта';
  const nameInput = document.createElement('input');
  nameInput.className = 'input';
  nameInput.type = 'text';
  nameInput.placeholder = 'Например: Платформер 2D';
  nameInput.value = 'Новый проект';
  nameInput.required = true;
  nameField.append(nameLabel, nameInput);

  // Папка проекта
  const folderField = document.createElement('div');
  folderField.className = 'form-field';
  const folderLabel = document.createElement('label');
  folderLabel.className = 'form-label';
  folderLabel.textContent = 'Папка проекта';

  const folderRow = document.createElement('div');
  folderRow.style.cssText = 'display:flex;gap:8px;align-items:center;';
  const folderInput = document.createElement('input');
  folderInput.className = 'input';
  folderInput.type = 'text';
  folderInput.placeholder = '~/KET-Projects/Новый проект';
  folderInput.value = '~/KET-Projects/Новый проект';

  const folderPicker = document.createElement('input');
  folderPicker.type = 'file';
  folderPicker.setAttribute('webkitdirectory', '');
  folderPicker.setAttribute('directory', '');
  folderPicker.style.display = 'none';

  const folderBtn = document.createElement('button');
  folderBtn.type = 'button';
  folderBtn.className = 'btn';
  folderBtn.style.flexShrink = '0';
  folderBtn.innerHTML = `${icons.folder}<span>Обзор</span>`;
  folderBtn.addEventListener('click', () => folderPicker.click());

  folderPicker.addEventListener('change', () => {
    const first = folderPicker.files?.[0];
    if (first && 'webkitRelativePath' in first && first.webkitRelativePath) {
      const topDir = first.webkitRelativePath.split('/')[0];
      folderInput.value = topDir;
    }
  });

  nameInput.addEventListener('input', () => {
    if (folderInput.value.startsWith('~/KET-Projects/')) {
      const safeName = nameInput.value.trim() || 'Новый проект';
      folderInput.value = `~/KET-Projects/${safeName}`;
    }
  });

  folderRow.append(folderInput, folderBtn, folderPicker);
  folderField.append(folderLabel, folderRow);

  const modeField = document.createElement('div');
  modeField.className = 'form-field';
  const modeLabel = document.createElement('span');
  modeLabel.className = 'form-label';
  modeLabel.textContent = 'Режим разработки';

  const modeGrid = document.createElement('div');
  modeGrid.className = 'mode-grid';

  const visualOption = document.createElement('button');
  visualOption.type = 'button';
  visualOption.className = 'mode-option selected';
  visualOption.innerHTML = `<span class="mode-option-title">Визуальная логика</span><span class="mode-option-desc">Создание логики из блоков и связей без написания кода.</span>`;

  const codeOption = document.createElement('button');
  codeOption.type = 'button';
  codeOption.className = 'mode-option';
  codeOption.innerHTML = `<span class="mode-option-title">Редактор кода</span><span class="mode-option-desc">Сценарии на JavaScript/TypeScript с прямым доступом к API.</span>`;

  const syncModeUI = () => {
    visualOption.classList.toggle('selected', mode === 'visual');
    codeOption.classList.toggle('selected', mode === 'code');
  };

  visualOption.addEventListener('click', () => {
    mode = 'visual';
    syncModeUI();
  });
  codeOption.addEventListener('click', () => {
    mode = 'code';
    syncModeUI();
  });

  modeGrid.append(visualOption, codeOption);
  modeField.append(modeLabel, modeGrid);

  // Шаблон проекта (пустой по умолчанию / готовые заготовки отдельно)
  const templateField = document.createElement('div');
  templateField.className = 'form-field';
  const templateLabel = document.createElement('span');
  templateLabel.className = 'form-label';
  templateLabel.textContent = 'Шаблон проекта';

  const templateGrid = document.createElement('div');
  templateGrid.className = 'mode-grid';
  templateGrid.style.gridTemplateColumns = 'repeat(3, 1fr)';

  const emptyTpl = document.createElement('button');
  emptyTpl.type = 'button';
  emptyTpl.className = 'mode-option selected';
  emptyTpl.innerHTML = `<span class="mode-option-title">${t(lang, 'tplEmpty')}</span><span class="mode-option-desc">${t(lang, 'tplEmptyDesc')}</span>`;

  const demoTpl = document.createElement('button');
  demoTpl.type = 'button';
  demoTpl.className = 'mode-option';
  demoTpl.innerHTML = `<span class="mode-option-title">${t(lang, 'tplDemo')}</span><span class="mode-option-desc">${t(lang, 'tplDemoDesc')}</span>`;

  const topDownTpl = document.createElement('button');
  topDownTpl.type = 'button';
  topDownTpl.className = 'mode-option';
  topDownTpl.innerHTML = `<span class="mode-option-title">Top-Down</span><span class="mode-option-desc">WASD, стены, камера и триггер цели.</span>`;

  const syncTplUI = () => {
    emptyTpl.classList.toggle('selected', template === 'empty');
    demoTpl.classList.toggle('selected', template === 'demo');
    topDownTpl.classList.toggle('selected', template === 'topdown');
  };
  emptyTpl.addEventListener('click', () => {
    template = 'empty';
    syncTplUI();
  });
  demoTpl.addEventListener('click', () => {
    template = 'demo';
    syncTplUI();
  });
  topDownTpl.addEventListener('click', () => {
    template = 'topdown';
    syncTplUI();
  });

  templateGrid.append(emptyTpl, demoTpl, topDownTpl);
  templateField.append(templateLabel, templateGrid);

  const importField = document.createElement('div');
  importField.className = 'form-field';
  const importLabel = document.createElement('span');
  importLabel.className = 'form-label';
  importLabel.textContent = 'Импорт ресурсов (необязательно)';

  const importBox = document.createElement('div');
  importBox.className = 'import-box';

  const importHint = document.createElement('span');
  importHint.className = 'form-hint';
  importHint.textContent = 'Спрайты, изображения, аудио или JSON';

  const fileInput = document.createElement('input');
  fileInput.type = 'file';
  fileInput.multiple = true;
  fileInput.style.display = 'none';

  const importBtn = document.createElement('button');
  importBtn.type = 'button';
  importBtn.className = 'btn';
  importBtn.innerHTML = `${icons.folder}<span>Выбрать файлы</span>`;
  importBtn.addEventListener('click', () => fileInput.click());

  const fileList = document.createElement('div');
  fileList.className = 'import-files';

  fileInput.addEventListener('change', () => {
    selectedFiles = fileInput.files ? Array.from(fileInput.files) : [];
    fileList.innerHTML = '';
    for (const file of selectedFiles) {
      const item = document.createElement('div');
      item.textContent = `• ${file.name}`;
      fileList.appendChild(item);
    }
  });

  importBox.append(importHint, importBtn, fileInput);
  importField.append(importLabel, importBox, fileList);

  formBody.append(nameField, folderField, modeField, templateField, importField);

  const footer = document.createElement('div');
  footer.className = 'create-form-footer';

  const cancelBtn = document.createElement('button');
  cancelBtn.type = 'button';
  cancelBtn.className = 'btn';
  cancelBtn.textContent = 'Отмена';
  cancelBtn.addEventListener('click', callbacks.onCancel);

  const submitBtn = document.createElement('button');
  submitBtn.type = 'submit';
  submitBtn.className = 'btn btn-primary';
  submitBtn.textContent = 'Создать';

  footer.append(cancelBtn, submitBtn);

  form.addEventListener('submit', (event) => {
    event.preventDefault();
    const projectName = nameInput.value.trim();
    if (!projectName) {
      nameInput.focus();
      return;
    }
    submitBtn.disabled = true;
    submitBtn.textContent = 'Создание...';

    void (async () => {
      const imported: Array<{ name: string; content: string; kind: 'image' | 'audio' | 'config'; mimeType?: string }> = [];
      for (const file of selectedFiles) {
        const inferred = inferKindFromName(file.name);
        if (inferred === 'image' || inferred === 'audio') {
          const content = await readFileAsDataUrl(file);
          imported.push({ name: file.name, content, kind: inferred, mimeType: file.type });
        } else {
          const content = await readFileAsText(file);
          imported.push({ name: file.name, content, kind: 'config', mimeType: file.type });
        }
      }
      const created = await createProject(projectName, mode, imported, template, folderInput.value);
      callbacks.onCreated(created);
    })();
  });

  form.append(formHeader, formBody, footer);
  main.appendChild(form);
  screen.append(header, main);

  container.innerHTML = '';
  container.appendChild(screen);
  nameInput.focus();
  nameInput.select();
}
