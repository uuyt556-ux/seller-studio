/* SellerBoost AI v2.0 - FFmpeg helpers (mp4 conversion, silence detection) */
'use strict';

const { ipcMain } = require('electron');
const path = require('node:path');
const fs = require('node:fs');
const fsp = require('node:fs/promises');
const { execFile } = require('node:child_process');

function ffmpegPath() {
  try {
    let p = require('ffmpeg-static');
    if (p) {
      p = String(p).replace('app.asar', 'app.asar.unpacked');
      if (fs.existsSync(p)) return p;
      const alt = path.join(__dirname, '..', 'node_modules', 'ffmpeg-static',
        process.platform === 'win32' ? 'ffmpeg.exe' : 'ffmpeg');
      if (fs.existsSync(alt)) return alt;
    }
  } catch (e) { /* web features still work without ffmpeg */ }
  return '';
}

function tempDir() {
  const d = path.join(require('electron').app.getPath('temp'), 'sellerboost');
  try { fs.mkdirSync(d, { recursive: true }); } catch (e) {}
  return d;
}

function registerMediaIpc() {
  /* webm -> mp4 (H.264/AAC) */
  ipcMain.handle('media:to-mp4', async function (_e, payload) {
    const bin = ffmpegPath();
    if (!bin) return { ok: false, error: 'ffmpeg missing' };
    const src = payload && payload.src;
    if (!src || !fs.existsSync(src)) return { ok: false, error: 'source not found' };
    const out = src.replace(/\.[^.]+$/, '') + '.mp4';
    return new Promise(function (resolve) {
      const args = ['-y', '-i', src, '-c:v', 'libx264', '-preset', 'veryfast', '-crf', '20',
        '-pix_fmt', 'yuv420p', '-c:a', 'aac', '-b:a', '160k', '-movflags', '+faststart', out];
      execFile(bin, args, { windowsHide: true, maxBuffer: 1 << 24 }, function (err, _o, stderr) {
        if (err) resolve({ ok: false, error: String(stderr || err.message).slice(-400) });
        else resolve({ ok: true, path: out });
      });
    });
  });

  /* silence detection via ffmpeg silencedetect */
  ipcMain.handle('media:silence', async function (_e, payload) {
    const bin = ffmpegPath();
    if (!bin) return { ok: false, error: 'ffmpeg missing' };
    const data = payload && payload.data;
    if (!data) return { ok: false, error: 'no data' };
    const src = path.join(tempDir(), 'silence_' + Date.now() + '.webm');
    try { await fsp.writeFile(src, Buffer.from(data)); } catch (e) { return { ok: false, error: String(e.message) }; }
    const noise = String(payload.noise || '-32dB');
    const dur = String(payload.minSilence || '0.35');
    return new Promise(function (resolve) {
      const args = ['-hide_banner', '-i', src, '-af', 'silencedetect=noise=' + noise + ':d=' + dur, '-f', 'null', '-'];
      execFile(bin, args, { windowsHide: true, maxBuffer: 1 << 26 }, function (_err, _stdout, stderr) {
        const text = String(stderr || '');
        const silences = [];
        let cur = null;
        text.split(/\r?\n/).forEach(function (line) {
          const s = line.match(/silence_start:\s*([\d.]+)/);
          const e = line.match(/silence_end:\s*([\d.]+)/);
          if (s) cur = { start: parseFloat(s[1]), end: null };
          if (e && cur) { cur.end = parseFloat(e[1]); silences.push(cur); cur = null; }
        });
        if (cur) { cur.end = 1e9; silences.push(cur); }
        try { fs.unlinkSync(src); } catch (e) {}
        resolve({ ok: true, silences: silences });
      });
    });
  });
}

module.exports = { ffmpegPath: ffmpegPath, registerMediaIpc: registerMediaIpc };
