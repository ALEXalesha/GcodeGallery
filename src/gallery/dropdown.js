// Своё выпадающее меню в цветах темы вместо системного списка (Алексей 06.11: белый системный список и стрелка у
// самого края - «можно сделать лучше»).
//
// <select class="gg-select"> остаётся источником правды: value, options, onchange в коде не меняются. Рядом ставится
// кнопка с текстом выбранного и стрелкой, сам select прячется. Список строится из options при каждом открытии и
// висит в document.body (position: fixed), чтобы его не обрезали прокручиваемые панели; у нижнего края окна он
// открывается вверх. Клавиши: ↓/↑ - открыть и ходить, Enter/пробел - выбрать, Esc - закрыть, Home/End, первая
// буква - переход. Щелчок мимо, прокрутка и смена размера окна закрывают список.

const WIRED = new WeakMap();   // select -> {btn, sync}
let openState = null;          // {sel, btn, list, idx}

function label(sel) {
  const o = sel.options[sel.selectedIndex];
  return o ? o.textContent : '';
}

function close(focusBack = false) {
  if (!openState) return;
  const { btn, list } = openState;
  list.remove();
  btn.setAttribute('aria-expanded', 'false');
  btn.classList.remove('gg-dd-open');
  openState = null;
  window.removeEventListener('resize', onWinChange, true);
  window.removeEventListener('scroll', onScroll, true);
  document.removeEventListener('pointerdown', onOutside, true);
  if (focusBack) btn.focus();
}

function onWinChange() { close(); }
function onScroll(e) { if (openState && !openState.list.contains(e.target)) close(); }
function onOutside(e) {
  if (!openState) return;
  if (openState.list.contains(e.target) || openState.btn.contains(e.target)) return;
  close();
}

function choose(sel, i) {
  if (i < 0 || i >= sel.options.length || sel.options[i].disabled) return;
  const changed = sel.selectedIndex !== i;
  sel.selectedIndex = i;
  if (changed) sel.dispatchEvent(new Event('change', { bubbles: true }));
  const w = WIRED.get(sel);
  if (w) w.sync();
}

function mark(idx) {
  if (!openState) return;
  const items = openState.list.children;
  for (let k = 0; k < items.length; k++) items[k].classList.toggle('gg-dd-hot', k === idx);
  openState.idx = idx;
  if (items[idx]) items[idx].scrollIntoView({ block: 'nearest' });
}

function open(sel, btn) {
  close();
  const list = document.createElement('div');
  list.className = 'gg-dd-list';
  list.setAttribute('role', 'listbox');
  [...sel.options].forEach((o, i) => {
    const row = document.createElement('div');
    row.className = 'gg-dd-item' + (i === sel.selectedIndex ? ' gg-dd-on' : '') + (o.disabled ? ' gg-dd-off' : '');
    row.setAttribute('role', 'option');
    row.setAttribute('aria-selected', String(i === sel.selectedIndex));
    row.textContent = o.textContent;
    row.addEventListener('pointerenter', () => mark(i));
    row.addEventListener('click', (e) => { e.stopPropagation(); choose(sel, i); close(true); });
    list.append(row);
  });
  // тема берётся там же, где у остального окна
  const themed = btn.closest('[data-theme]') || document.documentElement;
  if (themed.dataset.theme) list.dataset.theme = themed.dataset.theme;
  document.body.append(list);
  const r = btn.getBoundingClientRect();
  const vh = window.innerHeight, vw = window.innerWidth;
  list.style.minWidth = r.width + 'px';
  const h = list.offsetHeight, w = list.offsetWidth;
  const below = vh - r.bottom - 6, above = r.top - 6;
  const up = h > below && above > below;
  list.style.maxHeight = Math.max(80, Math.floor(up ? above : below) - 4) + 'px';
  list.style.left = Math.max(4, Math.min(r.left, vw - w - 4)) + 'px';
  if (up) { list.style.top = ''; list.style.bottom = (vh - r.top + 4) + 'px'; list.classList.add('gg-dd-up'); }
  else list.style.top = (r.bottom + 4) + 'px';
  btn.setAttribute('aria-expanded', 'true');
  btn.classList.add('gg-dd-open');
  openState = { sel, btn, list, idx: sel.selectedIndex };
  mark(sel.selectedIndex);
  window.addEventListener('resize', onWinChange, true);
  window.addEventListener('scroll', onScroll, true);
  document.addEventListener('pointerdown', onOutside, true);
}

function step(sel, from, d) {
  const n = sel.options.length;
  for (let k = 1; k <= n; k++) {
    const i = from + d * k;
    if (i < 0 || i >= n) return from;
    if (!sel.options[i].disabled) return i;
  }
  return from;
}

function onKey(sel, btn, e) {
  const isOpen = openState && openState.sel === sel;
  const n = sel.options.length;
  if (e.key === 'ArrowDown' || e.key === 'ArrowUp') {
    e.preventDefault();
    e.stopPropagation();
    if (!isOpen) { open(sel, btn); return; }
    mark(step(sel, openState.idx, e.key === 'ArrowDown' ? 1 : -1));
  } else if (e.key === 'Enter' || e.key === ' ') {
    e.preventDefault();
    e.stopPropagation();
    if (!isOpen) { open(sel, btn); return; }
    choose(sel, openState.idx);
    close(true);
  } else if (e.key === 'Escape' && isOpen) {
    e.preventDefault();
    e.stopPropagation();   // Esc закрывает только список, а не крупное окно под ним
    close(true);
  } else if ((e.key === 'Home' || e.key === 'End') && isOpen) {
    e.preventDefault();
    mark(e.key === 'Home' ? step(sel, -1, 1) : step(sel, n, -1));
  } else if (e.key === 'Tab') {
    close();
  } else if (e.key.length === 1 && /\S/.test(e.key)) {
    const ch = e.key.toLowerCase();
    const from = isOpen ? openState.idx : sel.selectedIndex;
    for (let k = 1; k <= n; k++) {
      const i = (from + k) % n;
      if (!sel.options[i].disabled && sel.options[i].textContent.trim().toLowerCase().startsWith(ch)) {
        if (isOpen) mark(i); else choose(sel, i);
        break;
      }
    }
  }
}

/** Заменить один select своим меню (повторный вызов ничего не делает). */
export function wire(sel) {
  if (WIRED.has(sel)) return WIRED.get(sel).btn;
  const btn = document.createElement('button');
  btn.type = 'button';
  btn.className = 'gg-dd';
  btn.setAttribute('aria-haspopup', 'listbox');
  btn.setAttribute('aria-expanded', 'false');
  const text = document.createElement('span');
  text.className = 'gg-dd-text';
  const arrow = document.createElement('span');
  arrow.className = 'gg-dd-arrow';
  arrow.setAttribute('aria-hidden', 'true');
  btn.append(text, arrow);
  const sync = () => {
    text.textContent = label(sel);
    if (sel.title) btn.title = sel.title; else btn.removeAttribute('title');
    btn.disabled = sel.disabled;
  };
  // Код ставит value напрямую (без события change) - подпись кнопки должна успевать за ним.
  for (const prop of ['value', 'selectedIndex']) {
    const d = Object.getOwnPropertyDescriptor(HTMLSelectElement.prototype, prop);
    Object.defineProperty(sel, prop, { configurable: true, get() { return d.get.call(this); }, set(v) { d.set.call(this, v); sync(); } });
  }
  new MutationObserver(sync).observe(sel, { childList: true, subtree: true, characterData: true, attributes: true });
  sel.addEventListener('change', sync);
  btn.addEventListener('click', (e) => { e.stopPropagation(); if (openState && openState.sel === sel) close(true); else open(sel, btn); });
  btn.addEventListener('keydown', (e) => onKey(sel, btn, e));
  sel.classList.add('gg-dd-native');
  sel.tabIndex = -1;                       // фокус и экранный диктор - у кнопки, не у спрятанного select
  sel.setAttribute('aria-hidden', 'true');
  sel.after(btn);
  WIRED.set(sel, { btn, sync });
  sync();
  return btn;
}

/** Найти и заменить все .gg-select внутри root, сейчас и потом (новые панели, фильтры). */
export function wireAll(root) {
  const scan = () => {
    for (const sel of root.querySelectorAll('select.gg-select')) {
      const w = WIRED.get(sel);
      if (!w) wire(sel);
      else if (w.btn.previousElementSibling !== sel) sel.after(w.btn);   // select переставили - кнопку за ним
    }
  };
  scan();
  new MutationObserver(scan).observe(root, { childList: true, subtree: true });
}

/** Для тестов: открыт ли сейчас список и у какого select. */
export function openList() { return openState ? openState.list : null; }
