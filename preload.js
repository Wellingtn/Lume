'use strict';
const { contextBridge, ipcRenderer, webUtils } = require('electron');

contextBridge.exposeInMainWorld('estante', {
  list: () => ipcRenderer.invoke('library:list'),
  pickBooks: () => ipcRenderer.invoke('library:pick'),
  importPaths: (paths) => ipcRenderer.invoke('library:import', paths),
  pathForFile: (file) => webUtils.getPathForFile(file),
  update: (id, patch) => ipcRenderer.invoke('library:update', id, patch),
  setGeneratedCover: (id, dataUrl, opts) => ipcRenderer.invoke('library:setGeneratedCover', id, dataUrl, opts),
  pickCover: (id) => ipcRenderer.invoke('library:pickCover', id),
  remove: (id) => ipcRenderer.invoke('library:delete', id),
  getNotes: (id) => ipcRenderer.invoke('notes:get', id),
  saveNotes: (id, data) => ipcRenderer.invoke('notes:save', id, data),
  // Recebe { x, y, width, height } simples: um DOMRect chega vazio pela ponte.
  capture: (r) => ipcRenderer.invoke('window:capture', { x: r.x, y: r.y, width: r.width, height: r.height }),
  fullscreen: (on) => ipcRenderer.invoke('window:fullscreen', on),
  setTheme: (mode) => ipcRenderer.invoke('theme:set', mode),
  getStats: () => ipcRenderer.invoke('stats:get'),
  addStats: (day, bookId, sec, pages) => ipcRenderer.invoke('stats:add', day, bookId, sec, pages),
  setGoals: (goals) => ipcRenderer.invoke('stats:setGoals', goals),
});
