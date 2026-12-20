import { fetchBook } from '../lib/pdf.js';
import { icon } from '../icons.js';
import { toast, popover } from '../ui.js';
import { PdfAdapter, EpubAdapter } from './adapters.js';
import { InkLayer, strokeHit, round4, canvasScale } from './ink.js';
import { NotesStore } from './notes-store.js';
import { flipPage } from './flip.js';
import { Ambient } from './ambient.js';
import { Tracker } from './tracker.js';
import { Minimap } from './minimap.js';

const api = window.estante;
const $ = (id) => document.getElementById(id);

const ZOOMS = [0.5, 0.67, 0.8, 1, 1.25, 1.5, 2, 2.5, 3, 4];
const PEN_COLORS = ['#23262b', '#b3261e', '#1f5fae', '#2e7d4f', '#7b3fa0'];
const HL_COLORS = ['#ffe14d', '#9fea7c', '#ff9fcb', '#8fd3ff', '#ffb35c'];
const NOTE_COLORS = ['#fde68a', '#fbcfe8', '#bfdbfe', '#bbf7d0'];
const SIZES = {
  pen: [1.5, 3, 6],
  line: [1.5, 3, 6],
  highlighter: [10, 18, 28],
  eraser: [8, 16, 30],
};
const TOOL_KEYS = { v: 'nav', p: 'pen', h: 'highlighter', l: 'line', e: 'eraser', n: 'note' };
const PREFS_KEY = 'estante.prefs';

function loadPrefs() {
  const def = {
    anim: true,
    light: { mode: 'off', size: 220, power: 0.82 },
    tools: {
      pen: { color: PEN_COLORS[0], size: 1 },
      line: { color: PEN_COLORS[1], size: 1 },
      highlighter: { color: HL_COLORS[0], size: 1 },
      eraser: { size: 1 },
      note: { color: NOTE_COLORS[0] },
    },
  };
  try {
    const p = JSON.parse(localStorage.getItem(PREFS_KEY));
    return { ...def, ...p, light: { ...def.light, ...(p?.light || {}) }, tools: { ...def.tools, ...(p?.tools || {}) } };
  } catch {
    return def;
  }
}

export class Reader {
  constructor({ onClose }) {
    this.onClose = onClose;
    this.view = $('reader-view');
    this.stage = $('stage');
    this.frame = $('book-frame');
    this.bookEl = $('book');
    this.prefs = loadPrefs();
    this.tool = 'nav';
    this.zoom = 1;
    this.boxes = [];
    this.busy = false;
    this.pending = null;
    this.minimap = new Minimap(this);
    this.reducedMotion = matchMedia('(prefers-reduced-motion: reduce)');
    this.tracker = new Tracker({ onGoalReached: (m) => toast(`Meta de hoje cumprida: ${m} minutos de leitura.`) });
    this.tracker.onProgress = (f, sec, goal) => {
      const m = $('goal-meter');
      m.hidden = false;
      m.style.setProperty('--goal', (f * 100).toFixed(1) + '%');
      m.classList.toggle('met', f >= 1);
      m.setAttribute('aria-valuenow', String(Math.round(f * 100)));
      m.title = f >= 1 ? `Meta de hoje cumprida: ${Math.floor(sec / 60)} min` : `Meta de hoje: ${Math.floor(sec / 60)} de ${goal / 60} min`;
    };
    this.ambient = new Ambient({ view: this.view, prefs: this.prefs.light, onChange: () => this.#savePrefs() });
    this.#wireChrome();
    this.#wireStage();
    this.#wireKeys();
    new ResizeObserver(() => this.#onResize()).observe(this.stage, { box: 'border-box' });
  }

  /* ================================================================ abrir / fechar */

  async open(book) {
    this.book = book;
    this.view.hidden = false;
    this.ambient.setActive(true);
    $('reader-loading').hidden = false;
    $('reader-title').textContent = book.title;
    this.zoom = 1;
    this.#setTool('nav');
    try {
      const [buf, saved] = await Promise.all([fetchBook(book), api.getNotes(book.id)]);
      this.adapter = book.format === 'pdf' ? new PdfAdapter() : new EpubAdapter();
      this.adapter.onChange = () => this.#updateFooter();
      await this.adapter.open(buf);
      this.store = new NotesStore(saved, (keys) => this.#onNotesChanged(keys));
      this.double = saved?.double ?? this.stage.offsetWidth > 1050;
      await this.#layout(saved?.position ?? null);
      api.update(book.id, { lastOpened: Date.now() });
      this.tracker.start(book.id);
    } catch (err) {
      console.error(err);
      toast('Não foi possível abrir este livro. O arquivo pode estar corrompido.');
      this.close();
      return;
    } finally {
      $('reader-loading').hidden = true;
    }
    this.stage.focus({ preventScroll: true });
  }

  async close() {
    await Promise.all([this.#saveNow(), this.tracker.stop()]);
    this.adapter?.destroy();
    this.adapter = null;
    this.bookEl.replaceChildren();
    this.boxes = [];
    this.geom = null;
    this.minimap.snapshot = null;
    this.minimap.schedule(true);
    this.view.hidden = true;
    this.ambient.setActive(false);
    this.onClose?.();
  }

  get isOpen() {
    return !this.view.hidden && !!this.adapter;
  }

  /* ================================================================ layout */

  #geometry() {
    // Tamanho externo: as barras de rolagem do zoom não podem mudar o layout.
    const availW = Math.max(200, this.stage.offsetWidth - 96);
    // 26 em cima, 90 embaixo: espaço da barra de ferramentas flutuante.
    const availH = Math.max(200, this.stage.offsetHeight - 116);
    const a = this.adapter.pageAspect();
    const cols = this.double ? 2 : 1;
    let pageH = availH;
    let pageW = pageH * a;
    if (pageW * cols > availW) {
      pageW = availW / cols;
      pageH = pageW / a;
    }
    pageW = Math.floor(pageW);
    pageH = Math.floor(pageH);
    return { pageW, pageH, bookW: pageW * cols, bookH: pageH };
  }

  async #layout(position) {
    const pos = position ?? this.adapter.position();
    this.geom = this.#geometry();
    const { pageW, bookW, bookH } = this.geom;
    this.bookEl.replaceChildren();
    Object.assign(this.bookEl.style, { width: bookW + 'px', height: bookH + 'px' });

    const specs = this.adapter.boxSpecs(this.double);
    this.boxes = specs.map((side, i) => {
      const el = document.createElement('div');
      el.className = `page-box ${side}`;
      const w = side === 'spread' || side === 'single' ? (specs.length === 1 ? bookW : pageW) : pageW;
      const x = side === 'right' ? pageW : 0;
      Object.assign(el.style, { left: x + 'px', width: w + 'px' });
      this.bookEl.appendChild(el);
      const box = { el, side, x, w, h: bookH, key: null, index: i };
      box.ink = new InkLayer(box);
      const gutter = document.createElement('div');
      gutter.className = 'gutter';
      el.appendChild(gutter);
      return box;
    });
    for (const cls of ['prev', 'next']) {
      const cue = document.createElement('div');
      cue.className = `cue ${cls}`;
      this.bookEl.appendChild(cue);
    }

    await this.adapter.attach(this.boxes, { double: this.double, width: bookW, height: bookH });
    this.#applyZoom(this.zoom, null, false);
    this.#sizeInk();
    await this.adapter.go(pos);
    this.#afterNav();
    $('btn-single').setAttribute('aria-pressed', String(!this.double));
    $('btn-double').setAttribute('aria-pressed', String(this.double));
  }

  #resizeTimer = 0;
  #onResize() {
    if (!this.isOpen || !this.geom) return;
    clearTimeout(this.#resizeTimer);
    this.#resizeTimer = setTimeout(async () => {
      const g = this.#geometry();
      if (g.bookW === this.geom.bookW && g.bookH === this.geom.bookH) {
        this.minimap.schedule();
        return;
      }
      await this.#layout();
    }, 160);
  }

  async setDouble(on) {
    if (!this.isOpen || on === this.double || this.busy) return;
    this.double = on;
    this.store.cleared = {};
    await this.#layout();
    this.#scheduleSave();
  }

  #sizeInk() {
    const scale = this.zoom * devicePixelRatio;
    for (const b of this.boxes) {
      b.ink.resize(b.w, b.h, scale);
      b.ink.draw(this.store.get(b.key));
    }
  }

  /* ================================================================ zoom */

  #zoomTimer = 0;

  #applyZoom(z, anchor, rerender = true) {
    z = Math.min(4, Math.max(0.5, Math.round(z * 100) / 100));
    const { bookW, bookH } = this.geom;
    const st = this.stage;
    // Ponto do livro que deve ficar parado na tela.
    const ax = anchor ? anchor.x : st.clientWidth / 2;
    const ay = anchor ? anchor.y : st.clientHeight / 2;
    const bx = (st.scrollLeft + ax - this.frame.offsetLeft) / this.zoom;
    const by = (st.scrollTop + ay - this.frame.offsetTop) / this.zoom;

    this.zoom = z;
    Object.assign(this.frame.style, { width: bookW * z + 'px', height: bookH * z + 'px' });
    this.bookEl.style.transform = `scale(${z})`;
    st.scrollLeft = bx * z + this.frame.offsetLeft - ax;
    st.scrollTop = by * z + this.frame.offsetTop - ay;

    $('btn-zoom-reset').textContent = Math.round(z * 100) + '%';
    st.classList.toggle('zoomed', z > 1.001);
    this.minimap.schedule(true);

    if (rerender) {
      clearTimeout(this.#zoomTimer);
      this.#zoomTimer = setTimeout(async () => {
        this.#sizeInk();
        await this.adapter.setZoom(this.zoom);
        this.minimap.schedule(true);
      }, 180);
    }
  }

  zoomOut(anchor) {
    this.#applyZoom([...ZOOMS].reverse().find((z) => z < this.zoom - 0.001) ?? 0.5, anchor);
  }
  async zoomTo(z, anchor) {
    // Para o EPUB, fotografa o livro em 100% antes de ampliar (vira o minimapa).
    if (this.adapter.kind === 'epub' && this.zoom <= 1.001 && z > 1.001) {
      const key = this.boxes.map((b) => b.key).join('/');
      const { x, y, width, height } = this.bookEl.getBoundingClientRect();
      const url = await this.#capture({ x, y, width, height }).catch(() => null);
      if (url) this.minimap.setSnapshot(key, url);
    }
    this.#applyZoom(z, anchor);
  }

  /** Área visível em coordenadas do livro (para o minimapa). */
  visibleRect() {
    const { bookW, bookH } = this.geom;
    const st = this.stage;
    const x = (st.scrollLeft - this.frame.offsetLeft) / this.zoom;
    const y = (st.scrollTop - this.frame.offsetTop) / this.zoom;
    const w = st.clientWidth / this.zoom;
    const h = st.clientHeight / this.zoom;
    const x0 = Math.max(0, x);
    const y0 = Math.max(0, y);
    return { x: x0, y: y0, w: Math.min(bookW, x + w) - x0, h: Math.min(bookH, y + h) - y0 };
  }

  centerOn(nx, ny) {
    const { bookW, bookH } = this.geom;
    const st = this.stage;
    st.scrollLeft = this.frame.offsetLeft + nx * bookW * this.zoom - st.clientWidth / 2;
    st.scrollTop = this.frame.offsetTop + ny * bookH * this.zoom - st.clientHeight / 2;
  }

  /* ================================================================ navegação */

  /** Foto da janela, sem o escuro do abajur. */
  #capture(rect) {
    return this.ambient.capture(rect, (r) => api.capture(r));
  }

  get animOn() {
    return this.prefs.anim && !this.reducedMotion.matches;
  }

  async turn(dir) {
    if (!this.isOpen) return;
    if (this.busy) {
      this.pending = dir;
      this.flipCtl?.finish();
      return;
    }
    const can = dir === 'next' ? this.adapter.canNext() : this.adapter.canPrev();
    if (!can) return;
    this.busy = true;
    this.#setCue(null);
    try {
      if (this.animOn) {
        // Sem zoom, esconde a rolagem que a folha girando criaria; com zoom ela já existe.
        if (this.zoom <= 1.001) this.stage.classList.add('no-scroll');
        await flipPage({
          bookEl: this.bookEl,
          viewport: this.stage,
          bookW: this.geom.bookW,
          bookH: this.geom.bookH,
          double: this.double,
          dir,
          duration: this.pending ? 380 : 680,
          capture: (rect) => this.#capture(rect),
          navigate: async () => {
            const moved = await this.adapter[dir]();
            if (moved) this.#afterTurn(dir);
            return moved;
          },
          newFace: () => this.#faceCanvas(dir),
          onStart: (ctl) => (this.flipCtl = ctl),
        });
      } else if (await this.adapter[dir]()) {
        this.#afterTurn(dir);
      }
    } catch (err) {
      console.error(err);
    } finally {
      this.flipCtl = null;
      this.busy = false;
      this.stage.classList.remove('no-scroll');
    }
    if (this.pending) {
      const d = this.pending;
      this.pending = null;
      this.turn(d);
    }
  }

  /** Página nova que aparece desenhada na folha durante a animação (só PDF). */
  #faceCanvas(dir) {
    const idx = this.double ? (dir === 'next' ? 0 : 1) : dir === 'prev' ? 0 : -1;
    const box = this.boxes[idx];
    if (!box) return null;
    const content = this.adapter.contentOf(box);
    if (!content) return null;
    const dpr = devicePixelRatio;
    const c = document.createElement('canvas');
    c.width = Math.round(box.w * dpr);
    c.height = Math.round(box.h * dpr);
    const ctx = c.getContext('2d');
    ctx.fillStyle = '#fbf9f4';
    ctx.fillRect(0, 0, c.width, c.height);
    ctx.drawImage(content.canvas, content.x * dpr, content.y * dpr, content.w * dpr, content.h * dpr);
    ctx.globalCompositeOperation = 'multiply';
    ctx.drawImage(box.ink.hl, 0, 0, c.width, c.height);
    ctx.globalCompositeOperation = 'source-over';
    ctx.drawImage(box.ink.ink, 0, 0, c.width, c.height);
    return c;
  }

  async #jump(fn) {
    if (this.busy) return;
    this.busy = true;
    try {
      await fn();
      this.#afterNav();
    } finally {
      this.busy = false;
    }
  }

  #afterTurn(dir) {
    if (dir === 'next') this.tracker.turned(this.double ? 2 : 1);
    this.#afterNav();
  }

  #afterNav() {
    const keys = this.adapter.keys();
    this.boxes.forEach((b, i) => {
      b.key = keys[i] ?? null;
      b.ink.draw(this.store.get(b.key));
      this.#renderNotes(b);
    });
    this.#updateFooter();
    this.#updateHistoryButtons();
    this.minimap.schedule(true);
    this.#scheduleSave();
  }

  #updateFooter() {
    if (!this.adapter) return;
    const seek = $('seek');
    if (document.activeElement !== seek || !this.seeking) seek.value = String(Math.round(this.adapter.progress() * 1000));
    seek.style.setProperty('--fill-to', Number(seek.value) / 10 + '%');
    $('page-label').textContent = this.adapter.label();
    seek.disabled = this.adapter.kind === 'epub' && !this.adapter.locationsReady;
  }

  /* ================================================================ ferramentas */

  #setTool(t) {
    this.tool = t;
    this.stage.className = `stage tool-${t}` + (this.zoom > 1.001 ? ' zoomed' : '');
    document.querySelectorAll('.tool[data-tool]').forEach((b) => b.setAttribute('aria-checked', String(b.dataset.tool === t)));
    this.#renderToolOptions();
  }

  #renderToolOptions() {
    const sw = $('swatches');
    const sz = $('sizes');
    const t = this.tool;
    const prefs = this.prefs.tools[t];
    const colors = t === 'pen' || t === 'line' ? PEN_COLORS : t === 'highlighter' ? HL_COLORS : t === 'note' ? NOTE_COLORS : null;
    sw.replaceChildren();
    sw.hidden = !colors;
    for (const c of colors || []) {
      const b = document.createElement('button');
      b.className = 'swatch';
      b.style.background = c;
      b.title = 'Cor';
      b.setAttribute('role', 'radio');
      b.setAttribute('aria-checked', String(prefs.color === c));
      b.addEventListener('click', () => {
        prefs.color = c;
        this.#savePrefs();
        this.#renderToolOptions();
      });
      sw.appendChild(b);
    }
    const sizes = SIZES[t];
    sz.replaceChildren();
    sz.hidden = !sizes;
    (sizes || []).forEach((_, i) => {
      const b = document.createElement('button');
      b.className = 'size-btn';
      b.title = ['Fino', 'Médio', 'Grosso'][i];
      b.setAttribute('role', 'radio');
      b.setAttribute('aria-checked', String(prefs.size === i));
      const d = [5, 9, 14][i];
      b.innerHTML = `<i style="width:${d}px;height:${d}px"></i>`;
      b.addEventListener('click', () => {
        prefs.size = i;
        this.#savePrefs();
        this.#renderToolOptions();
      });
      sz.appendChild(b);
    });
  }

  #savePrefs() {
    localStorage.setItem(PREFS_KEY, JSON.stringify(this.prefs));
  }

  #visibleKeys() {
    return this.boxes.map((b) => b.key).filter(Boolean);
  }

  #updateHistoryButtons() {
    if (!this.store) return;
    const keys = this.#visibleKeys();
    $('btn-undo').disabled = !this.store.undoStack.length;
    $('btn-redo').disabled = !this.store.redoStack.length;
    $('btn-restore').disabled = !this.store.canRestore(keys);
    $('btn-clear').disabled = !this.store.hasContent(keys);
  }

  async #history(kind) {
    const keys = kind === 'undo' ? this.store.undo() : this.store.redo();
    if (!keys) return;
    // Se a mudança foi em outra página, leva o leitor até ela.
    const visible = new Set(this.#visibleKeys());
    if (!keys.some((k) => visible.has(k))) {
      const pos = this.adapter.keyToPosition(keys[0]);
      await this.#jump(() => this.adapter.go(pos));
    }
  }

  #onNotesChanged(keys) {
    for (const b of this.boxes) {
      if (keys.includes(b.key)) {
        b.ink.draw(this.store.get(b.key));
        this.#renderNotes(b);
      }
    }
    this.#updateHistoryButtons();
    this.minimap.schedule(true);
    this.#scheduleSave();
  }

  /* ================================================================ palco: cliques, desenho */

  #boxAt(x, y) {
    for (const b of this.boxes) {
      const r = b.el.getBoundingClientRect();
      if (x >= r.left && x <= r.right && y >= r.top && y <= r.bottom) {
        return { box: b, nx: (x - r.left) / r.width, ny: (y - r.top) / r.height, rect: r };
      }
    }
    return null;
  }

  #sideAt(x) {
    const r = this.zoom > 1.001 ? this.stage.getBoundingClientRect() : this.bookEl.getBoundingClientRect();
    return x < r.left + r.width / 2 ? 'prev' : 'next';
  }

  #setCue(side) {
    this.stage.classList.toggle('hover-prev', side === 'prev');
    this.stage.classList.toggle('hover-next', side === 'next');
  }

  #wireStage() {
    const st = this.stage;
    st.tabIndex = -1;
    let g = null; // gesto em andamento

    st.addEventListener('pointerdown', (e) => {
      if (e.button !== 0 || !this.isOpen || e.target.closest('.sticky')) return;
      if (this.busy && this.tool !== 'nav') {
        // A página já trocou e só falta a animação: termina na hora e deixa desenhar.
        if (!this.flipCtl) return;
        this.flipCtl.finish();
      }
      st.setPointerCapture(e.pointerId);
      const hit = this.#boxAt(e.clientX, e.clientY);

      if (this.tool === 'nav') {
        g = { kind: 'nav', x: e.clientX, y: e.clientY, sl: st.scrollLeft, stp: st.scrollTop, moved: false };
        return;
      }
      if (!hit || !hit.box.key) return;
      const { box } = hit;

      if (this.tool === 'note') {
        this.#addNote(box, hit.nx, hit.ny);
        return;
      }
      const snap = this.store.snapshot([box.key]);
      if (this.tool === 'eraser') {
        g = { kind: 'erase', box, snap };
        this.#eraseAt(box, e.clientX, e.clientY);
        return;
      }
      const prefs = this.prefs.tools[this.tool];
      const width = SIZES[this.tool][prefs.size] / box.w;
      g = {
        kind: 'draw',
        box,
        snap,
        stroke: { tool: this.tool, color: prefs.color, width: round4(width), points: [[round4(hit.nx), round4(hit.ny)]] },
      };
      box.ink.draw(this.store.get(box.key), g.stroke);
    });

    st.addEventListener('pointermove', (e) => {
      if (!g) {
        if (this.tool === 'nav' && this.isOpen && !this.busy) {
          const side = this.#sideAt(e.clientX);
          const ok = side === 'next' ? this.adapter.canNext() : this.adapter.canPrev();
          this.#setCue(ok && !e.target.closest('.sticky') && this.zoom <= 1.001 ? side : null);
        }
        return;
      }
      if (g.kind === 'nav') {
        const dx = e.clientX - g.x;
        const dy = e.clientY - g.y;
        if (Math.hypot(dx, dy) > 5) g.moved = true;
        if (g.moved && this.zoom > 1.001) {
          st.classList.add('panning');
          st.scrollLeft = g.sl - dx;
          st.scrollTop = g.stp - dy;
        }
      } else if (g.kind === 'draw') {
        const r = g.box.el.getBoundingClientRect();
        const p = [round4((e.clientX - r.left) / r.width), round4((e.clientY - r.top) / r.height)];
        if (g.stroke.tool === 'line') {
          g.stroke.points = [g.stroke.points[0], p];
        } else {
          const last = g.stroke.points[g.stroke.points.length - 1];
          if (Math.hypot((p[0] - last[0]) * r.width, (p[1] - last[1]) * r.height) < 1.2) return;
          g.stroke.points.push(p);
        }
        this.#drawLive(g);
      } else if (g.kind === 'erase') {
        this.#eraseAt(g.box, e.clientX, e.clientY);
      }
    });

    const end = (e) => {
      if (!g) return;
      const cur = g;
      g = null;
      st.classList.remove('panning');
      if (cur.kind === 'nav') {
        if (!cur.moved && e.type === 'pointerup') this.turn(this.#sideAt(e.clientX));
      } else if (cur.kind === 'draw') {
        this.store.edit(cur.box.key).strokes.push(cur.stroke);
        if (!this.store.commit(cur.snap)) cur.box.ink.draw(this.store.get(cur.box.key));
      } else if (cur.kind === 'erase') {
        this.store.commit(cur.snap);
      }
    };
    st.addEventListener('pointerup', end);
    st.addEventListener('pointercancel', end);
    st.addEventListener('pointerleave', () => !g && this.#setCue(null));

    st.addEventListener(
      'wheel',
      (e) => {
        if (!this.isOpen) return;
        if (e.ctrlKey) {
          e.preventDefault();
          const r = st.getBoundingClientRect();
          const anchor = { x: e.clientX - r.left, y: e.clientY - r.top };
          const z = this.zoom * Math.exp(-e.deltaY * 0.0022);
          this.zoomTo(z, anchor);
        } else if (this.zoom <= 1.001 && Math.abs(e.deltaY) > 30 && !this.wheelLock) {
          // Sem zoom, a rolagem do mouse também vira a página.
          this.wheelLock = true;
          setTimeout(() => (this.wheelLock = false), 450);
          this.turn(e.deltaY > 0 ? 'next' : 'prev');
        }
      },
      { passive: false }
    );
    st.addEventListener('scroll', () => this.minimap.schedule());
  }

  #liveRaf = 0;
  #drawLive(g) {
    if (this.#liveRaf) return;
    this.#liveRaf = requestAnimationFrame(() => {
      this.#liveRaf = 0;
      g.box.ink.draw(this.store.get(g.box.key), g.stroke);
    });
  }

  #eraseAt(box, cx, cy) {
    const r = box.el.getBoundingClientRect();
    const x = ((cx - r.left) / r.width) * box.w;
    const y = ((cy - r.top) / r.height) * box.h;
    const radius = SIZES.eraser[this.prefs.tools.eraser.size] / this.zoom;
    const page = this.store.get(box.key);
    const keep = page.strokes.filter((s) => !strokeHit(s, x, y, radius, box.w, box.h));
    if (keep.length !== page.strokes.length) {
      this.store.edit(box.key).strokes = keep;
      box.ink.draw(this.store.get(box.key));
    }
  }

  /* ================================================================ post-it */

  #addNote(box, nx, ny) {
    const snap = this.store.snapshot([box.key]);
    const w = 180 / box.w;
    const h = 150 / box.h;
    const note = {
      id: crypto.randomUUID(),
      x: round4(Math.min(Math.max(0, nx - 0.02), 1 - w)),
      y: round4(Math.min(Math.max(0, ny - 0.02), 1 - h)),
      w: round4(w),
      h: round4(h),
      color: this.prefs.tools.note.color,
      text: '',
    };
    this.store.edit(box.key).notes.push(note);
    this.store.commit(snap);
    const ta = box.ink.notes.querySelector(`[data-id="${note.id}"] textarea`);
    ta?.focus();
  }

  #renderNotes(box) {
    const layer = box.ink.notes;
    const notes = this.store.get(box.key).notes;
    const existing = new Map([...layer.children].map((el) => [el.dataset.id, el]));
    for (const note of notes) {
      const el = existing.get(note.id);
      if (el) {
        el._update(note);
        existing.delete(note.id);
      } else layer.appendChild(this.#sticky(box, note));
    }
    for (const el of existing.values()) el.remove();
  }

  #sticky(box, note) {
    const el = document.createElement('div');
    el.className = 'sticky';
    el.dataset.id = note.id;
    const place = (n) =>
      Object.assign(el.style, {
        left: n.x * 100 + '%',
        top: n.y * 100 + '%',
        width: n.w * 100 + '%',
        height: n.h * 100 + '%',
        background: n.color,
      });
    el.innerHTML = `<div class="sticky-head">
        <button class="color" title="Trocar cor"><span class="dot"></span></button>
        <button class="del" title="Remover post-it">${icon('close', 13)}</button>
      </div>
      <textarea placeholder="Escreva aqui…" spellcheck="false"></textarea>
      <div class="grip" title="Redimensionar"></div>`;
    const ta = el.querySelector('textarea');
    el._update = (n) => {
      place(n);
      el.querySelector('.dot').style.background = NOTE_COLORS[(NOTE_COLORS.indexOf(n.color) + 1) % NOTE_COLORS.length];
      if (document.activeElement !== ta && ta.value !== n.text) ta.value = n.text;
    };
    el._update(note);

    const live = () => this.store.edit(box.key).notes.find((n) => n.id === note.id);
    let textSnap = null;
    ta.addEventListener('focus', () => (textSnap = this.store.snapshot([box.key])));
    ta.addEventListener('input', () => {
      const n = live();
      if (n) n.text = ta.value;
      this.#scheduleSave();
    });
    ta.addEventListener('blur', () => {
      if (textSnap) this.store.commit(textSnap);
      textSnap = null;
    });

    el.querySelector('.del').addEventListener('click', () => {
      const snap = this.store.snapshot([box.key]);
      const page = this.store.edit(box.key);
      page.notes = page.notes.filter((n) => n.id !== note.id);
      this.store.commit(snap);
    });
    el.querySelector('.color').addEventListener('click', () => {
      const snap = this.store.snapshot([box.key]);
      const n = live();
      n.color = NOTE_COLORS[(NOTE_COLORS.indexOf(n.color) + 1) % NOTE_COLORS.length];
      this.store.commit(snap);
    });

    // Arrastar pelo topo / redimensionar pelo canto.
    const drag = (handle, mode) => {
      handle.addEventListener('pointerdown', (e) => {
        if (e.target.closest('button') || e.button !== 0) return;
        e.preventDefault();
        e.stopPropagation();
        handle.setPointerCapture(e.pointerId);
        const snap = this.store.snapshot([box.key]);
        const n = live();
        const r = box.el.getBoundingClientRect();
        const start = { x: e.clientX, y: e.clientY, nx: n.x, ny: n.y, nw: n.w, nh: n.h };
        const move = (ev) => {
          const dx = (ev.clientX - start.x) / r.width;
          const dy = (ev.clientY - start.y) / r.height;
          if (mode === 'move') {
            n.x = round4(Math.min(Math.max(0, start.nx + dx), 1 - n.w));
            n.y = round4(Math.min(Math.max(0, start.ny + dy), 1 - n.h));
          } else {
            n.w = round4(Math.min(Math.max(90 / box.w, start.nw + dx), 1 - n.x));
            n.h = round4(Math.min(Math.max(60 / box.h, start.nh + dy), 1 - n.y));
          }
          place(n);
        };
        const up = () => {
          handle.removeEventListener('pointermove', move);
          handle.removeEventListener('pointerup', up);
          handle.removeEventListener('pointercancel', up);
          this.store.commit(snap);
        };
        handle.addEventListener('pointermove', move);
        handle.addEventListener('pointerup', up);
        handle.addEventListener('pointercancel', up);
      });
    };
    drag(el.querySelector('.sticky-head'), 'move');
    drag(el.querySelector('.grip'), 'resize');
    el.addEventListener('pointerdown', (e) => e.stopPropagation());
    el.addEventListener('wheel', (e) => e.stopPropagation());
    return el;
  }

  /* ================================================================ barra, teclado */

  #wireChrome() {
    $('btn-back').addEventListener('click', () => this.close());
    $('btn-single').addEventListener('click', () => this.setDouble(false));
    $('btn-double').addEventListener('click', () => this.setDouble(true));
    $('btn-zoom-in').addEventListener('click', () => this.zoomTo(ZOOMS.find((z) => z > this.zoom + 0.001) ?? 4));
    $('btn-zoom-out').addEventListener('click', () => this.zoomOut());
    $('btn-zoom-reset').addEventListener('click', () => this.zoomTo(1));
    $('btn-full').addEventListener('click', () => api.fullscreen());
    $('btn-light').addEventListener('click', (e) => this.#lightMenu(e.currentTarget));

    const anim = $('chk-anim');
    anim.checked = this.prefs.anim;
    anim.addEventListener('change', () => {
      this.prefs.anim = anim.checked;
      this.#savePrefs();
      if (anim.checked && this.reducedMotion.matches) toast('Seu sistema pede menos movimento, então a animação fica desligada.');
    });

    document.querySelectorAll('.tool[data-tool]').forEach((b) => {
      b.setAttribute('role', 'radio');
      b.addEventListener('click', () => this.#setTool(b.dataset.tool));
    });
    $('btn-undo').addEventListener('click', () => this.#history('undo'));
    $('btn-redo').addEventListener('click', () => this.#history('redo'));
    $('btn-clear').addEventListener('click', () => {
      if (this.store.clear(this.#visibleKeys())) toast('Página limpa. Use Restaurar para trazer de volta.');
    });
    $('btn-restore').addEventListener('click', () => this.store.restore(this.#visibleKeys()));

    const seek = $('seek');
    seek.addEventListener('input', () => {
      this.seeking = true;
      seek.style.setProperty('--fill-to', Number(seek.value) / 10 + '%');
      $('page-label').textContent = this.adapter.label(Number(seek.value) / 1000);
    });
    seek.addEventListener('change', async () => {
      this.seeking = false;
      await this.#jump(() => this.adapter.seek(Number(seek.value) / 1000));
      this.stage.focus({ preventScroll: true });
    });
  }

  #lightMenu(anchor) {
    const mode = this.prefs.light.mode;
    const pick = (m) => () => {
      if (this.prefs.light.mode !== m) this.ambient.setMode(m === 'off' ? this.prefs.light.mode : m);
      this.stage.focus({ preventScroll: true });
    };
    popover(anchor, [
      { label: 'Luz normal', icon: 'sun', checked: mode === 'off', action: pick('off') },
      { label: 'Leitura focada', hint: 'Abajur: a tela escurece e a luz segue o mouse (A)', icon: 'lamp', checked: mode === 'lamp', action: pick('lamp') },
      { label: 'Foco no livro', hint: 'Desfoca o resto da tela (F)', icon: 'focus', checked: mode === 'focus', action: pick('focus') },
    ]);
  }

  #wireKeys() {
    document.addEventListener('keydown', (e) => {
      if (!this.isOpen || document.querySelector('dialog[open]')) return;
      const typing = e.target.closest?.('textarea, input[type=text]');
      if (typing) {
        if (e.key === 'Escape') e.target.blur();
        return;
      }
      if (e.target === $('seek') && e.key.startsWith('Arrow')) return;
      const k = e.key;
      const ctrl = e.ctrlKey || e.metaKey;

      if (ctrl && k.toLowerCase() === 'z') {
        e.preventDefault();
        this.#history(e.shiftKey ? 'redo' : 'undo');
      } else if (ctrl && k.toLowerCase() === 'y') {
        e.preventDefault();
        this.#history('redo');
      } else if (ctrl) {
        if (k === '=' || k === '+') (e.preventDefault(), this.zoomTo(ZOOMS.find((z) => z > this.zoom + 0.001) ?? 4));
        else if (k === '-') (e.preventDefault(), this.zoomOut());
        else if (k === '0') (e.preventDefault(), this.zoomTo(1));
      } else if (k === ' ') {
        e.preventDefault();
        this.turn(e.shiftKey ? 'prev' : 'next');
      } else if (k === 'ArrowRight' || k === 'PageDown') {
        e.preventDefault();
        this.turn('next');
      } else if (k === 'ArrowLeft' || k === 'PageUp') {
        e.preventDefault();
        this.turn('prev');
      } else if (k === 'Home') {
        this.#jump(() => this.adapter.first());
      } else if (k === 'End') {
        this.#jump(() => this.adapter.last());
      } else if (k === '+' || k === '=') {
        this.zoomTo(ZOOMS.find((z) => z > this.zoom + 0.001) ?? 4);
      } else if (k === '-') {
        this.zoomOut();
      } else if (k === '0') {
        this.zoomTo(1);
      } else if (k.toLowerCase() === 'a' && !e.altKey) {
        this.ambient.setMode('lamp');
      } else if (k.toLowerCase() === 'f' && !e.altKey) {
        this.ambient.setMode('focus');
      } else if ((k === '[' || k === ']') && this.ambient.isLamp) {
        this.ambient.setSize(this.prefs.light.size + (k === ']' ? 30 : -30));
      } else if (k.toLowerCase() === 'd') {
        this.setDouble(!this.double);
      } else if (TOOL_KEYS[k.toLowerCase()] && !e.altKey) {
        this.#setTool(TOOL_KEYS[k.toLowerCase()]);
      } else if (k === 'Escape') {
        if (this.tool !== 'nav') this.#setTool('nav');
        else this.close();
      }
    });
  }

  /* ================================================================ salvar */

  #saveTimer = 0;
  #scheduleSave() {
    clearTimeout(this.#saveTimer);
    this.#saveTimer = setTimeout(() => this.#saveNow(), 700);
  }

  async #saveNow() {
    clearTimeout(this.#saveTimer);
    if (!this.adapter || !this.store || !this.book) return;
    const data = { version: 1, position: this.adapter.position(), double: this.double, pages: this.store.serialize() };
    const progress = this.adapter.kind === 'epub' && !this.adapter.locationsReady ? undefined : this.adapter.progress();
    // Chegou ao fim: conta como livro lido (para a meta do ano).
    const patch = progress == null ? null : { progress: Math.round(progress * 1000) / 1000 };
    if (patch && progress >= 0.985 && !this.book.finishedAt) patch.finishedAt = this.book.finishedAt = Date.now();
    await Promise.all([api.saveNotes(this.book.id, data), patch && api.update(this.book.id, patch)]);
  }
}
