'use strict';
// Atualização automática: procura uma versão nova na release mais recente do
// GitHub sempre que o app abre e avisa o usuário (o renderer mostra o pop-up).
//
// - Windows (instalador), AppImage e .deb: baixa e instala pelo electron-updater
//   (no .deb o sistema pede a senha para instalar o pacote).
// - Windows portátil ou rodando do código: só avisa e abre a página de download.
//
// ESTANTE_UPDATE_URL=http://… troca o GitHub por uma pasta servida por HTTP
// (com latest*.yml), para testar a atualização sem publicar nada.

const { app, ipcMain, shell } = require('electron');
const fs = require('node:fs');
const path = require('node:path');

const REPO = 'Wellingtn/Lume';
const RELEASES = `https://github.com/${REPO}/releases/latest`;

function installKind() {
  if (process.env.PORTABLE_EXECUTABLE_FILE) return 'portable';
  if (!app.isPackaged && !process.env.ESTANTE_UPDATE_URL) return 'source';
  if (process.platform === 'win32') return 'nsis';
  if (process.platform === 'linux') {
    if (process.env.APPIMAGE) return 'appimage';
    try {
      const t = fs.readFileSync(path.join(process.resourcesPath, 'package-type'), 'utf8').trim();
      if (t === 'deb') return 'deb';
    } catch {}
  }
  return 'manual';
}

const newer = (a, b) => {
  const pa = String(a).replace(/^v/, '').split('.').map(Number);
  const pb = String(b).replace(/^v/, '').split('.').map(Number);
  for (let i = 0; i < 3; i++) if ((pa[i] || 0) !== (pb[i] || 0)) return (pa[i] || 0) > (pb[i] || 0);
  return false;
};

/** Notas da release em texto curto (sem markdown pesado). */
function plainNotes(notes) {
  if (Array.isArray(notes)) notes = notes.map((n) => n.note || '').join('\n');
  return String(notes || '')
    .replace(/<li[^>]*>/gi, '\n- ')
    .replace(/<\/?(ul|ol|p|h\d|br)[^>]*>/gi, '\n')
    .replace(/<[^>]+>/g, '')
    .replace(/&amp;/g, '&').replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&quot;/g, '"').replace(/&#39;/g, "'")
    .replace(/\*\*|`/g, '')
    .split('\n')
    .map((l) => l.trim())
    .filter((l) => /^[-*] /.test(l))
    .map((l) => l.replace(/^[-*] /, ''))
    .slice(0, 5);
}

function setupUpdates(getWin) {
  const kind = installKind();
  const send = (ch, data) => getWin()?.webContents.send(ch, data);
  let updater = null;
  let info = null;

  if (['nsis', 'appimage', 'deb'].includes(kind)) {
    ({ autoUpdater: updater } = require('electron-updater'));
    updater.autoDownload = false;
    updater.autoInstallOnAppQuit = false;
    updater.allowDowngrade = false;
    if (process.env.ESTANTE_UPDATE_URL) updater.setFeedURL({ provider: 'generic', url: process.env.ESTANTE_UPDATE_URL });
    updater.on('download-progress', (p) => send('update:progress', Math.round(p.percent || 0)));
    updater.on('update-downloaded', () => send('update:ready'));
    updater.on('error', (err) => {
      console.error('[atualização]', err?.message || err);
      send('update:error', String(err?.message || err));
    });
  }

  async function check() {
    if (kind === 'source') return null;
    try {
      if (updater) {
        const r = await updater.checkForUpdates();
        const v = r?.updateInfo?.version;
        if (!v || !newer(v, app.getVersion())) return null;
        info = { version: v, notes: plainNotes(r.updateInfo.releaseNotes), auto: true };
      } else {
        // Sem instalador automático: pergunta direto à API do GitHub.
        const res = await fetch(`https://api.github.com/repos/${REPO}/releases/latest`, { headers: { Accept: 'application/vnd.github+json' } });
        if (!res.ok) return null;
        const rel = await res.json();
        if (!newer(rel.tag_name, app.getVersion())) return null;
        info = { version: rel.tag_name.replace(/^v/, ''), notes: plainNotes(rel.body), auto: false };
      }
      info.current = app.getVersion();
      send('update:available', info);
      return info;
    } catch (err) {
      // Sem internet ou GitHub fora do ar: tenta de novo na próxima vez que abrir.
      console.warn('[atualização] não foi possível verificar:', err?.message || err);
      return null;
    }
  }

  ipcMain.handle('update:check', () => check());
  ipcMain.handle('update:download', async () => {
    if (!info) return false;
    if (!updater) {
      shell.openExternal(RELEASES);
      return false;
    }
    await updater.downloadUpdate();
    return true;
  });
  ipcMain.handle('update:install', () => {
    // isSilent no Windows: sem as telas do instalador; reabre o app depois.
    setImmediate(() => updater?.quitAndInstall(true, true));
  });
  ipcMain.handle('update:page', () => shell.openExternal(RELEASES));

  return { check, kind };
}

module.exports = { setupUpdates, newer, installKind };
