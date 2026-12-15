import { openPdf, ePub, fetchBook } from './lib/pdf.js';

const COVER_W = 480;

function toJpeg(canvas) {
  return canvas.toDataURL('image/jpeg', 0.88);
}

function cleanTitle(t) {
  t = (t || '').trim();
  // Títulos de PDF gerados automaticamente ("Microsoft Word - doc1.docx", "untitled") não ajudam.
  if (!t || /^(untitled|sem t[ií]tulo|microsoft word|document\d*)/i.test(t) || /\.(docx?|pdf|tex|indd)$/i.test(t)) return '';
  return t.slice(0, 200);
}

async function pdfCover(buf) {
  const pdf = await openPdf(buf);
  try {
    const meta = await pdf.getMetadata().catch(() => null);
    const page = await pdf.getPage(1);
    const vp1 = page.getViewport({ scale: 1 });
    const vp = page.getViewport({ scale: COVER_W / vp1.width });
    const canvas = document.createElement('canvas');
    canvas.width = Math.round(vp.width);
    canvas.height = Math.round(vp.height);
    const ctx = canvas.getContext('2d');
    ctx.fillStyle = '#fff';
    ctx.fillRect(0, 0, canvas.width, canvas.height);
    await page.render({ canvasContext: ctx, canvas, viewport: vp }).promise;
    return {
      cover: toJpeg(canvas),
      title: cleanTitle(meta?.info?.Title),
      author: (meta?.info?.Author || '').trim().slice(0, 120),
    };
  } finally {
    pdf.close();
  }
}

async function epubCover(buf) {
  const book = ePub()(buf);
  try {
    await book.ready;
    const meta = book.packaging?.metadata || {};
    let cover = null;
    const url = await book.coverUrl().catch(() => null);
    if (url) {
      const img = new Image();
      img.src = url;
      await img.decode();
      const canvas = document.createElement('canvas');
      canvas.width = COVER_W;
      canvas.height = Math.round((img.naturalHeight / img.naturalWidth) * COVER_W);
      canvas.getContext('2d').drawImage(img, 0, 0, canvas.width, canvas.height);
      cover = toJpeg(canvas);
    }
    return { cover, title: cleanTitle(meta.title), author: (meta.creator || '').trim().slice(0, 120) };
  } finally {
    book.destroy();
  }
}

/** Capa desenhada quando o livro não tem uma: percalina com o título em Literata. */
export async function drawnCover(title, author) {
  await document.fonts.load('600 40px Literata').catch(() => {});
  const W = COVER_W;
  const H = Math.round(W * 1.5);
  const c = document.createElement('canvas');
  c.width = W;
  c.height = H;
  const ctx = c.getContext('2d');
  const hue = [...title].reduce((a, ch) => (a * 31 + ch.charCodeAt(0)) % 360, 7);
  const g = ctx.createLinearGradient(0, 0, W, H);
  g.addColorStop(0, `hsl(${hue} 32% 30%)`);
  g.addColorStop(1, `hsl(${hue} 34% 17%)`);
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, W, H);
  // filete dourado
  ctx.strokeStyle = 'rgba(201,166,83,.75)';
  ctx.lineWidth = 3;
  ctx.strokeRect(36, 36, W - 72, H - 72);

  ctx.fillStyle = '#efe9da';
  ctx.font = '600 44px Literata, Georgia, serif';
  const words = title.split(/\s+/);
  const lines = [];
  let line = '';
  for (const w of words) {
    const t = line ? line + ' ' + w : w;
    if (ctx.measureText(t).width > W - 130 && line) {
      lines.push(line);
      line = w;
    } else line = t;
  }
  if (line) lines.push(line);
  const shown = lines.slice(0, 6);
  let y = H * 0.32;
  for (const l of shown) {
    ctx.fillText(l, 66, y);
    y += 56;
  }
  if (author) {
    ctx.fillStyle = 'rgba(239,233,218,.7)';
    ctx.font = '400 26px Literata, Georgia, serif';
    ctx.fillText(author.slice(0, 40), 66, H - 90);
  }
  return toJpeg(c);
}

/** Gera capa + metadados a partir do arquivo do livro. */
export async function extractCover(book) {
  const buf = await fetchBook(book);
  let info = { cover: null, title: '', author: '' };
  try {
    info = book.format === 'pdf' ? await pdfCover(buf) : await epubCover(buf);
  } catch (err) {
    console.warn('Falha ao gerar capa', err);
  }
  const title = info.title || book.title;
  if (!info.cover) info.cover = await drawnCover(title, info.author || book.author);
  return { ...info, title };
}
