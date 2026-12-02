/* SellerBoost AI v2.0 - Electron main process (Windows desktop build)
   Loads the same web UI (web/index.html) under app:// and registers PC IPC. */
'use strict';

const { app, BrowserWindow, protocol, net, shell, Menu } = require('electron');
const path = require('node:path');
const fs = require('node:fs');
const fsp = require('node:fs/promises');
const { pathToFileURL } = require('node:url');

const { registerIpc, ensureDirs, PROJECTS_DIR } = require('./lib/ipc');

const WEB_DIR = path.join(__dirname, 'web');

/* app:// gives a standard origin so IndexedDB/localStorage/MediaRecorder work */
protocol.registerSchemesAsPrivileged([{
  scheme: 'app',
  privileges: { standard: true, secure: true, supportFetchAPI: true, corsEnabled: true, stream: true }
}]);

let win = null;

function createWindow() {
  win = new BrowserWindow({
    width: 1320,
    height: 880,
    minWidth: 380,
    minHeight: 560,
    backgroundColor: '#f6f7fb',
    autoHideMenuBar: true,
    title: 'SellerBoost AI',
    webPreferences: {
      preload: path.join(__dirname, 'preload.js'),
      contextIsolation: true,
      nodeIntegration: false,
      sandbox: false
    }
  });
  win.loadURL('app://sellerboost/index.html');
  win.on('closed', function () { win = null; });

  // open external links in the default browser
  win.webContents.setWindowOpenHandler(function (d) {
    if (/^https?:/.test(d.url)) shell.openExternal(d.url);
    return { action: 'deny' };
  });
}

app.whenReady().then(async function () {
  await ensureDirs();

  protocol.handle('app', async function (req) {
    try {
      const url = new URL(req.url);
      let p = decodeURIComponent(url.pathname || '/');
      if (p === '/' || p === '') p = '/index.html';
      const filePath = path.normalize(path.join(WEB_DIR, p));
      if (!filePath.startsWith(WEB_DIR)) return new Response('Forbidden', { status: 403 });
      return await net.fetch(pathToFileURL(filePath).toString());
    } catch (e) {
      return new Response('Not found', { status: 404 });
    }
  });

  registerIpc({
    app: app,
    projectsDir: PROJECTS_DIR,
    ffmpegPath: require('./lib/media').ffmpegPath,
    fs: fs,
    fsp: fsp
  });

  Menu.setApplicationMenu(null);
  createWindow();

  app.on('activate', function () {
    if (BrowserWindow.getAllWindows().length === 0) createWindow();
  });
});

app.on('window-all-closed', function () {
  if (process.platform !== 'darwin') app.quit();
});

module.exports = { WEB_DIR: WEB_DIR };
