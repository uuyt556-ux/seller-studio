/* SellerBoost AI v2.0 - IPC handlers (disk, project files, app info) */
'use strict';

const { ipcMain, shell, app } = require('electron');
const path = require('node:path');
const fs = require('node:fs');
const fsp = require('node:fs/promises');

let _projectsDir = '';

/* documents path is resolved lazily so startup never depends on app ready state */
function projectsDir() {
  if (!_projectsDir) {
    try { _projectsDir = path.join(app.getPath('documents'), 'SellerBoostAI', 'Projects'); }
    catch (e) { _projectsDir = path.join(app.getPath('userData'), 'Projects'); }
  }
  return _projectsDir;
}

async function ensureDirs() {
  try { await fsp.mkdir(projectsDir(), { recursive: true }); } catch (e) {}
}

function registerIpc() {
  const media = require('./media');

  /* disk free space */
  ipcMain.handle('sys:disk', async function () {
    const root = process.platform === 'win32' ? 'C:\\' : '/';
    try {
      const st = await fsp.statfs(root);
      return { ok: true, free: Number(st.bsize) * Number(st.bavail), total: Number(st.bsize) * Number(st.blocks), root: root };
    } catch (e) { return { ok: false, free: 0, total: 0, error: String(e && e.message) }; }
  });

  /* app info */
  ipcMain.handle('app:info', function () {
    return {
      version: app.getVersion(),
      electron: process.versions.electron,
      chrome: process.versions.chrome,
      node: process.versions.node,
      platform: process.platform,
      projectsDir: projectsDir(),
      ffmpeg: !!media.ffmpegPath()
    };
  });

  /* open projects folder */
  ipcMain.handle('shell:open-projects', async function () {
    await ensureDirs();
    shell.openPath(projectsDir());
    return { ok: true, path: projectsDir() };
  });

  /* save project file */
  ipcMain.handle('file:save-project', async function (_e, payload) {
    try {
      await ensureDirs();
      const raw = String((payload && payload.name) || 'sellerboost');
      const name = raw.replace(/[\\/:*?"<>|]+/g, ' ').trim().slice(0, 60) || 'sellerboost';
      const ext = String((payload && payload.ext) || 'webm').replace(/[^a-z0-9]/gi, '') || 'webm';
      const data = payload && payload.data;
      if (!data) return { ok: false, error: 'no data' };
      let target = path.join(projectsDir(), name + '.' + ext);
      if (fs.existsSync(target)) {
        const stamp = new Date().toISOString().slice(11, 19).replace(/:/g, '');
        target = path.join(projectsDir(), name + '_' + stamp + '.' + ext);
      }
      await fsp.writeFile(target, Buffer.from(data));
      return { ok: true, path: target };
    } catch (e) { return { ok: false, error: String(e && e.message) }; }
  });

  /* append project record (jsonl) */
  ipcMain.handle('file:project-record', async function (_e, rec) {
    try {
      await ensureDirs();
      await fsp.appendFile(path.join(projectsDir(), 'projects.jsonl'), JSON.stringify(rec || {}) + '\n', 'utf8');
      return { ok: true };
    } catch (e) { return { ok: false, error: String(e && e.message) }; }
  });

  media.registerMediaIpc();
}

module.exports = { registerIpc: registerIpc, ensureDirs: ensureDirs, projectsDir: projectsDir };
