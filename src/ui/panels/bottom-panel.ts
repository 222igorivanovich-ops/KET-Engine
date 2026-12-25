import { t } from '../../core/i18n';
import { icons } from '../../core/icons';
import { mascot } from '../../core/mascot';
import { loadSettings } from '../../core/settings';
import type { BottomTab, LogEntry } from '../../core/types';

export function renderBottomPanel(): {
  element: HTMLElement;
  addLog: (channel: BottomTab, level: LogEntry['level'], message: string) => void;
} {
  let activeTab: BottomTab = 'console';
  const logs: LogEntry[] = [];

  const panel = document.createElement('section');
  panel.className = 'panel panel-bottom';

  const header = document.createElement('div');
  header.className = 'viewport-tabs';

  const tabs = document.createElement('div');
  tabs.className = 'tab-bar';

  const lang = loadSettings().language;
  const tabDefs: Array<{ id: BottomTab; label: string }> = [
    { id: 'console', label: t(lang, 'panelConsole') },
    { id: 'output', label: t(lang, 'panelOutput') },
    { id: 'debug', label: t(lang, 'panelDebug') },
  ];

  const tabBtns = new Map<BottomTab, HTMLButtonElement>();
  for (const def of tabDefs) {
    const btn = document.createElement('button');
    btn.className = def.id === activeTab ? 'tab-btn active' : 'tab-btn';
    btn.type = 'button';
    btn.textContent = def.label;
    btn.addEventListener('click', () => {
      activeTab = def.id;
      tabBtns.forEach((b, id) => b.classList.toggle('active', id === activeTab));
      renderLogs();
    });
    tabBtns.set(def.id, btn);
    tabs.appendChild(btn);
  }

  const clearBtn = document.createElement('button');
  clearBtn.className = 'btn-icon';
  clearBtn.type = 'button';
  clearBtn.title = 'Очистить';
  clearBtn.innerHTML = icons.clear;
  clearBtn.addEventListener('click', () => {
    for (let i = logs.length - 1; i >= 0; i -= 1) {
      if (logs[i].channel === activeTab) logs.splice(i, 1);
    }
    renderLogs();
  });

  header.append(tabs, clearBtn);

  const output = document.createElement('div');
  output.className = 'console-output';

  const renderLogs = () => {
    output.innerHTML = '';
    const filtered = logs.filter((entry) => entry.channel === activeTab);
    if (filtered.length === 0) {
      const empty = document.createElement('div');
      empty.className = 'log-line';
      empty.textContent = t(loadSettings().language, 'consoleEmpty');
      output.appendChild(empty);
      return;
    }
    for (const entry of filtered) {
      const line = document.createElement('div');
      line.className = `log-line log-level-${entry.level}`;
      if (entry.level === 'error') {
        const errCat = document.createElement('img');
        errCat.src = mascot.error;
        errCat.alt = 'error';
        errCat.style.cssText = 'width:18px;height:18px;object-fit:contain;flex-shrink:0;';
        line.appendChild(errCat);
      }
      const time = document.createElement('span');
      time.className = 'log-time';
      time.textContent = entry.time;
      const msg = document.createElement('span');
      msg.textContent = entry.message;
      line.append(time, msg);
      output.appendChild(line);
    }
    output.scrollTop = output.scrollHeight;
  };

  const addLog = (channel: BottomTab, level: LogEntry['level'], message: string) => {
    const time = new Date().toLocaleTimeString('ru-RU', { hour12: false });
    logs.push({
      id: `${Date.now()}_${Math.random()}`,
      time,
      level,
      channel,
      message,
    });
    if (channel === activeTab) {
      renderLogs();
    }
  };

  panel.append(header, output);
  renderLogs();

  return { element: panel, addLog };
}
