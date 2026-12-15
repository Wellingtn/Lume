import * as pdfjs from '../../node_modules/pdfjs-dist/legacy/build/pdf.min.mjs';

pdfjs.GlobalWorkerOptions.workerSrc = new URL('../../node_modules/pdfjs-dist/legacy/build/pdf.worker.min.mjs', import.meta.url).href;

// Usa o build "legacy" do pdf.js: traz polyfills para o Chromium do Electron.
export async function openPdf(data) {
  const task = pdfjs.getDocument({ data, isEvalSupported: false, enableXfa: false });
  const pdf = await task.promise;
  pdf.close = () => task.destroy();
  return pdf;
}

export const ePub = () => window.ePub;

export async function fetchBook(book) {
  const res = await fetch(`app://estante/data/books/${encodeURIComponent(book.file)}`);
  if (!res.ok) throw new Error('O arquivo deste livro não foi encontrado na estante.');
  return res.arrayBuffer();
}
