const REPO_ISSUES_NEW = 'https://github.com/222igorivanovich-ops/KET-Engine/issues/new';

export function showFeedbackModal(): void {
  const backdrop = document.createElement('div');
  backdrop.className = 'modal-backdrop modal-animate-in';

  const modal = document.createElement('div');
  modal.className = 'modal';
  modal.style.maxWidth = '460px';

  const header = document.createElement('div');
  header.className = 'modal-header';
  header.textContent = 'Отправить отзыв / баг';

  const body = document.createElement('div');
  body.className = 'modal-body';

  const kindRow = document.createElement('div');
  kindRow.className = 'form-field';
  const kindLabel = document.createElement('label');
  kindLabel.className = 'form-label';
  kindLabel.textContent = 'Тип обращения';
  const kindSelect = document.createElement('select');
  kindSelect.className = 'select';
  kindSelect.innerHTML = `
    <option value="bug">Ошибка / Баг</option>
    <option value="question">Вопрос</option>
    <option value="enhancement">Идея / Улучшение</option>
  `;
  kindRow.append(kindLabel, kindSelect);

  const titleRow = document.createElement('div');
  titleRow.className = 'form-field';
  const titleLabel = document.createElement('label');
  titleLabel.className = 'form-label';
  titleLabel.textContent = 'Краткий заголовок';
  const titleInput = document.createElement('input');
  titleInput.className = 'input';
  titleInput.type = 'text';
  titleInput.placeholder = 'Например: Не работает прыжок в шаблоне';
  titleRow.append(titleLabel, titleInput);

  const msgRow = document.createElement('div');
  msgRow.className = 'form-field';
  const msgLabel = document.createElement('label');
  msgLabel.className = 'form-label';
  msgLabel.textContent = 'Описание';
  const msgInput = document.createElement('textarea');
  msgInput.className = 'input';
  msgInput.style.cssText = 'height:110px;padding:8px;resize:vertical;font-family:inherit;';
  msgInput.placeholder = 'Опишите проблему, вопрос или идею...';
  msgRow.append(msgLabel, msgInput);

  const hint = document.createElement('div');
  hint.style.cssText = 'font-size:11px;color:var(--text-muted);';
  hint.textContent = 'Откроется страница GitHub Issues с уже заполненным текстом — останется нажать «Submit new issue».';

  body.append(kindRow, titleRow, msgRow, hint);

  const footer = document.createElement('div');
  footer.className = 'modal-footer';
  const cancelBtn = document.createElement('button');
  cancelBtn.className = 'btn';
  cancelBtn.type = 'button';
  cancelBtn.textContent = 'Отмена';

  const sendBtn = document.createElement('a');
  sendBtn.className = 'btn btn-primary';
  sendBtn.target = '_blank';
  sendBtn.rel = 'noopener noreferrer';
  sendBtn.textContent = 'Отправить на GitHub';
  sendBtn.style.textDecoration = 'none';

  const updateHref = () => {
    const title = titleInput.value.trim() || 'Feedback from KET Engine';
    const text = msgInput.value.trim();
    const label = kindSelect.value;
    const params = new URLSearchParams({
      title,
      body: text || '(без описания)',
      labels: label,
    });
    sendBtn.href = `${REPO_ISSUES_NEW}?${params.toString()}`;
  };
  updateHref();

  kindSelect.addEventListener('change', updateHref);
  titleInput.addEventListener('input', updateHref);
  msgInput.addEventListener('input', updateHref);

  const close = () => backdrop.remove();
  cancelBtn.addEventListener('click', close);
  backdrop.addEventListener('click', (e) => {
    if (e.target === backdrop) close();
  });

  sendBtn.addEventListener('click', () => {
    updateHref();
    window.setTimeout(close, 150);
  });

  footer.append(cancelBtn, sendBtn);
  modal.append(header, body, footer);
  backdrop.appendChild(modal);
  document.body.appendChild(backdrop);
  titleInput.focus();
}
