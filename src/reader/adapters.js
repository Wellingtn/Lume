import { openPdf, ePub } from '../lib/pdf.js';
import { canvasScale } from './ink.js';

/* =====================================================================
   PDF — cada página do PDF é uma "caixa". Em duas páginas a capa fica
   sozinha à direita, como num livro de verdade: [–,1] [2,3] [4,5] …
   ===================================================================== */
export class PdfAdapter {
  kind = 'pdf';

  async open(buf) {
    this.pdf = await openPdf(buf);
    this.count = this.pdf.numPages;
    const p1 = await this.pdf.getPage(1);
    const vp = p1.getViewport({ scale: 1 });
    this.aspect = vp.width / vp.height;
    this.zoom = 1;
    this.spreadIdx = 0;
    const meta = await this.pdf.getMetadata().catch(() => null);
    return { title: meta?.info?.Title || '' };
  }

  pageAspect() {
    return this.aspect;
  }

  boxSpecs(double) {
    return double ? ['left', 'right'] : ['single'];
  }

  #spreads() {
    const n = this.count;
    const out = [];
    if (!this.double) {
      for (let i = 1; i <= n; i++) out.push([i]);
      return out;
    }
    out.push([null, 1]);
    for (let i = 2; i <= n; i += 2) out.push([i, i + 1 <= n ? i + 1 : null]);
    return out;
  }

  /** Monta as caixas recém-criadas pelo leitor. */
  async attach(boxes, { double }) {
    const position = this.position();
    this.boxes = boxes;
    this.double = double;
    this.spreads = this.#spreads();
    for (const b of boxes) {
      b.canvas = document.createElement('canvas');
      b.canvas.className = 'pdf-canvas';
      b.el.prepend(b.canvas);
      b.token = 0;
    }
    this.#locate(position || 1);
  }

  #locate(page) {
    const i = this.spreads.findIndex((s) => s.includes(page));
    this.spreadIdx = Math.max(0, i);
  }

  pages() {
    return this.spreads?.[this.spreadIdx] || [];
  }

  keys() {
    return this.pages().map((p) => (p ? 'p' + p : null));
  }

  position() {
    return this.pages().find(Boolean) || null;
  }

  keyToPosition(key) {
    return Number(key.slice(1));
  }

  async go(page) {
    this.#locate(Math.min(Math.max(1, Number(page) || 1), this.count));
    await this.render();
  }

  canNext() {
    return this.spreadIdx < this.spreads.length - 1;
  }
  canPrev() {
    return this.spreadIdx > 0;
  }

  async next() {
    if (!this.canNext()) return false;
    this.spreadIdx++;
    await this.render();
    return true;
  }

  async prev() {
    if (!this.canPrev()) return false;
    this.spreadIdx--;
    await this.render();
    return true;
  }

  async first() {
    this.spreadIdx = 0;
    await this.render();
  }
  async last() {
    this.spreadIdx = this.spreads.length - 1;
    await this.render();
  }

  progress() {
    return this.spreads.length > 1 ? this.spreadIdx / (this.spreads.length - 1) : 1;
  }

  label(fraction) {
    const pages = fraction == null ? this.pages().filter(Boolean) : this.spreads[this.#idxFor(fraction)].filter(Boolean);
    const shown = pages.length === 2 ? `${pages[0]}–${pages[1]}` : String(pages[0]);
    return `Página ${shown} de ${this.count}`;
  }

  #idxFor(f) {
    return Math.round(f * (this.spreads.length - 1));
  }

  async seek(f) {
    this.spreadIdx = this.#idxFor(f);
    await this.render();
  }

  setZoom(z) {
    this.zoom = z;
    return this.render();
  }

  async render() {
    const pages = this.pages();
    await Promise.all(this.boxes.map((b, i) => this.#renderBox(b, pages[i] ?? null)));
  }

  async #renderBox(box, n) {
    const token = ++box.token;
    box.el.classList.toggle('empty', !n);
    if (!n) {
      box.canvas.hidden = true;
      return;
    }
    const page = await this.pdf.getPage(n);
    if (token !== box.token) return;
    const vp1 = page.getViewport({ scale: 1 });
    const fit = Math.min(box.w / vp1.width, box.h / vp1.height);
    const dispW = vp1.width * fit;
    const dispH = vp1.height * fit;
    const scale = fit * canvasScale(dispW, dispH, this.zoom * devicePixelRatio);
    const vp = page.getViewport({ scale });

    // Renderiza fora da tela e só então troca, para não piscar.
    const off = document.createElement('canvas');
    off.width = Math.round(vp.width);
    off.height = Math.round(vp.height);
    const octx = off.getContext('2d');
    octx.fillStyle = '#fff';
    octx.fillRect(0, 0, off.width, off.height);
    box.task?.cancel();
    box.task = page.render({ canvasContext: octx, canvas: off, viewport: vp });
    try {
      await box.task.promise;
    } catch (err) {
      if (err?.name === 'RenderingCancelledException') return;
      throw err;
    }
    if (token !== box.token) return;
    const c = box.canvas;
    c.width = off.width;
    c.height = off.height;
    c.getContext('2d').drawImage(off, 0, 0);
    Object.assign(c.style, {
      width: dispW + 'px',
      height: dispH + 'px',
      left: (box.w - dispW) / 2 + 'px',
      top: (box.h - dispH) / 2 + 'px',
    });
    c.hidden = false;
  }

  /** Conteúdo da caixa para compor a face da folha e o minimapa. */
  contentOf(box) {
    if (!box.canvas || box.canvas.hidden) return null;
    const c = box.canvas;
    return { canvas: c, x: parseFloat(c.style.left) || 0, y: parseFloat(c.style.top) || 0, w: parseFloat(c.style.width), h: parseFloat(c.style.height) };
  }

  destroy() {
    this.boxes?.forEach((b) => b.task?.cancel());
    this.pdf?.close();
  }
}

/* =====================================================================
   EPUB — o texto reflui, então uma única caixa cobre o livro inteiro
   (o epub.js cuida de dividir em duas colunas no modo duas páginas).
   As anotações ficam presas à posição (CFI) + modo de visualização.
   ===================================================================== */
export class EpubAdapter {
  kind = 'epub';

  async open(buf) {
    this.book = ePub()(buf);
    await this.book.ready;
    this.locationsReady = false;
    this.waiters = [];
    this.location = null;
    // Gerar as "páginas" do EPUB pode levar alguns segundos; roda em segundo plano.
    this.book.locations
      .generate(1100)
      .then(() => {
        this.locationsReady = true;
        this.onChange?.();
      })
      .catch(() => {});
    return { title: this.book.packaging?.metadata?.title || '' };
  }

  pageAspect() {
    return 0.66;
  }

  boxSpecs(double) {
    return [double ? 'spread' : 'single'];
  }

  async attach(boxes, { double, width, height }) {
    const cfi = this.location?.start?.cfi;
    this.rendition?.destroy();
    this.boxes = boxes;
    this.double = double;
    const host = document.createElement('div');
    host.className = 'epub-host';
    boxes[0].el.prepend(host);
    this.rendition = this.book.renderTo(host, {
      width,
      height,
      spread: double ? 'always' : 'none',
      minSpreadWidth: 0,
      flow: 'paginated',
      allowScriptedContent: false,
    });
    this.rendition.themes.default({
      html: { background: 'transparent !important' },
      body: { background: 'transparent !important', 'line-height': '1.55 !important' },
    });
    // Texto claro ou escuro conforme a aparência do app (modo escuro: página escura).
    this.rendition.themes.register('claro', {
      body: { color: '#1d1d1f !important' },
      a: { color: '#0066cc !important' },
      '::selection': { background: 'rgba(0,113,227,.25)' },
    });
    this.rendition.themes.register('escuro', {
      body: { color: '#e5e5ea !important' },
      a: { color: '#4ea1ff !important' },
      '::selection': { background: 'rgba(10,132,255,.35)' },
    });
    const dark = matchMedia('(prefers-color-scheme: dark)');
    const pick = () => this.rendition?.themes.select(dark.matches ? 'escuro' : 'claro');
    pick();
    dark.onchange = pick;
    // O mouse dentro do iframe não chega à janela: repassa a posição (o abajur segue).
    this.rendition.hooks.content.register((contents) => {
      const doc = contents.document;
      doc.addEventListener(
        'pointermove',
        (e) => {
          const fe = doc.defaultView?.frameElement;
          if (!fe) return;
          const r = fe.getBoundingClientRect();
          const s = r.width / (fe.offsetWidth || r.width || 1);
          window.dispatchEvent(new CustomEvent('estante:pointer', { detail: { x: r.left + e.clientX * s, y: r.top + e.clientY * s } }));
        },
        { passive: true }
      );
    });
    this.rendition.on('relocated', (loc) => {
      this.location = loc;
      const w = this.waiters;
      this.waiters = [];
      w.forEach((fn) => fn());
    });
    this.pendingCfi = cfi;
  }

  #nextRelocation() {
    return new Promise((res) => {
      this.waiters.push(res);
      setTimeout(res, 1500);
    });
  }

  keys() {
    const cfi = this.location?.start?.cfi;
    return [cfi ? `${cfi}|${this.double ? 2 : 1}` : null];
  }

  position() {
    return this.location?.start?.cfi || this.pendingCfi || null;
  }

  keyToPosition(key) {
    return key.replace(/\|\d$/, '');
  }

  async go(cfi) {
    const wait = this.#nextRelocation();
    await this.rendition.display(cfi || this.pendingCfi || undefined).catch(() => this.rendition.display());
    this.pendingCfi = null;
    await wait;
  }

  canNext() {
    return !this.location?.atEnd;
  }
  canPrev() {
    return !this.location?.atStart;
  }

  async #move(fn) {
    const before = this.location?.start?.cfi;
    const wait = this.#nextRelocation();
    await fn();
    await wait;
    return this.location?.start?.cfi !== before;
  }

  next() {
    if (!this.canNext()) return Promise.resolve(false);
    return this.#move(() => this.rendition.next());
  }

  prev() {
    if (!this.canPrev()) return Promise.resolve(false);
    return this.#move(() => this.rendition.prev());
  }

  async first() {
    await this.go(this.book.spine.first()?.href);
  }
  async last() {
    await this.go(this.book.spine.last()?.href);
  }

  progress() {
    const cfi = this.location?.start?.cfi;
    if (!this.locationsReady || !cfi) return 0;
    return this.book.locations.percentageFromCfi(cfi) || 0;
  }

  label(fraction) {
    if (!this.locationsReady) return 'Calculando páginas…';
    const f = fraction ?? this.progress();
    const total = this.book.locations.length();
    const loc = Math.max(1, Math.round(f * total));
    return `${Math.round(f * 100)}% · posição ${loc} de ${total}`;
  }

  async seek(f) {
    if (!this.locationsReady) return;
    await this.go(this.book.locations.cfiFromPercentage(f));
  }

  async resize(width, height) {
    const wait = this.#nextRelocation();
    this.rendition.resize(width, height);
    await wait;
  }

  setZoom() {
    return Promise.resolve();
  }

  contentOf() {
    return null; // o conteúdo do EPUB vive num iframe e não dá para desenhar direto.
  }

  destroy() {
    this.rendition?.destroy();
    this.book?.destroy();
  }
}
