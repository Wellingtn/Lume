'use strict';
const { setupUpdates } = require('./updates.js');
const { app, BrowserWindow, ipcMain, dialog, protocol, net, Menu, nativeImage, nativeTheme } = require('electron');
const path = require('node:path');
const fs = require('node:fs');
const fsp = require('node:fs/promises');
const crypto = require('node:crypto');
const { pathToFileURL } = require('node:url');

app.setName('Lume');
// Autoteste: a janela pode ficar coberta por outras; sem isto o Chromium para de desenhá-la.
if (process.argv.includes('--selftest')) {
  app.commandLine.appendSwitch('disable-backgrounding-occluded-windows');
  app.commandLine.appendSwitch('disable-renderer-backgrounding');
  app.commandLine.appendSwitch('disable-background-timer-throttling');
}

// O app se chamava Estante: quem já tem livros lá continua na mesma pasta.
const APP_DIR = __dirname;
const USER_DIR = (() => {
  const base = app.getPath('appData');
  const lume = path.join(base, 'Lume');
  const legacy = path.join(base, 'Estante');
  return !fs.existsSync(lume) && fs.existsSync(legacy) ? legacy : lume;
})();
// Com ESTANTE_DATA (autoteste) o perfil também fica separado: preferências do usuário não interferem.
app.setPath('userData', process.env.ESTANTE_DATA ? path.join(process.env.ESTANTE_DATA, 'perfil') : USER_DIR);
const DATA_DIR = process.env.ESTANTE_DATA || USER_DIR;
const BOOKS_DIR = path.join(DATA_DIR, 'books');
const COVERS_DIR = path.join(DATA_DIR, 'covers');
const NOTES_DIR = path.join(DATA_DIR, 'notes');
const LIBRARY_FILE = path.join(DATA_DIR, 'library.json');
const STATS_FILE = path.join(DATA_DIR, 'stats.json');
const SUPPORTED = new Set(['.pdf', '.epub']);

protocol.registerSchemesAsPrivileged([
  {
    scheme: 'app',
    privileges: { standard: true, secure: true, supportFetchAPI: true, stream: true, corsEnabled: true },
  },
]);

/* ---------------- persistência ---------------- */

function ensureDirs() {
  for (const d of [DATA_DIR, BOOKS_DIR, COVERS_DIR, NOTES_DIR]) fs.mkdirSync(d, { recursive: true });
}

function readLibrary() {
  try {
    return JSON.parse(fs.readFileSync(LIBRARY_FILE, 'utf8'));
  } catch {
    return [];
  }
}

let writeSeq = 0;
async function writeJSON(file, data) {
  const tmp = `${file}.${process.pid}.${++writeSeq}.tmp`;
  await fsp.writeFile(tmp, JSON.stringify(data, null, 2));
  await fsp.rename(tmp, file);
}

let library = [];

/* Leitura: segundos e páginas por dia e por livro, mais as metas gerais.
   { days: { 'AAAA-MM-DD': { sec, pages, books: { id: { sec, pages } } } }, goals: { dailyMinutes, yearBooks } } */
const DEFAULT_GOALS = { dailyMinutes: 20, yearBooks: 12 };
let stats = null;
function loadStats() {
  if (stats) return stats;
  try {
    stats = JSON.parse(fs.readFileSync(STATS_FILE, 'utf8'));
  } catch {
    stats = {};
  }
  stats.days ||= {};
  stats.goals = { ...DEFAULT_GOALS, ...(stats.goals || {}) };
  return stats;
}
const saveStats = () => writeJSON(STATS_FILE, stats);
const isDay = (d) => typeof d === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(d);
const clampInt = (v, lo, hi) => Math.min(hi, Math.max(lo, Math.round(Number(v) || 0)));
const saveLibrary = () => writeJSON(LIBRARY_FILE, library);
const findBook = (id) => library.find((b) => b.id === id);

function withCoverUrl(b) {
  return { ...b, coverUrl: b.cover ? `app://estante/data/covers/${b.cover}?v=${b.coverVersion || 0}` : null };
}

async function importFiles(paths) {
  const added = [];
  for (const src of paths) {
    const ext = path.extname(src).toLowerCase();
    if (!SUPPORTED.has(ext)) continue;
    const id = crypto.randomUUID();
    const file = id + ext;
    await fsp.copyFile(src, path.join(BOOKS_DIR, file));
    const entry = {
      id,
      title: path.basename(src, ext).replace(/[_]+/g, ' ').trim(),
      author: '',
      format: ext.slice(1),
      file,
      cover: null,
      coverCustom: false,
      coverVersion: 0,
      addedAt: Date.now(),
      lastOpened: 0,
      progress: 0,
    };
    library.unshift(entry);
    added.push(entry);
  }
  if (added.length) await saveLibrary();
  return added.map(withCoverUrl);
}

function dataUrlToBuffer(dataUrl) {
  const m = /^data:image\/\w+;base64,(.+)$/.exec(dataUrl || '');
  return m ? Buffer.from(m[1], 'base64') : null;
}

/* ---------------- protocolo app:// ---------------- */
// app://estante/src/...           -> arquivos da interface
// app://estante/node_modules/...  -> bibliotecas (pdf.js, epub.js, fontes)
// app://estante/data/books|covers -> dados do usuário

function resolveRequest(url) {
  const { pathname } = new URL(url);
  const rel = decodeURIComponent(pathname).replace(/^\/+/, '');
  let base;
  let sub;
  if (rel.startsWith('data/')) {
    base = DATA_DIR;
    sub = rel.slice(5);
    if (!/^(books|covers)\//.test(sub)) return null;
  } else if (rel.startsWith('src/') || rel.startsWith('node_modules/')) {
    base = APP_DIR;
    sub = rel;
  } else {
    return null;
  }
  const full = path.normalize(path.join(base, sub));
  if (!full.startsWith(base + path.sep)) return null;
  return full;
}

/* ---------------- janela ---------------- */

let win;

function createWindow() {
  win = new BrowserWindow({
    width: 1320,
    height: 860,
    minWidth: 760,
    minHeight: 520,
    backgroundColor: nativeTheme.shouldUseDarkColors ? '#1E1E1E' : '#FFFFFF',
    title: 'Lume',
    icon: path.join(APP_DIR, 'src', 'assets', 'icons', '512x512.png'),
    autoHideMenuBar: true,
    webPreferences: {
      preload: path.join(APP_DIR, 'preload.js'),
      contextIsolation: true,
      nodeIntegration: false,
      sandbox: true,
      spellcheck: false,
    },
  });
  Menu.setApplicationMenu(null);
  win.loadURL('app://estante/src/index.html');

  // Abrir links externos fora do app nunca: o leitor é offline.
  win.webContents.setWindowOpenHandler(() => ({ action: 'deny' }));
  win.webContents.on('will-navigate', (e, url) => {
    if (!url.startsWith('app://estante/')) e.preventDefault();
  });
  win.webContents.on('before-input-event', (e, input) => {
    if (input.type === 'keyDown' && input.key === 'F12') win.webContents.toggleDevTools();
    if (input.type === 'keyDown' && input.key === 'F11') win.setFullScreen(!win.isFullScreen());
  });
}

/* ---------------- IPC ---------------- */

function registerIpc() {
  ipcMain.handle('stats:get', () => loadStats());

  // Soma um trecho de leitura (o renderer manda a cada 30 s e ao fechar o livro).
  ipcMain.handle('stats:add', async (_e, day, bookId, sec, pages) => {
    const s = loadStats();
    if (!isDay(day) || typeof bookId !== 'string') return s;
    sec = clampInt(sec, 0, 3600);
    pages = clampInt(pages, 0, 2000);
    if (!sec && !pages) return s;
    const d = (s.days[day] ||= { sec: 0, pages: 0, books: {} });
    const b = (d.books[bookId] ||= { sec: 0, pages: 0 });
    d.sec += sec;
    d.pages += pages;
    b.sec += sec;
    b.pages += pages;
    await saveStats();
    return s;
  });

  ipcMain.handle('stats:setGoals', async (_e, goals) => {
    const s = loadStats();
    if (goals && 'dailyMinutes' in goals) s.goals.dailyMinutes = clampInt(goals.dailyMinutes, 1, 600);
    if (goals && 'yearBooks' in goals) s.goals.yearBooks = clampInt(goals.yearBooks, 1, 1000);
    await saveStats();
    return s;
  });

  ipcMain.handle('library:list', () =>
    [...library].sort((a, b) => (b.lastOpened || b.addedAt) - (a.lastOpened || a.addedAt)).map(withCoverUrl)
  );

  ipcMain.handle('library:pick', async () => {
    const r = await dialog.showOpenDialog(win, {
      title: 'Adicionar livros',
      buttonLabel: 'Adicionar',
      properties: ['openFile', 'multiSelections'],
      filters: [{ name: 'Livros (PDF, EPUB)', extensions: ['pdf', 'epub'] }],
    });
    if (r.canceled) return [];
    return importFiles(r.filePaths);
  });

  ipcMain.handle('library:import', (_e, paths) => importFiles(Array.isArray(paths) ? paths : []));

  ipcMain.handle('library:update', async (_e, id, patch) => {
    const b = findBook(id);
    if (!b) return null;
    const allowed = ['title', 'author', 'progress', 'lastOpened', 'finishedAt', 'goal'];
    for (const k of allowed) if (k in patch) b[k] = patch[k];
    await saveLibrary();
    return withCoverUrl(b);
  });

  // Capa gerada a partir do próprio livro (dataURL vindo do renderer).
  ipcMain.handle('library:setGeneratedCover', async (_e, id, dataUrl, { force = false } = {}) => {
    const b = findBook(id);
    const buf = dataUrlToBuffer(dataUrl);
    if (!b || !buf) return null;
    if (b.coverCustom && !force) return withCoverUrl(b);
    b.cover = id + '.jpg';
    b.coverCustom = false;
    b.coverVersion = (b.coverVersion || 0) + 1;
    await fsp.writeFile(path.join(COVERS_DIR, b.cover), buf);
    await saveLibrary();
    return withCoverUrl(b);
  });

  // Capa escolhida pelo usuário a partir de uma imagem.
  ipcMain.handle('library:pickCover', async (_e, id) => {
    const b = findBook(id);
    if (!b) return null;
    const r = await dialog.showOpenDialog(win, {
      title: 'Escolher nova capa',
      buttonLabel: 'Usar como capa',
      properties: ['openFile'],
      filters: [{ name: 'Imagens', extensions: ['png', 'jpg', 'jpeg', 'webp', 'gif', 'bmp'] }],
    });
    if (r.canceled || !r.filePaths[0]) return withCoverUrl(b);
    const img = nativeImage.createFromPath(r.filePaths[0]);
    if (img.isEmpty()) throw new Error('Não foi possível abrir essa imagem. Escolha um PNG, JPG ou WEBP.');
    const size = img.getSize();
    const scaled = size.width > 900 ? img.resize({ width: 900, quality: 'best' }) : img;
    b.cover = id + '.jpg';
    b.coverCustom = true;
    b.coverVersion = (b.coverVersion || 0) + 1;
    await fsp.writeFile(path.join(COVERS_DIR, b.cover), scaled.toJPEG(90));
    await saveLibrary();
    return withCoverUrl(b);
  });

  ipcMain.handle('library:delete', async (_e, id) => {
    const b = findBook(id);
    if (!b) return false;
    library = library.filter((x) => x.id !== id);
    await saveLibrary();
    await Promise.allSettled([
      fsp.rm(path.join(BOOKS_DIR, b.file), { force: true }),
      b.cover ? fsp.rm(path.join(COVERS_DIR, b.cover), { force: true }) : null,
      fsp.rm(path.join(NOTES_DIR, id + '.json'), { force: true }),
    ]);
    return true;
  });

  ipcMain.handle('notes:get', async (_e, id) => {
    try {
      return JSON.parse(await fsp.readFile(path.join(NOTES_DIR, id + '.json'), 'utf8'));
    } catch {
      return null;
    }
  });

  ipcMain.handle('notes:save', async (_e, id, data) => {
    if (!findBook(id)) return false;
    await writeJSON(path.join(NOTES_DIR, id + '.json'), data);
    return true;
  });

  // Foto de um trecho da janela: usada para a animação da página virando.
  ipcMain.handle('window:capture', async (_e, rect) => {
    const r = {
      x: Math.max(0, Math.round(rect.x)),
      y: Math.max(0, Math.round(rect.y)),
      width: Math.max(1, Math.round(rect.width)),
      height: Math.max(1, Math.round(rect.height)),
    };
    // Com a janela coberta/minimizada o Chromium pode não pintar: não espera para sempre.
    const img = await Promise.race([win.webContents.capturePage(r), new Promise((res) => setTimeout(() => res(null), 1200))]);
    if (!img || img.isEmpty()) return null;
    return 'data:image/jpeg;base64,' + img.toJPEG(92).toString('base64');
  });

  // Aparência: 'system' (segue o sistema), 'light' ou 'dark'.
  ipcMain.handle('theme:set', (_e, mode) => {
    nativeTheme.themeSource = ['light', 'dark'].includes(mode) ? mode : 'system';
    win?.setBackgroundColor(nativeTheme.shouldUseDarkColors ? '#1E1E1E' : '#FFFFFF');
  });

  ipcMain.handle('window:fullscreen', (_e, on) => {
    win.setFullScreen(typeof on === 'boolean' ? on : !win.isFullScreen());
    return win.isFullScreen();
  });
}

/* ---------------- início ---------------- */

app.whenReady().then(() => {
  ensureDirs();
  library = readLibrary();

  protocol.handle('app', (req) => {
    const file = resolveRequest(req.url);
    if (!file) return new Response('Não encontrado', { status: 404 });
    return net.fetch(pathToFileURL(file).toString());
  });

  registerIpc();
  createWindow();

  // Procura versão nova sempre que o app abre (um pouco depois, para não atrasar a abertura).
  const updates = setupUpdates(() => win);
  if (!process.argv.includes('--selftest')) {
    win.webContents.once('did-finish-load', () => setTimeout(() => updates.check(), 2500));
  }

  if (process.argv.includes('--selftest')) {
    require('./scripts/selftest.js')(win, { DATA_DIR, importFiles });
  }
});

app.on('window-all-closed', () => app.quit());
