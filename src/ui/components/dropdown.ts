export interface DropdownItem {
  label?: string;
  shortcut?: string;
  separator?: boolean;
  danger?: boolean;
  disabled?: boolean;
  onClick?: () => void;
}

let activeMenu: HTMLElement | null = null;
let closeListener: ((e: MouseEvent) => void) | null = null;

export function closeActiveDropdown(): void {
  if (activeMenu) {
    activeMenu.remove();
    activeMenu = null;
  }
  if (closeListener) {
    document.removeEventListener('mousedown', closeListener);
    closeListener = null;
  }
}

export function openDropdown(anchor: HTMLElement, items: DropdownItem[]): void {
  const wasSame = activeMenu?.getAttribute('data-anchor') === anchor.textContent;
  closeActiveDropdown();
  if (wasSame) return;

  const menu = document.createElement('div');
  menu.className = 'dropdown-menu';
  menu.setAttribute('data-anchor', anchor.textContent ?? '');

  for (const item of items) {
    if (item.separator) {
      const sep = document.createElement('div');
      sep.className = 'dropdown-sep';
      menu.appendChild(sep);
      continue;
    }

    const btn = document.createElement('button');
    btn.type = 'button';
    btn.className = item.danger ? 'dropdown-item danger' : 'dropdown-item';
    btn.disabled = Boolean(item.disabled);
    btn.innerHTML = `<span>${item.label ?? ''}</span>${item.shortcut ? `<span class="dropdown-shortcut">${item.shortcut}</span>` : ''}`;
    btn.addEventListener('click', () => {
      closeActiveDropdown();
      item.onClick?.();
    });
    menu.appendChild(btn);
  }

  document.body.appendChild(menu);
  const rect = anchor.getBoundingClientRect();
  const menuW = menu.offsetWidth || 180;
  const left = Math.min(rect.left, window.innerWidth - menuW - 8);
  menu.style.left = `${Math.max(8, left)}px`;
  menu.style.top = `${rect.bottom + 4}px`;

  activeMenu = menu;
  closeListener = (event: MouseEvent) => {
    const target = event.target as Node;
    if (!menu.contains(target) && !anchor.contains(target)) {
      closeActiveDropdown();
    }
  };
  window.setTimeout(() => {
    if (closeListener) document.addEventListener('mousedown', closeListener);
  }, 0);
}
