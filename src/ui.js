import { icon } from './icons.js';

/* ---------- aviso rápido ---------- */
let toastTimer;
export function toast(msg, ms = 2600) {
  const el = document.getElementById('toast');
  el.textContent = msg;
  el.classList.add('show');
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => el.classList.remove('show'), ms);
}

/* ---------- menu flutuante ---------- */
let openMenu = null;

export function closePopover() {
  if (!openMenu) return;
  const { el, anchor, onKey, onDown } = openMenu;
  el.remove();
  anchor.setAttribute('aria-expanded', 'false');
  document.removeEventListener('keydown', onKey, true);
  document.removeEventListener('pointerdown', onDown, true);
  openMenu = null;
}

/** items: [{ label, icon, action, danger, checked?, hint? }] ou 'sep' */
export function popover(anchor, items) {
  const wasMine = openMenu?.anchor === anchor;
  closePopover();
  if (wasMine) return;

  const el = document.createElement('div');
  el.className = 'popover';
  el.setAttribute('role', 'menu');
  for (const it of items) {
    if (it === 'sep') {
      el.appendChild(document.createElement('hr'));
      continue;
    }
    const b = document.createElement('button');
    b.setAttribute('role', it.checked == null ? 'menuitem' : 'menuitemradio');
    if (it.checked != null) b.setAttribute('aria-checked', String(it.checked));
    if (it.danger) b.className = 'danger';
    b.innerHTML = `${it.icon ? icon(it.icon, 18) : ''}<span class="txt"><span></span></span>`;
    b.querySelector('.txt span').textContent = it.label;
    if (it.hint) {
      const small = document.createElement('small');
      small.textContent = it.hint;
      b.querySelector('.txt').appendChild(small);
    }
    b.addEventListener('click', () => {
      closePopover();
      it.action();
    });
    el.appendChild(b);
  }
  document.getElementById('popover-layer').appendChild(el);

  const r = anchor.getBoundingClientRect();
  const w = el.offsetWidth;
  const h = el.offsetHeight;
  let left = r.right - w;
  let top = r.bottom + 6;
  if (left < 8) left = 8;
  if (top + h > innerHeight - 8) top = Math.max(8, r.top - h - 6);
  el.style.left = left + 'px';
  el.style.top = top + 'px';
  anchor.setAttribute('aria-expanded', 'true');

  const buttons = [...el.querySelectorAll('button')];
  buttons[0]?.focus();
  const onKey = (e) => {
    if (e.key === 'Escape') {
      e.stopPropagation();
      closePopover();
      anchor.focus();
    } else if (e.key === 'ArrowDown' || e.key === 'ArrowUp') {
      e.preventDefault();
      const i = buttons.indexOf(document.activeElement);
      const n = (i + (e.key === 'ArrowDown' ? 1 : -1) + buttons.length) % buttons.length;
      buttons[n].focus();
    }
  };
  const onDown = (e) => {
    if (!el.contains(e.target) && !anchor.contains(e.target)) closePopover();
  };
  document.addEventListener('keydown', onKey, true);
  document.addEventListener('pointerdown', onDown, true);
  openMenu = { el, anchor, onKey, onDown };
}

/* ---------- diálogos ---------- */
function showModal(build) {
  const dlg = document.getElementById('modal');
  return new Promise((resolve) => {
    dlg.innerHTML = '';
    const form = document.createElement('form');
    form.method = 'dialog';
    dlg.appendChild(form);
    const getValue = build(form);
    const done = (e) => {
      dlg.removeEventListener('close', done);
      resolve(dlg.returnValue === 'ok' ? getValue() : null);
    };
    dlg.addEventListener('close', done);
    dlg.returnValue = '';
    dlg.showModal();
  });
}

function el(tag, attrs = {}, text) {
  const e = document.createElement(tag);
  Object.assign(e, attrs);
  if (text != null) e.textContent = text;
  return e;
}

export function confirmDialog({ title, body, confirm, danger = false }) {
  return showModal((form) => {
    form.append(el('h3', {}, title), el('p', {}, body));
    const actions = el('div', { className: 'actions' });
    actions.append(
      el('button', { className: 'btn quiet', value: 'cancel' }, 'Cancelar'),
      el('button', { className: 'btn ' + (danger ? 'danger' : 'primary'), value: 'ok' }, confirm)
    );
    form.append(actions);
    setTimeout(() => actions.firstChild.focus());
    return () => true;
  });
}

export function promptDialog({ title, value = '', confirm }) {
  return showModal((form) => {
    const input = el('input', { type: 'text', value, required: true, maxLength: 200 });
    form.append(el('h3', {}, title), input);
    const actions = el('div', { className: 'actions' });
    actions.append(
      el('button', { className: 'btn quiet', value: 'cancel', type: 'button' }, 'Cancelar'),
      el('button', { className: 'btn primary', value: 'ok' }, confirm)
    );
    actions.firstChild.addEventListener('click', () => form.closest('dialog').close('cancel'));
    form.append(actions);
    setTimeout(() => input.select());
    return () => input.value.trim();
  });
}
