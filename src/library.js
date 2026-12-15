import { icon } from './icons.js';
import { popover, confirmDialog, promptDialog, toast } from './ui.js';
import { extractCover } from './covers.js';

const api = window.estante;

export class Library {
  constructor({ onOpen }) {
    this.onOpen = onOpen;
    this.view = document.getElementById('library-view');
    this.shelf = document.getElementById('shelf');
    this.count = document.getElementById('shelf-count');
    this.books = [];
    this.preparing = new Set();
    this.#setupDrop();
  }

  async refresh() {
    this.books = await api.list();
    this.render();
    // Livros que ainda não têm capa (ex.: importação interrompida) ganham uma agora.
    for (const b of this.books) if (!b.cover && !this.preparing.has(b.id)) this.#prepare(b);
  }

  render() {
    const n = this.books.length;
    this.count.textContent = n === 0 ? '' : n === 1 ? '1 livro' : `${n} livros`;
    this.shelf.replaceChildren();

    const add = document.createElement('button');
    add.className = 'add-slot';
    add.title = 'Adicionar livros PDF ou EPUB';
    add.innerHTML = `<span class="plus">${icon('plus')}</span><span>Adicionar livro</span>`;
    add.addEventListener('click', () => this.pick());
    this.shelf.appendChild(add);

    if (n === 0) {
      const p = document.createElement('p');
      p.className = 'empty-note';
      p.textContent = 'Sua estante está vazia. Clique em + ou arraste arquivos PDF e EPUB para esta janela.';
      this.shelf.appendChild(p);
    }

    for (const b of this.books) this.shelf.appendChild(this.#card(b));
  }

  #card(b) {
    const card = document.createElement('article');
    card.className = 'book-card';
    card.dataset.id = b.id;
    if (this.preparing.has(b.id)) card.classList.add('preparing');

    const cover = document.createElement('button');
    cover.className = 'cover-btn';
    cover.setAttribute('aria-label', `Abrir ${b.title}`);
    if (b.coverUrl) {
      const img = document.createElement('img');
      img.src = b.coverUrl;
      img.alt = '';
      img.draggable = false;
      cover.appendChild(img);
    } else {
      const fb = document.createElement('div');
      fb.className = 'cover-fallback';
      fb.textContent = b.title;
      cover.appendChild(fb);
    }
    cover.addEventListener('click', () => this.onOpen(b));

    const kebab = document.createElement('button');
    kebab.className = 'kebab';
    kebab.title = 'Opções do livro';
    kebab.setAttribute('aria-haspopup', 'menu');
    kebab.setAttribute('aria-expanded', 'false');
    kebab.innerHTML = icon('dots', 18);
    kebab.addEventListener('click', (e) => {
      e.stopPropagation();
      this.#menu(kebab, b);
    });

    const meta = document.createElement('div');
    meta.className = 'book-meta';
    const pct = Math.round((b.progress || 0) * 100);
    meta.innerHTML = `<h3 class="book-title"></h3>
      <div class="book-sub">
        <span class="format">${b.format}</span>
        ${pct > 0 ? `<span class="progress" title="${pct}% lido"><i style="width:${pct}%"></i></span><span>${pct}%</span>` : '<span>Não iniciado</span>'}
      </div>`;
    meta.querySelector('.book-title').textContent = b.title;
    meta.querySelector('.book-title').title = b.author ? `${b.title} — ${b.author}` : b.title;

    card.append(cover, kebab, meta);
    return card;
  }

  #menu(anchor, b) {
    const items = [{ label: 'Mudar capa…', icon: 'image', action: () => this.changeCover(b) }];
    if (b.coverCustom) items.push({ label: 'Usar capa original', icon: 'restore', action: () => this.resetCover(b) });
    items.push(
      { label: 'Renomear', icon: 'rename', action: () => this.rename(b) },
      'sep',
      { label: 'Excluir da estante', icon: 'trash', danger: true, action: () => this.remove(b) }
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
    toast(added.length === 1 ? `“${added[0].title}” está na estante.` : `${added.length} livros adicionados.`);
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
      body: 'O livro e as anotações dele saem da estante. O arquivo original no seu computador continua onde está.',
      confirm: 'Excluir',
      danger: true,
    });
    if (!ok) return;
    await api.remove(b.id);
    this.books = await api.list();
    this.render();
    toast('Livro excluído da estante.');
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
