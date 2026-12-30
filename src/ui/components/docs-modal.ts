import { mascot } from '../../core/mascot';

export function showDocsModal(): void {
  const backdrop = document.createElement('div');
  backdrop.className = 'modal-backdrop modal-animate-in';

  const modal = document.createElement('div');
  modal.className = 'modal';
  modal.style.maxWidth = '620px';

  const header = document.createElement('div');
  header.className = 'modal-header';
  header.textContent = 'Документация KET Engine v3.0.0-dev';

  const body = document.createElement('div');
  body.className = 'modal-body';
  body.style.cssText = 'max-height:66vh;overflow-y:auto;gap:12px;font-size:13px;';
  body.innerHTML = `
    <div style="display:flex;align-items:center;gap:12px;padding:8px;background:var(--bg-surface);border:1px solid var(--border-color);border-radius:4px;">
      <img src="${mascot.help}" alt="KET" style="width:56px;height:56px;object-fit:contain;flex-shrink:0;" />
      <div>
        <div style="font-weight:700;color:var(--text-primary);margin-bottom:2px;">Быстрый старт</div>
        <div style="font-size:12px;color:var(--text-secondary);">Создайте пустой проект или выберите заготовку «Платформер», добавляйте узлы кнопкой «+» и запускайте игру клавишей <b>F5</b>.</div>
      </div>
    </div>
    <div>
      <div style="font-weight:600;color:var(--text-primary);margin-bottom:4px;">1. Сцены и вкладки</div>
      <div style="font-size:12px;color:var(--text-secondary);">Над вьюпортом находятся вкладки открытых сцен (<code>.ketscene</code>). Нажмите <b>+</b>, чтобы создать новую сцену. Несохранённые изменения отмечаются звёздочкой <code>*</code>.</div>
    </div>
    <div>
      <div style="font-weight:600;color:var(--text-primary);margin-bottom:4px;">2. Управление сценой и горячие клавиши</div>
      <div style="font-size:12px;color:var(--text-secondary);line-height:1.6;">
        <b>Ctrl+S</b> — сохранить сцену &nbsp;·&nbsp; <b>Ctrl+Z / Ctrl+Y</b> — отмена и повтор<br/>
        <b>Ctrl+D</b> — дублировать узел &nbsp;·&nbsp; <b>Delete</b> — удалить узел<br/>
        <b>F5</b> — запуск / остановка игры &nbsp;·&nbsp; <b>Колесо</b> — масштаб<br/>
        <b>ПКМ / СКМ / Alt+ЛКМ</b> — панорамирование камеры редактора
      </div>
    </div>
    <div>
      <div style="font-weight:600;color:var(--text-primary);margin-bottom:4px;">3. Visual Logic и Code Editor</div>
      <div style="font-size:12px;color:var(--text-secondary);">Создайте файл <code>.ketlogic</code> или <code>.js</code> в панели «Файлы» и привяжите его к узлу в Инспекторе (секция «Поведение»). В JS-скриптах доступны: <code>node</code>, <code>scene</code>, <code>input.isDown(key)</code>, <code>log(msg)</code>, функции <code>onStart()</code> и <code>onUpdate(dt)</code>.</div>
    </div>
    <div>
      <div style="font-weight:600;color:var(--text-primary);margin-bottom:4px;">4. TileMap, Physics 2D, Камера и Анимация</div>
      <div style="font-size:12px;color:var(--text-secondary);">Используйте вкладку <b>TileMap</b> для рисования уровней кистью/ластиком со слоями и коллизиями. В <b>Инспекторе</b> настраиваются коллайдеры (Box/Circle), трение, упругость, гравитация, следование и границы <b>Camera2D</b>.</div>
    </div>
    <div>
      <div style="font-weight:600;color:var(--text-primary);margin-bottom:4px;">5. Экспорт и резервные копии</div>
      <div style="font-size:12px;color:var(--text-secondary);">В меню <b>Проект → Экспорт в HTML5</b> игра сохраняется в один автономный <code>.html</code> файл. Там же можно сохранить полную резервную копию проекта (<code>.ketbak.json</code>).</div>
    </div>
    <div>
      <div style="font-weight:600;color:var(--text-primary);margin-bottom:4px;">6. Как собрать игру для Android (APK / Google Play AAB)</div>
      <div style="font-size:12px;color:var(--text-secondary);line-height:1.55;">
        1. Выполните <b>Проект → Экспорт в HTML5 (.html)</b>.<br/>
        2. Выполните <b>Проект → Android APK / AAB (WebView)</b> — скачается пакет с готовым Gradle/AndroidX-проектом (<code>targetSdk 36</code>).<br/>
        3. Поместите экспортированный HTML-файл в <code>app/src/main/assets/index.html</code>.<br/>
        4. Откройте проект в <b>Android Studio</b> и выполните: <code>./gradlew assembleDebug</code> (для APK) или <code>./gradlew bundleRelease</code> (для Google Play AAB).
      </div>
    </div>
  `;

  const footer = document.createElement('div');
  footer.className = 'modal-footer';
  const closeBtn = document.createElement('button');
  closeBtn.className = 'btn btn-primary';
  closeBtn.type = 'button';
  closeBtn.textContent = 'Закрыть';
  const close = () => backdrop.remove();
  closeBtn.addEventListener('click', close);
  backdrop.addEventListener('click', (e) => {
    if (e.target === backdrop) close();
  });
  footer.appendChild(closeBtn);

  modal.append(header, body, footer);
  backdrop.appendChild(modal);
  document.body.appendChild(backdrop);
}
