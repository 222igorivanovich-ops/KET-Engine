export interface ConfirmModalOptions {
  title: string;
  message: string;
  confirmText: string;
  cancelText?: string;
  danger?: boolean;
  onConfirm: () => void;
}

export function showConfirmModal(options: ConfirmModalOptions): void {
  const backdrop = document.createElement('div');
  backdrop.className = 'modal-backdrop';

  const modal = document.createElement('div');
  modal.className = 'modal';

  const header = document.createElement('div');
  header.className = 'modal-header';
  header.textContent = options.title;

  const body = document.createElement('div');
  body.className = 'modal-body';
  const text = document.createElement('p');
  text.style.margin = '0';
  text.textContent = options.message;
  body.appendChild(text);

  const footer = document.createElement('div');
  footer.className = 'modal-footer';

  const cancelBtn = document.createElement('button');
  cancelBtn.className = 'btn';
  cancelBtn.type = 'button';
  cancelBtn.textContent = options.cancelText ?? 'Отмена';

  const confirmBtn = document.createElement('button');
  confirmBtn.className = options.danger ? 'btn btn-danger' : 'btn btn-primary';
  confirmBtn.type = 'button';
  confirmBtn.textContent = options.confirmText;

  const close = () => backdrop.remove();

  cancelBtn.addEventListener('click', close);
  confirmBtn.addEventListener('click', () => {
    close();
    options.onConfirm();
  });
  backdrop.addEventListener('click', (event) => {
    if (event.target === backdrop) close();
  });

  footer.append(cancelBtn, confirmBtn);
  modal.append(header, body, footer);
  backdrop.appendChild(modal);
  document.body.appendChild(backdrop);
  confirmBtn.focus();
}

export interface PromptModalOptions {
  title: string;
  label: string;
  initialValue: string;
  confirmText: string;
  onConfirm: (value: string) => void;
}

export function showPromptModal(options: PromptModalOptions): void {
  const backdrop = document.createElement('div');
  backdrop.className = 'modal-backdrop';

  const modal = document.createElement('div');
  modal.className = 'modal';

  const header = document.createElement('div');
  header.className = 'modal-header';
  header.textContent = options.title;

  const body = document.createElement('div');
  body.className = 'modal-body';

  const field = document.createElement('div');
  field.className = 'form-field';
  const label = document.createElement('label');
  label.className = 'form-label';
  label.textContent = options.label;
  const input = document.createElement('input');
  input.className = 'input';
  input.type = 'text';
  input.value = options.initialValue;
  field.append(label, input);
  body.appendChild(field);

  const footer = document.createElement('div');
  footer.className = 'modal-footer';

  const cancelBtn = document.createElement('button');
  cancelBtn.className = 'btn';
  cancelBtn.type = 'button';
  cancelBtn.textContent = 'Отмена';

  const confirmBtn = document.createElement('button');
  confirmBtn.className = 'btn btn-primary';
  confirmBtn.type = 'button';
  confirmBtn.textContent = options.confirmText;

  const close = () => backdrop.remove();
  const submit = () => {
    const value = input.value.trim();
    if (!value) return;
    close();
    options.onConfirm(value);
  };

  cancelBtn.addEventListener('click', close);
  confirmBtn.addEventListener('click', submit);
  input.addEventListener('keydown', (event) => {
    if (event.key === 'Enter') submit();
    if (event.key === 'Escape') close();
  });
  backdrop.addEventListener('click', (event) => {
    if (event.target === backdrop) close();
  });

  footer.append(cancelBtn, confirmBtn);
  modal.append(header, body, footer);
  backdrop.appendChild(modal);
  document.body.appendChild(backdrop);
  input.focus();
  input.select();
}
