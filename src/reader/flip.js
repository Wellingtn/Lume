// Animação da folha virando sobre a lombada.
//
// 1. Fotografa o livro como está (página atual, com anotações).
// 2. Cobre o livro com a foto e troca a página por baixo.
// 3. Gira uma "folha" em 3D: a frente é a página antiga, o verso é a nova.
//
// Duas páginas, avançar:  [A esq fixa][folha: frente=A dir, verso=nova esq] → gira para a esquerda
// Duas páginas, voltar:   [folha: verso=A esq, frente=nova dir][A dir fixa]   → gira para a direita
// Uma página, avançar:    folha (frente=A) sai para a esquerda revelando a nova
// Uma página, voltar:     folha (frente=nova) chega da esquerda cobrindo A

const EASE = 'cubic-bezier(.42,.05,.28,1)';

function piece(cls, url, bookW, bookH, offX) {
  const el = document.createElement('div');
  el.className = cls;
  el.style.backgroundImage = `url("${url}")`;
  el.style.backgroundSize = `${bookW}px ${bookH}px`;
  el.style.backgroundPosition = `${-offX}px 0`;
  return el;
}

function face(side, content) {
  const el = document.createElement('div');
  el.className = `flip-face ${side}`;
  if (content instanceof HTMLCanvasElement) el.appendChild(content);
  else if (content && content.url) {
    el.style.backgroundImage = `url("${content.url}")`;
    el.style.backgroundSize = `${content.bookW}px ${content.bookH}px`;
    el.style.backgroundPosition = `${-content.offX}px 0`;
  } else el.classList.add('paper');
  const shade = document.createElement('div');
  shade.className = 'flip-shade';
  el.appendChild(shade);
  return el;
}

/**
 * @param {object} o
 * @param {HTMLElement} o.bookEl   elemento do livro (sem zoom aplicado)
 * @param {number} o.bookW
 * @param {number} o.bookH
 * @param {boolean} o.double
 * @param {'next'|'prev'} o.dir
 * @param {(rect: DOMRect) => Promise<string>} o.capture
 * @param {() => Promise<boolean>} o.navigate   troca a página por baixo; false se não andou
 * @param {() => HTMLCanvasElement|null} o.newFace  conteúdo da página nova que aparece na folha
 * @param {number} [o.duration]
 * @param {(ctl: {finish(): void}) => void} [o.onStart]
 */
export async function flipPage(o) {
  const { bookEl, bookW, bookH, double, dir, duration = 680 } = o;
  const { x, y, width, height } = bookEl.getBoundingClientRect();
  const url = await o.capture({ x, y, width, height }).catch(() => null);
  if (!url) return o.navigate(); // sem foto: vira sem animação
  const img = new Image();
  img.src = url;
  await img.decode().catch(() => {});

  const half = double ? bookW / 2 : bookW;
  const overlay = document.createElement('div');
  overlay.className = 'flip-overlay';

  // Parte fixa da foto que continua visível até a folha pousar.
  if (double && dir === 'next') {
    const s = piece('flip-static', url, bookW, bookH, 0);
    Object.assign(s.style, { left: '0px', top: '0px', width: half + 'px', height: bookH + 'px' });
    overlay.appendChild(s);
  } else if (double && dir === 'prev') {
    const s = piece('flip-static', url, bookW, bookH, half);
    Object.assign(s.style, { left: half + 'px', top: '0px', width: half + 'px', height: bookH + 'px' });
    overlay.appendChild(s);
  } else if (!double && dir === 'prev') {
    const s = piece('flip-static', url, bookW, bookH, 0);
    Object.assign(s.style, { left: '0px', top: '0px', width: bookW + 'px', height: bookH + 'px' });
    overlay.appendChild(s);
  }

  const leaf = document.createElement('div');
  leaf.className = 'flip-leaf';
  Object.assign(leaf.style, { left: (double ? half : 0) + 'px', width: half + 'px' });
  overlay.appendChild(leaf);
  bookEl.appendChild(overlay);

  // Agora que a foto cobre tudo, troca a página por baixo.
  let moved = false;
  try {
    moved = await o.navigate();
  } catch (err) {
    overlay.remove();
    throw err;
  }
  if (!moved) {
    overlay.remove();
    return false;
  }

  const fresh = o.newFace?.() || null;
  const old = (offX) => ({ url, bookW, bookH, offX });
  let front;
  let back;
  if (dir === 'next') {
    front = face('front', old(double ? half : 0));
    back = face('back', double ? fresh : null);
  } else {
    front = face('front', fresh);
    back = face('back', double ? old(0) : null);
  }
  leaf.append(front, back);

  const from = dir === 'next' ? 0 : -180;
  const to = dir === 'next' ? -180 : 0;
  leaf.style.transform = `rotateY(${from}deg)`;

  const opts = { duration, easing: EASE, fill: 'forwards' };
  const anims = [
    leaf.animate(
      [
        { transform: `rotateY(${from}deg)` },
        { transform: `rotateY(${(from + to) / 2}deg) translateZ(18px)` },
        { transform: `rotateY(${to}deg)` },
      ],
      opts
    ),
  ];
  const frontShade = front.querySelector('.flip-shade');
  const backShade = back.querySelector('.flip-shade');
  const rising = [{ opacity: 0 }, { opacity: 0.75, offset: 0.5 }, { opacity: 0.75 }];
  const falling = [{ opacity: 0.75 }, { opacity: 0.75, offset: 0.5 }, { opacity: 0 }];
  anims.push(frontShade.animate(dir === 'next' ? rising : falling, opts));
  anims.push(backShade.animate(dir === 'next' ? falling : rising, opts));

  const finish = () => anims.forEach((a) => a.finish());
  o.onStart?.({ finish });
  // Rede de segurança: com a janela escondida o Chromium pausa animações;
  // a virada nunca pode travar a navegação.
  const guard = setTimeout(finish, duration + 500);
  await Promise.all(anims.map((a) => a.finished.catch(() => {})));
  clearTimeout(guard);

  const fade = overlay.animate([{ opacity: 1 }, { opacity: 0 }], { duration: 90, fill: 'forwards' });
  await Promise.race([fade.finished.catch(() => {}), new Promise((r) => setTimeout(r, 300))]);
  overlay.remove();
  return true;
}
