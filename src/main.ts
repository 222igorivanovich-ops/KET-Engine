import './styles/tokens.css';
import './styles/base.css';
import './styles/project-manager.css';
import './styles/editor.css';
import './styles/workspaces.css';

import { applySettings, loadSettings } from './core/settings';
import { watchSystemTheme } from './core/theme';
import type { ProjectRecord } from './core/types';
import { renderCreateProject } from './ui/screens/create-project';
import { renderEditor } from './ui/screens/editor';
import { renderProjectManager } from './ui/screens/project-manager';

const root = document.getElementById('app');
if (!root) {
  throw new Error('Не найден корневой элемент #app');
}

applySettings(loadSettings());
watchSystemTheme(() => {
  // CSS-переменные переключаются автоматически через data-theme
});

let cleanupCurrentScreen: (() => void) | null = null;

function mount(teardown?: () => void): void {
  if (cleanupCurrentScreen) {
    cleanupCurrentScreen();
    cleanupCurrentScreen = null;
  }
  if (teardown) {
    cleanupCurrentScreen = teardown;
  }
}

function showProjectManager(): void {
  mount();
  renderProjectManager(root!, {
    onOpenProject: (project) => showEditor(project),
    onCreateProject: () => showCreateProject(),
  });
}

function showCreateProject(): void {
  mount();
  renderCreateProject(root!, {
    onCreated: (project) => showEditor(project),
    onCancel: () => showProjectManager(),
  });
}

function showEditor(project: ProjectRecord): void {
  mount();
  const destroy = renderEditor(root!, project, {
    onBackToProjects: () => showProjectManager(),
  });
  mount(destroy);
}

showProjectManager();
