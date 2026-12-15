// Desenho das anotações. Tudo é guardado normalizado (0–1) em relação à página,
// então o zoom e o tamanho da janela não deformam nada.

export const MAX_CANVAS_PIXELS = 14_000_000;

export function canvasScale(cssW, cssH, wanted) {
  const max = Math.sqrt(MAX_CANVAS_PIXELS / Math.max(1, cssW * cssH));
  return Math.min(wanted, max);
}

export class InkLayer {
  constructor(box) {
    this.box = box;
    this.hl = document.createElement('canvas');
    this.hl.className = 'ink-hl';
    this.ink = document.createElement('canvas');
    this.ink.className = 'ink';
    this.notes = document.createElement('div');
    this.notes.className = 'notes-layer';
    box.el.append(this.hl, this.ink, this.notes);
  }

  resize(cssW, cssH, scale) {
    const s = canvasScale(cssW, cssH, scale);
    const w = Math.max(1, Math.round(cssW * s));
    const h = Math.max(1, Math.round(cssH * s));
    for (const c of [this.hl, this.ink]) {
      if (c.width !== w || c.height !== h) {
        c.width = w;
        c.height = h;
      }
    }
  }

  draw(page, live) {
    const W = this.ink.width;
    const H = this.ink.height;
    const hctx = this.hl.getContext('2d');
    const ictx = this.ink.getContext('2d');
    hctx.clearRect(0, 0, W, H);
    ictx.clearRect(0, 0, W, H);
    const all = page ? page.strokes : [];
    for (const s of live ? [...all, live] : all) {
      drawStroke(s.tool === 'highlighter' ? hctx : ictx, s, W, H);
    }
  }
}

export function drawStroke(ctx, s, W, H) {
  const pts = s.points;
  if (!pts.length) return;
  ctx.save();
  ctx.strokeStyle = s.color;
  ctx.fillStyle = s.color;
  ctx.lineWidth = Math.max(0.5, s.width * W);
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';
  if (s.tool === 'highlighter') ctx.globalAlpha = 0.42;

  if (pts.length === 1) {
    ctx.beginPath();
    ctx.arc(pts[0][0] * W, pts[0][1] * H, ctx.lineWidth / 2, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
    return;
  }
  ctx.beginPath();
  ctx.moveTo(pts[0][0] * W, pts[0][1] * H);
  if (s.tool === 'line' || pts.length === 2) {
    const last = pts[pts.length - 1];
    ctx.lineTo(last[0] * W, last[1] * H);
  } else {
    // Curvas suaves passando pelos pontos médios.
    for (let i = 1; i < pts.length - 1; i++) {
      const [x0, y0] = pts[i];
      const [x1, y1] = pts[i + 1];
      ctx.quadraticCurveTo(x0 * W, y0 * H, ((x0 + x1) / 2) * W, ((y0 + y1) / 2) * H);
    }
    const last = pts[pts.length - 1];
    ctx.lineTo(last[0] * W, last[1] * H);
  }
  ctx.stroke();
  ctx.restore();
}

/** O traço passa a menos de `r` px do ponto (x, y)? Coordenadas em px da página. */
export function strokeHit(s, x, y, r, W, H) {
  const pts = s.points;
  const rr = r + (s.width * W) / 2;
  const segs = s.tool === 'line' ? [pts[0], pts[pts.length - 1]] : pts;
  if (segs.length === 1) return Math.hypot(segs[0][0] * W - x, segs[0][1] * H - y) <= rr;
  for (let i = 0; i < segs.length - 1; i++) {
    if (distToSeg(x, y, segs[i][0] * W, segs[i][1] * H, segs[i + 1][0] * W, segs[i + 1][1] * H) <= rr) return true;
  }
  return false;
}

function distToSeg(px, py, ax, ay, bx, by) {
  const dx = bx - ax;
  const dy = by - ay;
  const len = dx * dx + dy * dy;
  let t = len ? ((px - ax) * dx + (py - ay) * dy) / len : 0;
  t = Math.max(0, Math.min(1, t));
  return Math.hypot(px - (ax + t * dx), py - (ay + t * dy));
}

export const round4 = (n) => Math.round(n * 10000) / 10000;
