import { canReparent } from '../../core/scene-graph';
import { t } from '../../core/i18n';
import { icons } from '../../core/icons';
import { loadSettings } from '../../core/settings';
import type { SceneNode, VfsEntry } from '../../core/types';

export interface InspectorOptions {
  onNodeChange: (node: SceneNode) => void;
  onDuplicateNode: (nodeId: string) => void;
  onDeleteNode: (nodeId: string) => void;
}

export function renderInspector(options: InspectorOptions): {
  element: HTMLElement;
  update: (node: SceneNode | null, entries: VfsEntry[], allNodes?: SceneNode[]) => void;
} {
  const panel = document.createElement('aside');
  panel.className = 'panel panel-right';

  const header = document.createElement('div');
  header.className = 'panel-header';
  header.textContent = t(loadSettings().language, 'panelInspector');

  const body = document.createElement('div');
  body.className = 'panel-body';
  body.style.padding = '0';

  panel.append(header, body);

  const makeRow = (labelText: string, control: HTMLElement) => {
    const row = document.createElement('div');
    row.className = 'inspector-row';
    const label = document.createElement('span');
    label.textContent = labelText;
    row.append(label, control);
    return row;
  };

  const makeNumber = (val: number, step: string, onChange: (n: number) => void) => {
    const input = document.createElement('input');
    input.className = 'input input-sm';
    input.type = 'number';
    input.step = step;
    input.value = String(Number.isFinite(val) ? Number(val.toFixed(2)) : 0);
    input.addEventListener('input', () => {
      const n = Number(input.value);
      if (!Number.isNaN(n)) onChange(n);
    });
    return input;
  };

  const makeColor = (val: string, onChange: (hex: string) => void) => {
    const wrap = document.createElement('div');
    wrap.className = 'inspector-color-wrap';
    const picker = document.createElement('input');
    picker.type = 'color';
    picker.className = 'inspector-color';
    picker.value = /^#[0-9a-fA-F]{6}$/.test(val) ? val : '#f97316';
    const text = document.createElement('input');
    text.className = 'input input-sm';
    text.value = picker.value;
    picker.addEventListener('input', () => {
      text.value = picker.value;
      onChange(picker.value);
    });
    text.addEventListener('change', () => {
      if (/^#[0-9a-fA-F]{6}$/.test(text.value.trim())) {
        picker.value = text.value.trim();
        onChange(picker.value);
      }
    });
    wrap.append(picker, text);
    return wrap;
  };

  const makeVec2 = (vec: { x: number; y: number }, step: string, onChange: () => void) => {
    const wrap = document.createElement('div');
    wrap.className = 'inspector-vec2';
    const axisField = (axis: 'x' | 'y') => {
      const f = document.createElement('div');
      f.className = 'inspector-vec-field';
      const tag = document.createElement('span');
      tag.className = 'inspector-axis';
      tag.textContent = axis.toUpperCase();
      const input = makeNumber(vec[axis], step, (n) => {
        vec[axis] = n;
        onChange();
      });
      f.append(tag, input);
      return f;
    };
    wrap.append(axisField('x'), axisField('y'));
    return wrap;
  };

  const update = (node: SceneNode | null, entries: VfsEntry[], allNodes: SceneNode[] = []) => {
    body.innerHTML = '';
    if (!node) {
      const empty = document.createElement('div');
      empty.className = 'inspector-empty';
      empty.textContent = t(loadSettings().language, 'inspectorEmpty');
      body.appendChild(empty);
      return;
    }

    const emit = () => options.onNodeChange(node);

    // Секция 1: Узел
    const general = document.createElement('div');
    general.className = 'inspector-section';
    general.innerHTML = `<div class="inspector-section-title">Узел</div>`;

    const nameInput = document.createElement('input');
    nameInput.className = 'input input-sm';
    nameInput.value = node.name;
    nameInput.addEventListener('input', () => {
      node.name = nameInput.value;
      emit();
    });

    const typeBadge = document.createElement('span');
    typeBadge.style.cssText = 'color:var(--text-primary);font-family:var(--font-mono)';
    typeBadge.textContent = node.type;

    const visCheck = document.createElement('input');
    visCheck.type = 'checkbox';
    visCheck.checked = node.visible;
    visCheck.style.justifySelf = 'start';
    visCheck.addEventListener('change', () => {
      node.visible = visCheck.checked;
      emit();
    });

    general.append(makeRow('Имя', nameInput), makeRow('Тип', typeBadge), makeRow('Видимость', visCheck));

    if (node.parentId !== null && allNodes.length > 1) {
      const parentSel = document.createElement('select');
      parentSel.className = 'select input-sm';
      for (const candidate of allNodes) {
        if (!canReparent(node, candidate.id, allNodes)) continue;
        const opt = document.createElement('option');
        opt.value = candidate.id;
        opt.textContent = candidate.name;
        parentSel.appendChild(opt);
      }
      parentSel.value = node.parentId;
      parentSel.addEventListener('change', () => {
        node.parentId = parentSel.value;
        emit();
      });
      general.append(makeRow('Родитель', parentSel));
    }

    if (node.parentId !== null) {
      const btnRow = document.createElement('div');
      btnRow.className = 'inspector-btn-row';
      const dupBtn = document.createElement('button');
      dupBtn.type = 'button';
      dupBtn.className = 'btn';
      dupBtn.innerHTML = `${icons.copy}<span>Копия</span>`;
      dupBtn.addEventListener('click', () => options.onDuplicateNode(node.id));
      const delBtn = document.createElement('button');
      delBtn.type = 'button';
      delBtn.className = 'btn btn-danger';
      delBtn.innerHTML = `${icons.trash}<span>Удалить</span>`;
      delBtn.addEventListener('click', () => options.onDeleteNode(node.id));
      btnRow.append(dupBtn, delBtn);
      general.appendChild(btnRow);
    }

    // Секция 2: Трансформация
    const transform = document.createElement('div');
    transform.className = 'inspector-section';
    transform.innerHTML = `<div class="inspector-section-title">Трансформация</div>`;
    transform.append(
      makeRow('Позиция', makeVec2(node.position, '1', emit)),
      makeRow('Масштаб', makeVec2(node.scale, '0.1', emit)),
      makeRow(
        'Поворот (°)',
        makeNumber(node.rotation, '1', (n) => {
          node.rotation = n;
          emit();
        }),
      ),
      makeRow(
        'Прозрачность',
        makeNumber(node.props.opacity ?? 1, '0.05', (n) => {
          node.props.opacity = Math.max(0, Math.min(1, n));
          emit();
        }),
      ),
      makeRow(
        'Слой (Z)',
        makeNumber(node.props.zIndex ?? 0, '1', (n) => {
          node.props.zIndex = Math.round(n);
          emit();
        }),
      ),
    );

    body.append(general, transform);

    // Секция 3: Специфические свойства узла
    const propsSec = document.createElement('div');
    propsSec.className = 'inspector-section';
    propsSec.innerHTML = `<div class="inspector-section-title">Свойства · ${node.type}</div>`;
    let hasSpecific = false;

    const addSizeRows = () => {
      hasSpecific = true;
      propsSec.append(
        makeRow(
          'Ширина',
          makeNumber(node.props.width ?? 64, '2', (n) => {
            node.props.width = Math.max(4, n);
            emit();
          }),
        ),
        makeRow(
          'Высота',
          makeNumber(node.props.height ?? 64, '2', (n) => {
            node.props.height = Math.max(4, n);
            emit();
          }),
        ),
      );
    };

    if (
      node.type === 'Sprite2D' ||
      node.type === 'AnimatedSprite2D'
    ) {
      addSizeRows();
      const images = entries.filter((e) => e.kind === 'image');
      const texSelect = document.createElement('select');
      texSelect.className = 'select input-sm';
      texSelect.innerHTML = `<option value="">(Цветной прямоугольник)</option>`;
      for (const img of images) {
        const opt = document.createElement('option');
        opt.value = img.path;
        opt.textContent = img.name;
        texSelect.appendChild(opt);
      }
      texSelect.value = node.props.texturePath ?? '';
      texSelect.addEventListener('change', () => {
        node.props.texturePath = texSelect.value || undefined;
        emit();
      });
      propsSec.append(
        makeRow('Текстура', texSelect),
        makeRow(
          'Цвет',
          makeColor(node.props.color ?? '#f97316', (hex) => {
            node.props.color = hex;
            emit();
          }),
        ),
      );
      if (node.type === 'AnimatedSprite2D') {
        propsSec.append(
          makeRow(
            'Кадров/сек',
            makeNumber(node.props.spriteFps ?? 8, '1', (n) => {
              node.props.spriteFps = Math.max(1, n);
              emit();
            }),
          ),
        );
        if (images.length > 0) {
          const framesWrap = document.createElement('div');
          framesWrap.style.cssText = 'display:flex;flex-direction:column;gap:3px;font-size:11px;color:var(--text-secondary);';
          const selectedFrames = new Set(node.props.spriteFrames ?? []);
          for (const img of images) {
            const lbl = document.createElement('label');
            lbl.style.cssText = 'display:flex;align-items:center;gap:6px;cursor:pointer;';
            const cb = document.createElement('input');
            cb.type = 'checkbox';
            cb.checked = selectedFrames.has(img.path);
            cb.addEventListener('change', () => {
              if (cb.checked) selectedFrames.add(img.path);
              else selectedFrames.delete(img.path);
              node.props.spriteFrames = Array.from(selectedFrames);
              emit();
            });
            lbl.append(cb, img.name);
            framesWrap.appendChild(lbl);
          }
          propsSec.append(makeRow('Кадры', framesWrap));
        }
      }
    } else if (node.type === 'Label' || node.type === 'Button') {
      hasSpecific = true;
      const textInput = document.createElement('input');
      textInput.className = 'input input-sm';
      textInput.value = node.props.text ?? '';
      textInput.addEventListener('input', () => {
        node.props.text = textInput.value;
        emit();
      });
      propsSec.append(
        makeRow('Текст', textInput),
        makeRow(
          'Шрифт (px)',
          makeNumber(node.props.fontSize ?? 18, '1', (n) => {
            node.props.fontSize = Math.max(8, n);
            emit();
          }),
        ),
        makeRow(
          'Цвет',
          makeColor(node.props.color ?? '#ececec', (hex) => {
            node.props.color = hex;
            emit();
          }),
        ),
      );
      if (node.type === 'Button') addSizeRows();
    } else if (
      node.type === 'CharacterBody2D' ||
      node.type === 'RigidBody2D' ||
      node.type === 'StaticBody2D' ||
      node.type === 'Area2D' ||
      node.type === 'CollisionShape2D' ||
      node.type === 'Panel' ||
      node.type === 'TileMap'
    ) {
      addSizeRows();
      propsSec.append(
        makeRow(
          'Цвет',
          makeColor(node.props.color ?? '#38bdf8', (hex) => {
            node.props.color = hex;
            emit();
          }),
        ),
      );
      if (node.type === 'CharacterBody2D' || node.type === 'RigidBody2D' || node.type === 'StaticBody2D' || node.type === 'Area2D') {
        const shapeSel = document.createElement('select');
        shapeSel.className = 'select input-sm';
        shapeSel.innerHTML = `<option value="box">Прямоугольник (Box)</option><option value="circle">Круг (Circle)</option>`;
        shapeSel.value = node.props.colliderShape ?? 'box';
        shapeSel.addEventListener('change', () => {
          node.props.colliderShape = shapeSel.value as 'box' | 'circle';
          emit();
        });
        propsSec.append(makeRow('Коллайдер', shapeSel));
        if (node.props.colliderShape === 'circle') {
          propsSec.append(
            makeRow(
              'Радиус',
              makeNumber(node.props.colliderRadius ?? 24, '1', (n) => {
                node.props.colliderRadius = Math.max(4, n);
                emit();
              }),
            ),
          );
        }
      }
      if (node.type === 'CharacterBody2D') {
        propsSec.append(
          makeRow(
            'Скорость',
            makeNumber(node.props.moveSpeed ?? 220, '10', (n) => {
              node.props.moveSpeed = n;
              emit();
            }),
          ),
        );
      }
      if (node.type === 'CharacterBody2D' || node.type === 'RigidBody2D') {
        if (!node.props.material) {
          node.props.material = { friction: 0.3, restitution: 0.15, density: 1 };
        }
        const mat = node.props.material;
        propsSec.append(
          makeRow(
            'Гравитация',
            makeNumber(node.props.gravity ?? 520, '20', (n) => {
              node.props.gravity = n;
              emit();
            }),
          ),
          makeRow(
            'Трение',
            makeNumber(mat.friction, '0.05', (n) => {
              mat.friction = Math.max(0, Math.min(1, n));
              emit();
            }),
          ),
          makeRow(
            'Упругость',
            makeNumber(mat.restitution, '0.05', (n) => {
              mat.restitution = Math.max(0, Math.min(1, n));
              emit();
            }),
          ),
        );
      }
    } else if (node.type === 'Camera2D') {
      hasSpecific = true;
      const activeCb = document.createElement('input');
      activeCb.type = 'checkbox';
      activeCb.checked = node.props.active !== false;
      activeCb.style.justifySelf = 'start';
      activeCb.addEventListener('change', () => {
        node.props.active = activeCb.checked;
        emit();
      });
      const followInput = document.createElement('input');
      followInput.className = 'input input-sm';
      followInput.placeholder = 'Имя узла (Player)';
      followInput.value = node.props.followTarget ?? '';
      followInput.addEventListener('input', () => {
        node.props.followTarget = followInput.value.trim() || undefined;
        emit();
      });
      propsSec.append(
        makeRow('Активна', activeCb),
        makeRow(
          'Зум',
          makeNumber(node.props.zoom ?? 1, '0.1', (n) => {
            node.props.zoom = Math.max(0.2, n);
            emit();
          }),
        ),
        makeRow('Следить за', followInput),
        makeRow(
          'Плавность',
          makeNumber(node.props.followSmooth ?? 0.25, '0.05', (n) => {
            node.props.followSmooth = Math.max(0, Math.min(2, n));
            emit();
          }),
        ),
        makeRow(
          'Граница L/R',
          (() => {
            const w = document.createElement('div');
            w.className = 'inspector-vec2';
            w.append(
              makeNumber(node.props.limitLeft ?? -9999, '10', (n) => {
                node.props.limitLeft = n;
                emit();
              }),
              makeNumber(node.props.limitRight ?? 9999, '10', (n) => {
                node.props.limitRight = n;
                emit();
              }),
            );
            return w;
          })(),
        ),
      );
    } else if (node.type === 'Particles2D') {
      hasSpecific = true;
      propsSec.append(
        makeRow(
          'Кол-во',
          makeNumber(node.props.particleCount ?? 16, '1', (n) => {
            node.props.particleCount = Math.max(1, n);
            emit();
          }),
        ),
        makeRow(
          'Цвет',
          makeColor(node.props.color ?? '#f97316', (hex) => {
            node.props.color = hex;
            emit();
          }),
        ),
      );
    } else if (node.type === 'Timer') {
      hasSpecific = true;
      const repCheck = document.createElement('input');
      repCheck.type = 'checkbox';
      repCheck.checked = Boolean(node.props.repeat);
      repCheck.style.justifySelf = 'start';
      repCheck.addEventListener('change', () => {
        node.props.repeat = repCheck.checked;
        emit();
      });
      const autoCheck = document.createElement('input');
      autoCheck.type = 'checkbox';
      autoCheck.checked = Boolean(node.props.autostart);
      autoCheck.style.justifySelf = 'start';
      autoCheck.addEventListener('change', () => {
        node.props.autostart = autoCheck.checked;
        emit();
      });
      propsSec.append(
        makeRow(
          'Интервал (с)',
          makeNumber(node.props.waitTime ?? 1, '0.1', (n) => {
            node.props.waitTime = Math.max(0.05, n);
            emit();
          }),
        ),
        makeRow('Повтор', repCheck),
        makeRow('Автостарт', autoCheck),
      );
    } else if (node.type === 'AudioPlayer') {
      hasSpecific = true;
      const audioFiles = entries.filter((e) => e.kind === 'audio');
      const sel = document.createElement('select');
      sel.className = 'select input-sm';
      sel.innerHTML = `<option value="">(Не выбрано)</option>`;
      for (const a of audioFiles) {
        const opt = document.createElement('option');
        opt.value = a.path;
        opt.textContent = a.name;
        sel.appendChild(opt);
      }
      sel.value = node.props.audioPath ?? '';
      sel.addEventListener('change', () => {
        node.props.audioPath = sel.value || undefined;
        emit();
      });
      const loopCb = document.createElement('input');
      loopCb.type = 'checkbox';
      loopCb.checked = Boolean(node.props.loop);
      loopCb.style.justifySelf = 'start';
      loopCb.addEventListener('change', () => {
        node.props.loop = loopCb.checked;
        emit();
      });
      const autoPlayCb = document.createElement('input');
      autoPlayCb.type = 'checkbox';
      autoPlayCb.checked = Boolean(node.props.autoplay);
      autoPlayCb.style.justifySelf = 'start';
      autoPlayCb.addEventListener('change', () => {
        node.props.autoplay = autoPlayCb.checked;
        emit();
      });
      propsSec.append(
        makeRow('Аудиофайл', sel),
        makeRow(
          'Громкость',
          makeNumber(node.props.volume ?? 0.8, '0.05', (n) => {
            node.props.volume = Math.max(0, Math.min(1, n));
            emit();
          }),
        ),
        makeRow('Повтор', loopCb),
        makeRow('Автостарт', autoPlayCb),
      );
    }

    if (hasSpecific) body.appendChild(propsSec);

    // Секция 4: Логика и скрипты (привязка к узлу)
    const logicSec = document.createElement('div');
    logicSec.className = 'inspector-section';
    logicSec.innerHTML = `<div class="inspector-section-title">Поведение</div>`;

    const scripts = entries.filter((e) => e.kind === 'script');
    const scriptSelect = document.createElement('select');
    scriptSelect.className = 'select input-sm';
    scriptSelect.innerHTML = `<option value="">(Нет скрипта)</option>`;
    for (const s of scripts) {
      const opt = document.createElement('option');
      opt.value = s.path;
      opt.textContent = s.name;
      scriptSelect.appendChild(opt);
    }
    scriptSelect.value = node.props.scriptPath ?? '';
    scriptSelect.addEventListener('change', () => {
      node.props.scriptPath = scriptSelect.value || undefined;
      emit();
    });

    const logics = entries.filter((e) => e.kind === 'logic');
    const logicSelect = document.createElement('select');
    logicSelect.className = 'select input-sm';
    logicSelect.innerHTML = `<option value="">(Нет логики)</option>`;
    for (const l of logics) {
      const opt = document.createElement('option');
      opt.value = l.path;
      opt.textContent = l.name;
      logicSelect.appendChild(opt);
    }
    logicSelect.value = node.props.logicPath ?? '';
    logicSelect.addEventListener('change', () => {
      node.props.logicPath = logicSelect.value || undefined;
      emit();
    });

    const animSelect = document.createElement('select');
    animSelect.className = 'select input-sm';
    animSelect.add(new Option('(Нет анимации)', ''));
    for (const entry of entries.filter(e => e.kind === 'animation')) animSelect.add(new Option(entry.name, entry.path));
    animSelect.value = node.props.animPath ?? '';
    animSelect.onchange = () => { node.props.animPath = animSelect.value || undefined; emit(); };
    const parameters = document.createElement('textarea');
    parameters.className = 'input input-sm';
    parameters.rows = 2;
    parameters.value = JSON.stringify(node.props.animationParameters ?? {});
    parameters.title = 'Параметры переходов JSON';
    parameters.onchange = () => {
      try {
        const value = JSON.parse(parameters.value);
        if (!value || typeof value !== 'object' || Array.isArray(value)) throw new Error();
        node.props.animationParameters = value;
        parameters.setCustomValidity('');
        emit();
      } catch { parameters.setCustomValidity('Введите JSON объект'); parameters.reportValidity(); }
    };
    logicSec.append(makeRow('Скрипт', scriptSelect), makeRow('Виз. логика', logicSelect),
      makeRow('Анимация', animSelect), makeRow('Параметры анимации', parameters));
    body.appendChild(logicSec);
  };

  return { element: panel, update };
}
