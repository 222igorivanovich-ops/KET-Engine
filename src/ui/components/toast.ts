let activeToast: HTMLElement | null = null;
let hideTimer: number | null = null;

export function showToast(message: string, durationMs = 3200): void {
  if (activeToast) {
    activeToast.remove();
    activeToast = null;
  }
  if (hideTimer !== null) {
    window.clearTimeout(hideTimer);
    hideTimer = null;
  }

  const el = document.createElement('div');
  el.className = 'ket-toast';
  el.setAttribute('role', 'status');
  el.textContent = message;
  document.body.appendChild(el);
  activeToast = el;

  requestAnimationFrame(() => el.classList.add('visible'));

  hideTimer = window.setTimeout(() => {
    el.classList.remove('visible');
    window.setTimeout(() => {
      if (activeToast === el) {
        el.remove();
        activeToast = null;
      }
    }, 200);
  }, durationMs);
}
