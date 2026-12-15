// Anotações de um livro + histórico de desfazer/refazer.
// Cada ação guarda o "antes" e o "depois" das páginas que mudou.

const EMPTY = Object.freeze({ strokes: Object.freeze([]), notes: Object.freeze([]) });
const clone = (p) => structuredClone(p || { strokes: [], notes: [] });
const isEmpty = (p) => !p || (!p.strokes.length && !p.notes.length);

export class NotesStore {
  constructor(data, onChange) {
    this.pages = data?.pages || {};
    this.undoStack = [];
    this.redoStack = [];
    this.cleared = {}; // chave -> conteúdo antes do último "Limpar"
    this.onChange = onChange;
  }

  get(key) {
    return (key && this.pages[key]) || EMPTY;
  }

  /** Página editável (cria se não existir). */
  edit(key) {
    if (!this.pages[key]) this.pages[key] = { strokes: [], notes: [] };
    return this.pages[key];
  }

  snapshot(keys) {
    return keys.map((key) => ({ key, before: clone(this.pages[key]) }));
  }

  /** Fecha uma ação começada com snapshot(). */
  commit(snap) {
    const changes = snap
      .map(({ key, before }) => ({ key, before, after: clone(this.pages[key]) }))
      .filter((c) => JSON.stringify(c.before) !== JSON.stringify(c.after));
    if (!changes.length) return false;
    this.undoStack.push(changes);
    if (this.undoStack.length > 300) this.undoStack.shift();
    this.redoStack = [];
    this.#tidy(changes.map((c) => c.key));
    this.onChange?.(changes.map((c) => c.key));
    return true;
  }

  #set(key, page) {
    this.pages[key] = clone(page);
  }

  #tidy(keys) {
    for (const k of keys) if (isEmpty(this.pages[k])) delete this.pages[k];
  }

  undo() {
    const changes = this.undoStack.pop();
    if (!changes) return null;
    for (const c of changes) this.#set(c.key, c.before);
    this.redoStack.push(changes);
    const keys = changes.map((c) => c.key);
    this.#tidy(keys);
    this.onChange?.(keys);
    return keys;
  }

  redo() {
    const changes = this.redoStack.pop();
    if (!changes) return null;
    for (const c of changes) this.#set(c.key, c.after);
    this.undoStack.push(changes);
    const keys = changes.map((c) => c.key);
    this.#tidy(keys);
    this.onChange?.(keys);
    return keys;
  }

  clear(keys) {
    const withContent = keys.filter((k) => k && !isEmpty(this.pages[k]));
    if (!withContent.length) return false;
    const snap = this.snapshot(withContent);
    for (const k of withContent) {
      this.cleared[k] = clone(this.pages[k]);
      this.pages[k] = { strokes: [], notes: [] };
    }
    return this.commit(snap);
  }

  canRestore(keys) {
    return keys.some((k) => k && this.cleared[k]);
  }

  /** Devolve o que foi apagado pelo último "Limpar" (somando ao que existe agora). */
  restore(keys) {
    const ks = keys.filter((k) => k && this.cleared[k]);
    if (!ks.length) return false;
    const snap = this.snapshot(ks);
    for (const k of ks) {
      const page = this.edit(k);
      const old = this.cleared[k];
      const ids = new Set(page.notes.map((n) => n.id));
      page.strokes.push(...old.strokes);
      page.notes.push(...old.notes.filter((n) => !ids.has(n.id)));
      delete this.cleared[k];
    }
    return this.commit(snap);
  }

  hasContent(keys) {
    return keys.some((k) => k && !isEmpty(this.pages[k]));
  }

  serialize() {
    const pages = {};
    for (const [k, p] of Object.entries(this.pages)) if (!isEmpty(p)) pages[k] = p;
    return pages;
  }
}
