// Pop-up de atualização: aparece quando o main encontra uma versão nova
// (verificada sempre que o app abre).
const api = window.estante;

const h = (tag, cls, text) => {
  const e = document.createElement(tag);
  if (cls) e.className = cls;
  if (text != null) e.textContent = text;
  return e;
};

export function setupUpdatePopup() {
  const dlg = document.getElementById('update-dlg');
  let info = null;

  const actions = (...btns) => {
    const row = h('div', 'actions');
    row.append(...btns);
    return row;
  };
  const button = (label, cls, fn) => {
    const b = h('button', `btn ${cls}`, label);
    b.type = 'button';
    b.addEventListener('click', fn);
    return b;
  };
  const render = (...children) => {
    dlg.replaceChildren(...children);
    if (!dlg.open) dlg.showModal();
    dlg.querySelector('.btn.primary')?.focus();
  };

  function showAvailable() {
    const head = h('div', 'upd-head');
    const logo = h('img', 'upd-logo');
    logo.src = 'assets/logo.svg';
    logo.alt = '';
    const t = h('div');
    t.append(h('h3', null, 'Nova versão do Lume'), h('p', 'upd-ver', `Versão ${info.version} · você tem a ${info.current}`));
    head.append(logo, t);
    const parts = [head];
    if (info.notes?.length) {
      const ul = h('ul', 'upd-notes');
      for (const n of info.notes) ul.append(h('li', null, n));
      parts.push(ul);
    }
    const later = button('Depois', 'quiet', () => dlg.close());
    const go = info.auto
      ? button('Atualizar agora', 'primary', download)
      : button('Baixar no site', 'primary', () => {
          api.openReleasePage();
          dlg.close();
        });
    parts.push(actions(later, go));
    render(...parts);
  }

  async function download() {
    const bar = h('div', 'upd-bar');
    const fill = h('i');
    bar.append(fill);
    const label = h('p', 'upd-ver', 'Baixando… 0%');
    bar.setAttribute('role', 'progressbar');
    bar.setAttribute('aria-label', 'Progresso do download');
    render(h('h3', null, `Baixando a versão ${info.version}`), label, bar, actions(button('Continuar usando', 'quiet', () => dlg.close())));
    dlg._progress = (p) => {
      fill.style.width = p + '%';
      bar.setAttribute('aria-valuenow', String(p));
      label.textContent = `Baixando… ${p}%`;
    };
    try {
      await api.downloadUpdate();
    } catch (err) {
      showError(String(err?.message || err));
    }
  }

  function showReady() {
    render(
      h('h3', null, 'Atualização pronta'),
      h('p', null, `O Lume ${info.version} foi baixado. Ele fecha, instala e abre de novo; suas anotações ficam salvas.`),
      actions(button('Na próxima vez', 'quiet', () => dlg.close()), button('Reiniciar e atualizar', 'primary', () => api.installUpdate()))
    );
  }

  function showError(msg) {
    console.warn('[atualização]', msg);
    render(
      h('h3', null, 'Não foi possível atualizar'),
      h('p', null, 'O download ou a instalação falhou. Você pode baixar a versão nova no site e instalar por cima.'),
      actions(button('Fechar', 'quiet', () => dlg.close()), button('Baixar no site', 'primary', () => {
        api.openReleasePage();
        dlg.close();
      }))
    );
  }

  api.onUpdate((kind, data) => {
    if (kind === 'available') {
      info = data;
      showAvailable();
    } else if (kind === 'progress') dlg._progress?.(data);
    else if (kind === 'ready') showReady();
    else if (kind === 'error' && info) showError(data);
  });
}
