// Minimapa no canto superior direito: o livro inteiro em miniatura
// e um retângulo mostrando o pedaço que está na tela com zoom.

export class Minimap {
  constructor(reader) {
    this.r = reader;
    this.el = document.getElementById('minimap');
    this.canvas = document.getElementById('minimap-canvas');
    this.view = document.getElementById('minimap-view');
    this.snapshot = null; // { key, img } — foto do EPUB tirada antes do zoom
    this.raf = 0;

    const go = (e) => {
      const rect = this.canvas.getBoundingClientRect();
      const nx = (e.clientX - rect.left) / rect.width;
      const ny = (e.clientY - rect.top) / rect.height;
      this.r.centerOn(nx, ny);
    };
    this.el.addEventListener('pointerdown', (e) => {
      e.preventDefault();
      this.el.setPointerCapture(e.pointerId);
      go(e);
      const move = (ev) => go(ev);
      const up = () => {
        this.el.removeEventListener('pointermove', move);
        this.el.removeEventListener('pointerup', up);
      };
      this.el.addEventListener('pointermove', move);
      this.el.addEventListener('pointerup', up);
    });
  }

  get visible() {
    return !this.el.hidden;
  }

  setSnapshot(key, url) {
    const img = new Image();
    img.src = url;
    this.snapshot = { key, img };
    img.decode().then(() => this.schedule(true), () => {});
  }

  /** Redesenha na próxima pintura. full = também o conteúdo, não só o retângulo. */
  schedule(full = false) {
    this.full ||= full;
    if (this.raf) return;
    this.raf = requestAnimationFrame(() => {
      this.raf = 0;
      this.#update(this.full);
      this.full = false;
    });
  }

  #update(full) {
    const r = this.r;
    const show = r.zoom > 1.001 && !!r.geom;
    this.el.hidden = !show;
    if (!show) return;
    const { bookW, bookH } = r.geom;
    const maxW = r.double ? 200 : 130;
    const maxH = 200;
    const s = Math.min(maxW / bookW, maxH / bookH);
    const W = Math.round(bookW * s);
    const H = Math.round(bookH * s);
    const dpr = devicePixelRatio;
    if (this.canvas.width !== Math.round(W * dpr) || this.canvas.height !== Math.round(H * dpr)) {
      this.canvas.width = Math.round(W * dpr);
      this.canvas.height = Math.round(H * dpr);
      this.canvas.style.width = W + 'px';
      this.canvas.style.height = H + 'px';
      full = true;
    }
    if (full) this.#drawContent(s * dpr);

    // Retângulo do trecho visível.
    const v = r.visibleRect(); // em coordenadas do livro
    const pad = 6;
    Object.assign(this.view.style, {
      left: pad + v.x * s + 'px',
      top: pad + v.y * s + 'px',
      width: Math.max(4, v.w * s) + 'px',
      height: Math.max(4, v.h * s) + 'px',
    });
  }

  #drawContent(k) {
    const r = this.r;
    const ctx = this.canvas.getContext('2d');
    ctx.clearRect(0, 0, this.canvas.width, this.canvas.height);
    const snapKey = r.boxes.map((b) => b.key).join('/');
    if (r.adapter.kind === 'epub' && this.snapshot?.key === snapKey && this.snapshot.img.complete) {
      ctx.drawImage(this.snapshot.img, 0, 0, this.canvas.width, this.canvas.height);
      return;
    }
    for (const b of r.boxes) {
      if (!b.key) continue;
      const x = b.x * k;
      const w = b.w * k;
      const h = b.h * k;
      ctx.fillStyle = '#fbf9f4';
      ctx.fillRect(x, 0, w, h);
      const c = r.adapter.contentOf(b);
      if (c) {
        ctx.drawImage(c.canvas, x + c.x * k, c.y * k, c.w * k, c.h * k);
      } else {
        // EPUB sem foto: linhas de texto sugeridas.
        ctx.fillStyle = 'rgba(40,40,35,.18)';
        const cols = r.double ? 2 : 1;
        const colW = w / cols;
        for (let col = 0; col < cols; col++) {
          for (let y = h * 0.1; y < h * 0.9; y += Math.max(3, h * 0.035)) {
            ctx.fillRect(x + col * colW + colW * 0.12, y, colW * 0.76, Math.max(1, h * 0.012));
          }
        }
      }
      ctx.save();
      ctx.globalCompositeOperation = 'multiply';
      ctx.drawImage(b.ink.hl, x, 0, w, h);
      ctx.restore();
      ctx.drawImage(b.ink.ink, x, 0, w, h);
    }
  }
}
