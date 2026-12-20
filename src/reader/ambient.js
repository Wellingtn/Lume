// Luz da leitura: modo normal, abajur (a tela escurece e só um círculo de luz
// segue o mouse) e foco no livro (o resto da tela fica desfocado e apagado).
//
// O abajur é um <canvas> em tela cheia com mix-blend-mode: multiply. Cada pixel
// do canvas é o quanto de luz chega naquele ponto (por canal, para a luz ser
// quente). Como a animação de página "fotografa" a janela, a foto sai com o
// escuro do abajur; `clean()` divide a foto pelo próprio canvas e devolve a
// página como ela é, sem escurecer duas vezes.

const WARM = [255, 240, 214]; // cor da luz do abajur
const DUSK = [1, 0.9, 0.74]; // o escuro também puxa para o quente

export const LAMP_SIZE = { min: 90, max: 520 };
export const LAMP_POWER = { min: 0.35, max: 0.94 };

export class Ambient {
  /**
   * @param {object} o
   * @param {HTMLElement} o.view   tela do leitor (recebe as classes de modo)
   * @param {object} o.prefs       { mode, size, power } — alterado aqui
   * @param {() => void} o.onChange salvar preferências
   */
  constructor({ view, prefs, onChange }) {
    this.view = view;
    this.prefs = prefs;
    this.onChange = onChange;
    this.active = false;
    this.x = innerWidth / 2;
    this.y = innerHeight / 2;
    this.hold = 0;
    this.raf = 0;

    this.canvas = document.createElement('canvas');
    this.canvas.className = 'lamp-dark';
    this.canvas.hidden = true;
    this.canvas.setAttribute('aria-hidden', 'true');
    this.ctx = this.canvas.getContext('2d', { willReadFrequently: true });
    this.panel = this.#buildPanel();
    const layer = document.getElementById('popover-layer');
    document.body.insertBefore(this.canvas, layer);
    document.body.insertBefore(this.panel, layer);

    const move = (x, y) => {
      this.x = x;
      this.y = y;
      if (this.isLamp && !this.hold) this.#schedule();
    };
    addEventListener('pointermove', (e) => move(e.clientX, e.clientY), { passive: true });
    // O EPUB vive num iframe: ele repassa o mouse por este evento.
    addEventListener('estante:pointer', (e) => move(e.detail.x, e.detail.y));
    addEventListener('resize', () => this.isLamp && this.#schedule());
  }

  get mode() {
    return this.prefs.mode;
  }
  get isLamp() {
    return this.active && this.prefs.mode === 'lamp';
  }

  /** Liga/desliga junto com o leitor. */
  setActive(on) {
    this.active = on;
    this.#apply();
  }

  setMode(mode) {
    this.prefs.mode = this.prefs.mode === mode ? 'off' : mode;
    this.onChange();
    this.#apply();
  }

  setSize(px) {
    this.prefs.size = Math.round(Math.min(LAMP_SIZE.max, Math.max(LAMP_SIZE.min, px)));
    this.sizeInput.value = this.prefs.size;
    this.onChange();
    this.#schedule();
  }

  setPower(v) {
    this.prefs.power = Math.min(LAMP_POWER.max, Math.max(LAMP_POWER.min, v));
    this.powerInput.value = Math.round(this.prefs.power * 100);
    this.onChange();
    this.#schedule();
  }

  #apply() {
    const mode = this.active ? this.prefs.mode : 'off';
    this.view.classList.toggle('light-lamp', mode === 'lamp');
    this.view.classList.toggle('light-focus', mode === 'focus');
    this.canvas.hidden = mode !== 'lamp';
    this.panel.hidden = mode !== 'lamp';
    if (mode === 'lamp') {
      this.sizeInput.value = this.prefs.size;
      this.powerInput.value = Math.round(this.prefs.power * 100);
      this.#draw();
    }
  }

  #schedule() {
    if (this.raf || !this.isLamp) return;
    this.raf = requestAnimationFrame(() => {
      this.raf = 0;
      this.#draw();
    });
  }

  #draw() {
    const c = this.canvas;
    const w = innerWidth;
    const h = innerHeight;
    if (c.width !== w || c.height !== h) {
      c.width = w;
      c.height = h;
    }
    const ctx = this.ctx;
    const r = this.prefs.size;
    const dark = 1 - this.prefs.power;
    const at = (k) => WARM.map((v, i) => Math.round(v * (1 - k) + 255 * dark * DUSK[i] * k));
    const g = ctx.createRadialGradient(this.x, this.y, 0, this.x, this.y, r * 1.55);
    // Centro cheio de luz e borda macia (smoothstep), como a luz de uma cúpula.
    for (let i = 0; i <= 10; i++) {
      const t = i / 10;
      const u = Math.min(1, Math.max(0, (t - 0.42) / 0.58));
      const k = u * u * (3 - 2 * u);
      const [R, G, B] = at(k);
      g.addColorStop(t, `rgb(${R},${G},${B})`);
    }
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, w, h);
  }

  /**
   * Fotografa um pedaço da janela sem o escuro do abajur.
   * @param {(rect: object) => Promise<string|null>} capture
   */
  async capture(rect, capture) {
    if (!this.isLamp) return capture(rect);
    this.hold++;
    try {
      const url = await capture(rect);
      return url ? await this.#clean(url, rect) : url;
    } finally {
      this.hold--;
      this.#schedule();
    }
  }

  async #clean(url, rect) {
    const img = new Image();
    img.src = url;
    await img.decode();
    const w = img.naturalWidth;
    const h = img.naturalHeight;
    const out = document.createElement('canvas');
    out.width = w;
    out.height = h;
    const ctx = out.getContext('2d', { willReadFrequently: true });
    // Mesmo arredondamento do processo principal.
    const x = Math.max(0, Math.round(rect.x));
    const y = Math.max(0, Math.round(rect.y));
    const rw = Math.max(1, Math.round(rect.width));
    const rh = Math.max(1, Math.round(rect.height));
    ctx.drawImage(this.canvas, x, y, rw, rh, 0, 0, w, h);
    const light = ctx.getImageData(0, 0, w, h).data;
    ctx.drawImage(img, 0, 0);
    const shot = ctx.getImageData(0, 0, w, h);
    const p = shot.data;
    for (let i = 0; i < p.length; i += 4) {
      p[i] = Math.min(255, (p[i] * 255) / Math.max(1, light[i]));
      p[i + 1] = Math.min(255, (p[i + 1] * 255) / Math.max(1, light[i + 1]));
      p[i + 2] = Math.min(255, (p[i + 2] * 255) / Math.max(1, light[i + 2]));
    }
    ctx.putImageData(shot, 0, 0);
    return out.toDataURL('image/jpeg', 0.94);
  }

  #buildPanel() {
    const panel = document.createElement('div');
    panel.className = 'lamp-panel';
    panel.hidden = true;
    panel.setAttribute('role', 'group');
    panel.setAttribute('aria-label', 'Ajustes do abajur');
    panel.innerHTML = `
      <label class="lamp-ctl" title="Tamanho da luz ( [ e ] )">
        <input type="range" class="lamp-range" data-k="size" min="${LAMP_SIZE.min}" max="${LAMP_SIZE.max}" step="10" aria-label="Tamanho da luz">
        <span class="lamp-ico size" aria-hidden="true"><i></i><i></i></span>
        <span class="lamp-name">Tamanho</span>
      </label>
      <label class="lamp-ctl" title="Quanto o resto da tela escurece">
        <input type="range" class="lamp-range" data-k="power" min="${Math.round(LAMP_POWER.min * 100)}" max="${Math.round(LAMP_POWER.max * 100)}" step="1" aria-label="Intensidade do escuro">
        <span class="lamp-ico power" aria-hidden="true"></span>
        <span class="lamp-name">Escuro</span>
      </label>`;
    this.sizeInput = panel.querySelector('[data-k=size]');
    this.powerInput = panel.querySelector('[data-k=power]');
    this.sizeInput.addEventListener('input', () => this.setSize(Number(this.sizeInput.value)));
    this.powerInput.addEventListener('input', () => this.setPower(Number(this.powerInput.value) / 100));
    // Mexer nos ajustes não deve virar página nem rabiscar.
    panel.addEventListener('pointerdown', (e) => e.stopPropagation());
    panel.addEventListener('keydown', (e) => {
      if (e.key.startsWith('Arrow') || e.key === 'Home' || e.key === 'End' || e.key.startsWith('Page')) e.stopPropagation();
    });
    return panel;
  }
}
