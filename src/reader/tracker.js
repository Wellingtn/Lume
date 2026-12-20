// Conta o tempo de leitura e as páginas viradas do livro aberto.
//
// Só conta enquanto a janela está visível e em foco e houve sinal de vida
// recente (mouse, teclado, página virada): ler sem mexer em nada por mais de
// IDLE segundos é tratado como pausa. Manda os números para o processo
// principal a cada FLUSH segundos e ao fechar o livro.

const api = window.estante;
const IDLE = 180;
const FLUSH = 30;

export function today(d = new Date()) {
  const p = (n) => String(n).padStart(2, '0');
  return `${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())}`;
}

export class Tracker {
  constructor({ onGoalReached } = {}) {
    this.onGoalReached = onGoalReached;
    this.onProgress = null;
    this.bookId = null;
    this.sec = 0;
    this.pages = 0;
    this.lastActive = 0;
    this.timer = 0;
    this.sinceFlush = 0;
    const poke = () => (this.lastActive = Date.now());
    for (const ev of ['pointermove', 'pointerdown', 'keydown', 'wheel']) addEventListener(ev, poke, { passive: true, capture: true });
    // O EPUB vive num iframe: o leitor repassa o movimento do mouse.
    addEventListener('estante:pointer', poke);
  }

  start(bookId) {
    this.stop();
    this.bookId = bookId;
    this.lastActive = Date.now();
    this.timer = setInterval(() => this.#tick(), 1000);
    // Tempo de hoje já guardado + meta, para a barrinha do canto.
    api.getStats().then((s) => {
      this.base = s.days[today()]?.sec || 0;
      this.goalSec = (s.goals?.dailyMinutes || 0) * 60;
      this.#meter();
    });
  }

  #meter() {
    if (!this.goalSec) return;
    const sec = (this.base || 0) + this.sec;
    this.onProgress?.(Math.min(1, sec / this.goalSec), sec, this.goalSec);
  }

  /** Página(s) virada(s) para a frente. */
  turned(n = 1) {
    if (!this.bookId) return;
    this.pages += n;
    this.lastActive = Date.now();
  }

  #tick() {
    const active = document.visibilityState === 'visible' && document.hasFocus() && Date.now() - this.lastActive < IDLE * 1000;
    if (active) {
      this.sec++;
      if (this.sec % 5 === 0) this.#meter();
    }
    if (++this.sinceFlush >= FLUSH) this.flush();
  }

  async flush(bookId = this.bookId) {
    this.sinceFlush = 0;
    const { sec, pages } = this;
    if (!bookId || (!sec && !pages)) return;
    this.sec = 0;
    this.pages = 0;
    const day = today();
    const before = this.lastStats?.days?.[day]?.sec ?? null;
    const s = await api.addStats(day, bookId, sec, pages);
    this.lastStats = s;
    this.base = s.days[day]?.sec || 0;
    this.goalSec = (s.goals?.dailyMinutes || 0) * 60;
    const goal = (s.goals?.dailyMinutes || 0) * 60;
    const now = s.days[day]?.sec || 0;
    const prev = before ?? now - sec;
    if (goal && prev < goal && now >= goal) this.onGoalReached?.(s.goals.dailyMinutes);
  }

  async stop() {
    clearInterval(this.timer);
    this.timer = 0;
    const id = this.bookId;
    this.bookId = null; // antes do await: um start() logo em seguida não pode ser desfeito
    await this.flush(id);
  }
}
