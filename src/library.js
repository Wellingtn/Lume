import { icon } from './icons.js';
import { popover, confirmDialog, promptDialog, toast } from './ui.js';
import { extractCover } from './covers.js';

const api = window.estante;

const VIEW_KEY = 'lume.library';
export const THEME_KEY = 'lume.theme';

const DONE = 0.985;
const FILTERS = [
  { id: 'reading', label: 'Lendo agora', icon: 'reading', test: (b) => b.progress > 0 && b.progress < DONE },
  { id: 'all', label: 'Tudo', icon: 'books', test: () => true },
  { id: 'new', label: 'Não iniciados', icon: 'fresh', test: (b) => !(b.progress > 0) },
  { id: 'done', label: 'Concluídos', icon: 'done', test: (b) => b.progress >= DONE },
];
const FORMATS = [
  { id: 'pdf', label: 'PDF', icon: 'doc', test: (b) => b.format === 'pdf' },
  { id: 'epub', label: 'EPUB', icon: 'doc', test: (b) => b.format === 'epub' },
];
const SORTS = [
  { id: 'recent', label: 'Recentes', cmp: (a, b) => (b.lastOpened || b.addedAt || 0) - (a.lastOpened || a.addedAt || 0) },
  { id: 'title', label: 'Título', cmp: (a, b) => a.title.localeCompare(b.title, 'pt-BR') },
  { id: 'author', label: 'Autor', cmp: (a, b) => (a.author || '~').localeCompare(b.author || '~', 'pt-BR') || a.title.localeCompare(b.title, 'pt-BR') },
];
const norm = (t) => (t || '').normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase();

export class Library {
  constructor({ onOpen }) {
    this.onOpen = onOpen;
    this.view = document.getElementById('library-view');
    this.shelf = document.getElementById('shelf');
    this.books = [];
    this.preparing = new Set();
    this.query = '';
    try {
      Object.assign(this, { filter: 'all', sort: 'recent' }, JSON.parse(localStorage.getItem(VIEW_KEY)) || {});
    } catch {
      this.filter = 'all';
      this.sort = 'recent';
    }
    this.#wireHead();
    this.#setupDrop();
  }

  #saveView() {
    localStorage.setItem(VIEW_KEY, JSON.stringify({ filter: this.filter, sort: this.sort }));
  }

  #wireHead() {
    const themeBtn = document.getElementById('btn-theme');
    themeBtn.addEventListener('click', () => {
      const cur = localStorage.getItem(THEME_KEY) || 'system';
      const pick = (m) => () => {
        localStorage.setItem(THEME_KEY, m);
        api.setTheme(m);
      };
      popover(themeBtn, [
        { label: 'Automática', hint: 'Igual ao sistema', checked: cur === 'system', action: pick('system') },
        { label: 'Clara', checked: cur === 'light', action: pick('light') },
        { label: 'Escura', checked: cur === 'dark', action: pick('dark') },
      ]);
    });
    document.getElementById('btn-add').addEventListener('click', () => this.pick());
    const search = document.getElementById('search');
    search.addEventListener('input', () => {
      this.query = search.value;
      this.render();
    });
    search.addEventListener('keydown', (e) => {
      if (e.key === 'Escape' && search.value) {
        e.stopPropagation();
        search.value = '';
        this.query = '';
        this.render();
      }
    });
    const sortBtn = document.getElementById('btn-sort');
    sortBtn.addEventListener('click', () =>
      popover(
        sortBtn,
        SORTS.map((o) => ({
          label: o.label,
          checked: o.id === this.sort,
          action: () => {
            this.sort = o.id;
            this.#saveView();
            this.render();
          },
        }))
      )
    );
    document.addEventListener('keydown', (e) => {
      if (this.view.hidden || document.querySelector('dialog[open]')) return;
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'o') {
        e.preventDefault();
        this.pick();
      } else if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'f') {
        e.preventDefault();
        search.focus();
        search.select();
      }
    });
  }

  async refresh() {
    this.books = await api.list();
    this.render();
    // Livros que ainda não têm capa (ex.: importação interrompida) ganham uma agora.
    for (const b of this.books) if (!b.cover && !this.preparing.has(b.id)) this.#prepare(b);
  }

  render() {
    const all = this.books;
    const groups = [...FILTERS, ...FORMATS];
    const current = groups.find((f) => f.id === this.filter) || FILTERS[1];
    this.#renderSide(groups);

    document.getElementById('lib-title').textContent = current.label;
    document.getElementById('sort-label').textContent = SORTS.find((o) => o.id === this.sort)?.label || 'Recentes';
    const q = norm(this.query.trim());
    const sort = SORTS.find((o) => o.id === this.sort) || SORTS[0];
    const list = all.filter(current.test).filter((b) => !q || norm(b.title).includes(q) || norm(b.author).includes(q)).sort(sort.cmp);

    // Continuar lendo: só em "Tudo", sem busca.
    const cont = document.getElementById('continue');
    const reading = current.id === 'all' && !q ? all.filter(FILTERS[0].test).sort(SORTS[0].cmp).slice(0, 3) : [];
    cont.hidden = !reading.length;
    document.getElementById('continue-row').replaceChildren(...reading.map((b) => this.#continueCard(b)));

    const gridTitle = document.getElementById('grid-title');
    gridTitle.textContent = q ? 'Resultados' : reading.length ? 'Todos os livros' : '';
    gridTitle.hidden = !gridTitle.textContent;

    this.shelf.replaceChildren();
    if (!all.length) {
      this.shelf.appendChild(this.#empty('Sua biblioteca está vazia', 'Arraste arquivos PDF ou EPUB para esta janela, ou adicione pelo botão abaixo.', true));
    } else if (!list.length) {
      this.shelf.appendChild(this.#empty(q ? 'Nenhum livro encontrado' : 'Nenhum livro aqui', q ? `Nada com “${this.query.trim()}” no título ou no autor.` : 'Os livros aparecem aqui conforme você lê.', false));
    } else {
      for (const b of list) this.shelf.appendChild(this.#card(b));
    }
  }

  #renderSide(groups) {
    const nav = document.getElementById('side-nav');
    nav.replaceChildren();
    const section = (title, items) => {
      const h = document.createElement('p');
      h.className = 'side-title';
      h.textContent = title;
      nav.appendChild(h);
      for (const f of items) {
        const n = this.books.filter(f.test).length;
        const b = document.createElement('button');
        b.className = 'side-item';
        b.setAttribute('aria-current', String(f.id === this.filter));
        b.innerHTML = `${icon(f.icon, 17)}<span class="side-label"></span><span class="side-count">${n || ''}</span>`;
        b.querySelector('.side-label').textContent = f.label;
        b.title = f.label;
        b.addEventListener('click', () => {
          this.filter = f.id;
          this.#saveView();
          this.render();
          document.getElementById('lib-scroll').scrollTop = 0;
        });
        nav.appendChild(b);
      }
    };
    section('Biblioteca', groups.slice(0, FILTERS.length));
    section('Formatos', groups.slice(FILTERS.length));
  }

  #empty(title, body, withButton) {
    const box = document.createElement('div');
    box.className = 'empty';
    box.innerHTML = `${icon('reading', 44)}<h3></h3><p></p>`;
    box.querySelector('h3').textContent = title;
    box.querySelector('p').textContent = body;
    if (withButton) {
      const add = document.createElement('button');
      add.className = 'btn primary';
      add.textContent = 'Adicionar livros';
      add.addEventListener('click', () => this.pick());
      box.appendChild(add);
    }
    return box;
  }

  #coverEl(b) {
    if (b.coverUrl) {
      const img = document.createElement('img');
      img.src = b.coverUrl;
      img.alt = '';
      img.draggable = false;
      return img;
    }
    const fb = document.createElement('div');
    fb.className = 'cover-fallback';
    fb.textContent = b.title;
    return fb;
  }

  #state(b) {
    const p = b.progress || 0;
    if (p >= DONE) return { text: 'Lido', cls: '' };
    if (p > 0) return { text: `${Math.max(1, Math.round(p * 100))}%`, cls: 'on' };
    return { text: 'Novo', cls: '' };
  }

  #continueCard(b) {
    const a = document.createElement('button');
    a.className = 'continue-card';
    a.setAttribute('aria-label', `Continuar lendo ${b.title}`);
    const cover = document.createElement('div');
    cover.className = 'continue-cover';
    cover.appendChild(this.#coverEl(b));
    const pct = Math.max(1, Math.round((b.progress || 0) * 100));
    const info = document.createElement('div');
    info.className = 'continue-info';
    info.innerHTML = `<span class="c-title"></span><span class="c-author"></span>
      <span class="c-where">${pct}% lido · ${b.format.toUpperCase()}</span>
      <span class="bar"><i style="width:${pct}%"></i></span>`;
    info.querySelector('.c-title').textContent = b.title;
    info.querySelector('.c-author').textContent = b.author || '';
    a.append(cover, info);
    a.addEventListener('click', () => this.onOpen(b));
    return a;
  }

  #card(b) {
    const card = document.createElement('article');
    card.className = 'book-card';
    card.dataset.id = b.id;
    if (this.preparing.has(b.id)) card.classList.add('preparing');

    const cover = document.createElement('button');
    cover.className = 'cover-btn';
    cover.setAttribute('aria-label', `Abrir ${b.title}`);
    cover.appendChild(this.#coverEl(b));
    cover.addEventListener('click', () => this.onOpen(b));

    const kebab = document.createElement('button');
    kebab.className = 'kebab';
    kebab.title = 'Opções do livro';
    kebab.setAttribute('aria-label', `Opções de ${b.title}`);
    kebab.setAttribute('aria-haspopup', 'menu');
    kebab.setAttribute('aria-expanded', 'false');
    kebab.innerHTML = icon('dots', 16);
    kebab.addEventListener('click', (e) => {
      e.stopPropagation();
      this.#menu(kebab, b);
    });
    cover.addEventListener('contextmenu', (e) => {
      e.preventDefault();
      this.#menu(kebab, b);
    });

    const meta = document.createElement('div');
    meta.className = 'book-meta';
    const st = this.#state(b);
    meta.innerHTML = `<h3 class="book-title"></h3><div class="book-sub"><span class="book-author"></span><span class="state ${st.cls}">${st.text}</span></div>`;
    meta.querySelector('.book-title').textContent = b.title;
    meta.querySelector('.book-title').title = b.author ? `${b.title} — ${b.author}` : b.title;
    meta.querySelector('.book-author').textContent = b.author || b.format.toUpperCase();

    card.append(cover, kebab, meta);
    return card;
  }

  #menu(anchor, b) {
    const items = [{ label: 'Mudar capa…', icon: 'image', action: () => this.changeCover(b) }];
    if (b.coverCustom) items.push({ label: 'Usar capa original', icon: 'restore', action: () => this.resetCover(b) });
    items.push(
      { label: 'Renomear', icon: 'rename', action: () => this.rename(b) },
      'sep',
      { label: 'Excluir da biblioteca', icon: 'trash', danger: true, action: () => this.remove(b) }
    );
    popover(anchor, items);
  }

  async pick() {
    const added = await api.pickBooks();
    await this.#afterImport(added);
  }

  async importFiles(files) {
    const paths = [...files].map((f) => api.pathForFile(f)).filter((p) => /\.(pdf|epub)$/i.test(p));
    if (!paths.length) {
      toast('Só dá para adicionar arquivos PDF ou EPUB.');
      return;
    }
    const added = await api.importPaths(paths);
    await this.#afterImport(added);
  }

  async #afterImport(added) {
    if (!added?.length) return;
    for (const b of added) this.preparing.add(b.id);
    await this.refresh();
    toast(added.length === 1 ? `“${added[0].title}” foi adicionado.` : `${added.length} livros adicionados.`);
  }

  async #prepare(b) {
    this.preparing.add(b.id);
    try {
      const info = await extractCover(b);
      if (info.title && info.title !== b.title) await api.update(b.id, { title: info.title, author: info.author || '' });
      await api.setGeneratedCover(b.id, info.cover);
    } catch (err) {
      console.error(err);
    } finally {
      this.preparing.delete(b.id);
      this.books = await api.list();
      this.render();
    }
  }

  async changeCover(b) {
    try {
      await api.pickCover(b.id);
      this.books = await api.list();
      this.render();
    } catch (err) {
      toast(String(err.message || err).replace(/^Error invoking remote method '[^']+': (Error: )?/, ''));
    }
  }

  async resetCover(b) {
    this.preparing.add(b.id);
    this.render();
    try {
      const info = await extractCover(b);
      await api.setGeneratedCover(b.id, info.cover, { force: true });
    } finally {
      this.preparing.delete(b.id);
      this.books = await api.list();
      this.render();
    }
  }

  async rename(b) {
    const title = await promptDialog({ title: 'Renomear livro', value: b.title, confirm: 'Salvar nome' });
    if (!title) return;
    await api.update(b.id, { title });
    this.books = await api.list();
    this.render();
  }

  async remove(b) {
    const ok = await confirmDialog({
      title: `Excluir “${b.title}”?`,
      body: 'O livro e as anotações dele saem da biblioteca. O arquivo original no seu computador continua onde está.',
      confirm: 'Excluir',
      danger: true,
    });
    if (!ok) return;
    await api.remove(b.id);
    this.books = await api.list();
    this.render();
    toast('Livro excluído da biblioteca.');
  }

  #setupDrop() {
    let depth = 0;
    const isFiles = (e) => e.dataTransfer?.types?.includes('Files');
    this.view.addEventListener('dragenter', (e) => {
      if (!isFiles(e)) return;
      depth++;
      this.view.classList.add('dragging');
    });
    this.view.addEventListener('dragleave', () => {
      depth = Math.max(0, depth - 1);
      if (!depth) this.view.classList.remove('dragging');
    });
    this.view.addEventListener('dragover', (e) => {
      if (isFiles(e)) e.preventDefault();
    });
    this.view.addEventListener('drop', (e) => {
      e.preventDefault();
      depth = 0;
      this.view.classList.remove('dragging');
      if (e.dataTransfer.files.length) this.importFiles(e.dataTransfer.files);
    });
  }
}
