/* ==========================================================================
   셀러부스트 AI v2.0 — cut.js
   탭 3 : 컷·자막 자동 편집
   - 업로드한 영상(mp4/mov/webm)의 오디오를 Web Audio로 분석해 무음 구간을 찾고
     말하는 구간만 남기는 컷 타임라인을 자동으로 만든다.
   - 대본 줄을 말하는 구간에 순서대로 배분해 자동 자막 타이밍을 만든다.
   - 프로 쇼츠 스타일(외곽선 타이틀 + 하단 내레이션) 오버레이로 캔버스에 다시 그려
     .webm(+PC 설치형은 FFmpeg MP4)으로 내보낸다.
   ========================================================================= */
(function () {
  'use strict';
  const SB = window.SB = window.SB || {};
  const U = SB.util;
  const RATIOS = { '9:16': [720, 1280], '1:1': [720, 720], '16:9': [1280, 720] };

  const C = {
    file: null,
    url: '',
    video: null,
    duration: 0,
    env: null,          // Float32Array RMS 포락선
    frameMs: 30,
    segments: [],       // {start, end}
    speech: [],         // 원본 말 구간
    lines: [],
    ratio: '9:16',
    W: 720, H: 1280,
    sensitivity: 0.09,
    minSilence: 0.35,
    pad: 0.08,
    playing: false,
    rendering: false,
    recording: false,
    idx: 0,
    blob: null,
    blobUrl: '',
    title: '',
    captionStyle: 'pro'
  };
  const V = { el: null, ctx: null, raf: 0, rec: null, chunks: [], canvas: null };

  const $ = function (s) { return document.getElementById(s); };

  /* ================= 화면 비율 ================= */
  function setRatio(r) {
    if (!RATIOS[r]) r = '9:16';
    C.ratio = r;
    C.W = RATIOS[r][0]; C.H = RATIOS[r][1];
    const c = $('c-canvas');
    if (c) { c.width = C.W; c.height = C.H; }
    const fr = $('c-frame');
    if (fr) fr.dataset.ratio = r;
    $('c-size').textContent = C.W + ' × ' + C.H;
    try { localStorage.setItem('sb.cutRatio', r); } catch (e) {}
    drawFrame();
  }

  /* ================= 파일 읽기 ================= */
  async function loadFile(file) {
    if (!file) return;
    if (!/^video\//.test(file.type || '') && !/\.(mp4|mov|m4v|webm|ogv)$/i.test(file.name || '')) {
      SB.toast('영상 파일(mp4 · mov · webm)을 넣어 주세요.', 'err');
      return;
    }
    C.file = file;
    C.title = (file.name || '컷 편집').replace(/\.[^.]+$/, '');
    if (C.url) { try { URL.revokeObjectURL(C.url); } catch (e) {} }
    C.url = URL.createObjectURL(file);

    const v = document.createElement('video');
    v.src = C.url;
    v.muted = false;
    v.playsInline = true;
    v.setAttribute('playsinline', '');
    v.preload = 'auto';
    v.crossOrigin = 'anonymous';

    await new Promise(function (resolve) {
      const done = function () { resolve(); };
      v.addEventListener('loadeddata', done, { once: true });
      v.addEventListener('error', done, { once: true });
      setTimeout(done, 8000);
    });
    if (!v.videoWidth) {
      SB.toast('이 영상을 브라우저에서 재생할 수 없습니다. MP4(H.264)로 변환해 다시 시도해 주세요.', 'err', 6000);
      return;
    }
    C.video = v;
    C.duration = isFinite(v.duration) && v.duration > 0 ? v.duration : 0;

    $('c-empty').hidden = true;
    $('c-stage').hidden = false;
    $('c-fname').textContent = file.name;
    $('c-fmeta').textContent = (v.videoWidth || 0) + '×' + (v.videoHeight || 0) + ' · ' + U.fmtTime(C.duration * 1000) + ' · ' + SB.media.fmtMB(file.size);
    drawFrame();

    SB.toast('무음 구간을 찾고 있습니다…', 'ok', 2200);
    try {
      await analyze();
      buildSegments();
      renderTimeline();
      renderCutList();
      seekPreview(0);
      SB.toast('무음 구간을 찾아 ' + C.segments.length + '개 컷으로 정리했습니다.', 'ok', 3200);
    } catch (e) {
      // 오디오 분석 실패 → 전체를 한 컷으로
      C.speech = [{ start: 0, end: C.duration }];
      buildSegments();
      renderTimeline();
      renderCutList();
      SB.toast('오디오 분석을 못 했습니다(무음 없이 전체 1컷). ' + (e.message || ''), 'err', 5000);
    }
    applyLines();
  }

  async function analyze() {
    const buf = await C.file.arrayBuffer();
    const AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) throw new Error('Web Audio 미지원');
    const actx = new AC();
    let audio;
    try {
      audio = await actx.decodeAudioData(buf.slice(0));
    } finally {
      try { actx.close(); } catch (e) {}
    }
    const sr = audio.sampleRate;
    const ch = audio.getChannelData(0);
    const win = Math.max(1, Math.floor(sr * 0.03));
    const n = Math.floor(ch.length / win);
    const env = new Float32Array(n);
    let peak = 0;
    for (let i = 0; i < n; i++) {
      let sum = 0;
      const base = i * win;
      for (let j = 0; j < win; j++) { const s = ch[base + j] || 0; sum += s * s; }
      const rms = Math.sqrt(sum / win);
      env[i] = rms;
      if (rms > peak) peak = rms;
    }
    C.env = env;
    C.frameMs = 30;
    if (!peak) { C.speech = [{ start: 0, end: C.duration || audio.duration }]; return; }
    C.peak = peak;
    detect();
    if (!C.duration) C.duration = audio.duration || (n * 0.03);
  }

  /* 무음/발화 판정 → 말 구간 목록 */
  function detect() {
    if (!C.env) return;
    const env = C.env;
    const th = Math.max(0.012, (C.peak || 0.2) * C.sensitivity);
    const frame = 0.03;
    const raw = [];
    let start = -1;
    for (let i = 0; i < env.length; i++) {
      const loud = env[i] >= th;
      if (loud && start < 0) start = i;
      if (!loud && start >= 0) { raw.push({ start: start * frame, end: i * frame }); start = -1; }
    }
    if (start >= 0) raw.push({ start: start * frame, end: env.length * frame });

    // 짧은 침묵은 합치기 (minSilence)
    const merged = [];
    raw.forEach(function (s) {
      const last = merged[merged.length - 1];
      if (last && s.start - last.end < C.minSilence) last.end = s.end;
      else merged.push({ start: s.start, end: s.end });
    });
    // 아주 짧은 소리는 버리기 (0.12초 미만)
    const kept = merged.filter(function (s) { return s.end - s.start > 0.12; });
    C.speech = kept.length ? kept : [{ start: 0, end: C.duration }];
  }

  /* 앞뒤 여유(pad)를 붙여 최종 컷 세그먼트 생성 */
  function buildSegments() {
    const pad = C.pad;
    const segs = (C.speech || []).map(function (s) {
      return { start: Math.max(0, s.start - pad), end: Math.min(C.duration || 1e9, s.end + pad) };
    });
    // 겹치면 합친다
    const out = [];
    segs.forEach(function (s) {
      const last = out[out.length - 1];
      if (last && s.start <= last.end + 0.02) last.end = Math.max(last.end, s.end);
      else out.push({ start: s.start, end: s.end });
    });
    C.segments = out.length ? out : [{ start: 0, end: C.duration }];
  }

  /* ================= 타임라인 · 컷 목록 ================= */
  function renderTimeline() {
    const wrap = $('c-timeline');
    if (!wrap) return;
    const dur = C.duration || 1;
    const cuts = [];
    let cursor = 0;
    C.segments.forEach(function (s) {
      if (s.start > cursor + 0.01) cuts.push({ start: cursor, end: s.start, keep: false });
      cuts.push({ start: s.start, end: s.end, keep: true });
      cursor = s.end;
    });
    if (cursor < dur - 0.01) cuts.push({ start: cursor, end: dur, keep: false });

    wrap.innerHTML = '<div class="v2-tl-seg">' + cuts.map(function (c) {
      const w = ((c.end - c.start) / dur * 100).toFixed(2);
      return '<i class="' + (c.keep ? 'keep' : 'cut') + '" style="width:' + w + '%"></i>';
    }).join('') + '</div>';

    // 파형
    const cv = $('c-wave');
    if (cv && C.env) {
      const W = cv.clientWidth || 600;
      cv.width = Math.floor(W * (window.devicePixelRatio || 1));
      cv.height = Math.floor(64 * (window.devicePixelRatio || 1));
      const ctx = cv.getContext('2d');
      ctx.scale(window.devicePixelRatio || 1, window.devicePixelRatio || 1);
      ctx.clearRect(0, 0, W, 64);
      const env = C.env;
      const bw = W / env.length;
      ctx.fillStyle = '#c9c2ff';
      for (let i = 0; i < env.length; i++) {
        const h = Math.max(1, Math.min(1, env[i] / (C.peak || 1)) * 28);
        ctx.fillRect(i * bw, 32 - h, Math.max(0.7, bw - 0.4), h * 2);
      }
    }
    const info = $('c-timeinfo');
    if (info) {
      const kept = C.segments.reduce(function (a, s) { return a + (s.end - s.start); }, 0);
      info.textContent = '원본 ' + U.fmtTime(C.duration * 1000) + ' → 컷 후 ' + U.fmtTime(kept * 1000) + ' (' + C.segments.length + '컷)';
    }
  }

  function renderCutList() {
    const box = $('c-cutlist');
    if (!box) return;
    box.innerHTML = C.segments.map(function (s, i) {
      return '<div class="v2-cutitem">' +
        '<span class="t">' + U.fmtTime(s.start * 1000) + '</span>' +
        '<input data-cutline="' + i + '" value="' + U.esc(C.lines[i] || '') + '" placeholder="이 컷 자막">' +
        '<span class="t">' + (s.end - s.start).toFixed(1) + 's</span>' +
        '<button type="button" data-caseek="' + i + '" title="이 컷 미리보기">▶</button>' +
        '</div>';
    }).join('');
    Array.prototype.forEach.call(box.querySelectorAll('[data-cutline]'), function (inp) {
      inp.addEventListener('input', function () {
        C.lines[Number(inp.dataset.cutline)] = inp.value;
      });
    });
    Array.prototype.forEach.call(box.querySelectorAll('[data-caseek]'), function (b) {
      b.addEventListener('click', function () {
        const i = Number(b.dataset.caseek);
        C.idx = i;
        if (C.video) { C.video.currentTime = C.segments[i].start + 0.05; }
        play();
      });
    });
  }

  /* ================= 자막 배분 ================= */
  function applyLines() {
    const ta = $('c-script');
    const raw = (ta && ta.value || '').split(/\n+/).map(function (s) { return s.trim(); }).filter(Boolean);
    C.lines = raw.slice();
    renderCutList();
    drawFrame();
  }

  function pullFromShorts() {
    const st = SB.shorts && SB.shorts.state;
    const ta = $('c-script');
    if (!ta) return;
    let lines = [];
    if (st && st.script) {
      lines = [st.script.hook].concat((st.script.cuts || []).map(function (c) { return c.caption; })).filter(Boolean);
    }
    if (!lines.length) {
      SB.toast('쇼츠 탭에서 원고를 먼저 만들면 여기로 가져올 수 있어요. 직접 입력해도 됩니다.', 'err', 4200);
      return;
    }
    ta.value = lines.join('\n');
    C.title = (st && st.script && st.script.hook ? st.script.hook : C.title).slice(0, 40);
    applyLines();
    SB.toast('쇼츠 원고 ' + lines.length + '줄을 자막으로 가져왔습니다.', 'ok', 2600);
  }

  /* ================= 캔버스 그리기 ================= */
  function cover(ctx, el, w, h) {
    const sw = el.videoWidth || el.width, sh = el.videoHeight || el.height;
    if (!sw || !sh) return;
    const s = Math.max(w / sw, h / sh);
    const dw = sw * s, dh = sh * s;
    ctx.drawImage(el, (w - dw) / 2, (h - dh) / 2, dw, dh);
  }

  function rrect(ctx, x, y, w, h, r) {
    const rr = Math.min(r, w / 2, h / 2);
    ctx.beginPath();
    ctx.moveTo(x + rr, y);
    ctx.arcTo(x + w, y, x + w, y + h, rr);
    ctx.arcTo(x + w, y + h, x, y + h, rr);
    ctx.arcTo(x, y + h, x, y, rr);
    ctx.arcTo(x, y, x + w, y, rr);
    ctx.closePath();
  }

  function wrap(ctx, text, maxW) {
    const words = String(text || '').split(/\s+/).filter(Boolean);
    const out = [];
    let line = '';
    words.forEach(function (w) {
      const t = line ? line + ' ' + w : w;
      if (ctx.measureText(t).width <= maxW) line = t;
      else { if (line) out.push(line); line = w; }
    });
    if (line) out.push(line);
    return out;
  }

  function drawOverlay(ctx, text, prog) {
    if (!text) return;
    const W = C.W, H = C.H;
    const pad = 26;
    const size = Math.round(Math.min(W, H) * 0.062);
    ctx.save();
    ctx.font = '900 ' + size + 'px "Pretendard","Noto Sans KR",sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    let lines = wrap(ctx, text, W - pad * 2 - 20);
    if (lines.length > 2) lines = [lines[0], lines.slice(1).join(' ')];
    const lh = size * 1.22;
    const boxH = lines.length * lh + 30;
    const y0 = H - boxH - 34;
    // 반투명 검정 바
    ctx.fillStyle = 'rgba(8,10,18,.62)';
    rrect(ctx, pad, y0, W - pad * 2, boxH, 16);
    ctx.fill();
    // 노란 포인트 라인
    ctx.fillStyle = '#ffd93d';
    rrect(ctx, pad + 10, y0 + 12, 4, boxH - 24, 2);
    ctx.fill();
    ctx.lineJoin = 'round';
    lines.forEach(function (l, i) {
      const y = y0 + 15 + lh * (i + 0.5);
      ctx.lineWidth = size * 0.16;
      ctx.strokeStyle = 'rgba(0,0,0,.55)';
      ctx.strokeText(l, W / 2 + 4, y);
      ctx.fillStyle = '#fff';
      ctx.fillText(l, W / 2 + 4, y);
    });
    ctx.restore();
  }

  function seekPreview(i) {
    if (!C.video) return;
    const seg = C.segments[i || 0] || { start: 0 };
    const done = function () { drawFrame(); };
    try {
      C.video.addEventListener('seeked', done, { once: true });
      C.video.currentTime = Math.min((C.duration || seg.start + 0.1) - 0.05, seg.start + 0.12);
    } catch (e) { done(); }
    setTimeout(done, 700);
  }

  function drawFrame() {
    const cv = $('c-canvas');
    if (!cv) return;
    const ctx = cv.getContext('2d');
    ctx.fillStyle = '#05070f';
    ctx.fillRect(0, 0, C.W, C.H);
    if (C.video && C.video.readyState >= 2) {
      try { cover(ctx, C.video, C.W, C.H); } catch (e) {}
    } else {
      ctx.save();
      ctx.fillStyle = 'rgba(203,213,225,.6)';
      ctx.font = '700 ' + Math.round(C.W * 0.038) + 'px "Pretendard","Noto Sans KR",sans-serif';
      ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
      ctx.fillText('▶ 컷 미리보기를 누르면 영상이 재생됩니다', C.W / 2, C.H * 0.5);
      ctx.restore();
    }
    const line = C.lines[C.idx] || '';
    drawOverlay(ctx, line, 1);
  }

  /* ================= 재생 ================= */
  function play() {
    if (!C.video) return;
    C.playing = true;
    setBtnPlay(true);
    const step = function () {
      if (!C.playing) return;
      if (C.idx >= C.segments.length) { stop(); return; }
      const seg = C.segments[C.idx];
      if (C.video.currentTime < seg.start - 0.05 || C.video.currentTime > seg.end + 0.05) {
        C.video.currentTime = seg.start;
      }
      drawFrame();
      const p = $('c-playbar');
      if (p) {
        const total = C.segments.reduce(function (a, s) { return a + (s.end - s.start); }, 0) || 1;
        let done = 0;
        for (let i = 0; i < C.idx; i++) done += C.segments[i].end - C.segments[i].start;
        done += Math.max(0, Math.min(seg.end - seg.start, C.video.currentTime - seg.start));
        p.style.width = (done / total * 100).toFixed(1) + '%';
      }
      V.raf = requestAnimationFrame(step);
    };
    C.video.play().catch(function () {});
    V.raf = requestAnimationFrame(step);

    C.video.ontimeupdate = function () {
      const seg = C.segments[C.idx];
      if (!seg) return;
      if (C.video.currentTime >= seg.end - 0.02) {
        C.idx += 1;
        if (C.idx >= C.segments.length) { stop(); return; }
        C.video.currentTime = C.segments[C.idx].start + 0.01;
      }
    };
  }

  function stop() {
    C.playing = false;
    cancelAnimationFrame(V.raf);
    if (C.video) { try { C.video.pause(); } catch (e) {} }
    setBtnPlay(false);
    const p = $('c-playbar');
    if (p && !C.recording) p.style.width = '0%';
  }

  function setBtnPlay(on) {
    const b = $('c-play');
    if (!b) return;
    b.textContent = on ? '■ 멈춤' : '▶ 컷 미리보기';
  }

  /* ================= 내보내기 ================= */
  async function exportVideo() {
    if (!C.video) { SB.toast('먼저 영상을 넣어 주세요.', 'err'); return; }
    if (C.rendering) { C.rendering = false; return; }
    const cv = $('c-canvas');
    if (!('MediaRecorder' in window) || !cv.captureStream) {
      SB.toast('이 브라우저는 영상 녹화를 지원하지 않습니다. 크롬·삼성 인터넷 최신 버전을 사용해 주세요.', 'err', 6000);
      return;
    }
    if (!SB.requireAccess()) return;
    stop();
    C.idx = 0;
    C.rendering = true;
    C.recording = true;
    setExportUI(true);

    // 오디오: 원본 비디오 트랙을 그대로 녹음
    let stream = cv.captureStream(30);
    try {
      if (C.video.captureStream) {
        const vs = C.video.captureStream();
        const at = vs.getAudioTracks();
        if (at.length) stream = new MediaStream(stream.getVideoTracks().concat(at));
      }
    } catch (e) {}

    const mime = U.pickMime(true);
    let rec;
    try {
      rec = new MediaRecorder(stream, mime ? { mimeType: mime, videoBitsPerSecond: 8000000, audioBitsPerSecond: 128000 } : undefined);
    } catch (e) {
      try { rec = new MediaRecorder(stream); } catch (e2) {
        SB.toast('녹화를 시작하지 못했습니다: ' + (e2.message || e2), 'err', 6000);
        C.rendering = false; C.recording = false; setExportUI(false);
        return;
      }
    }
    V.chunks = [];
    rec.ondataavailable = function (ev) { if (ev.data && ev.data.size) V.chunks.push(ev.data); };
    const done = new Promise(function (resolve) {
      rec.onstop = function () {
        try { stream.getTracks().forEach(function (t) { t.stop(); }); } catch (e) {}
        resolve(new Blob(V.chunks, { type: (rec.mimeType || 'video/webm').split(';')[0] }));
      };
    });

    C.video.muted = false;
    C.video.volume = 1;
    try { rec.start(200); } catch (e) {}

    const total = C.segments.reduce(function (a, s) { return a + (s.end - s.start); }, 0);
    let elapsed = 0;
    const started = performance.now();

    await new Promise(function (resolve) {
      const step = function () {
        if (!C.rendering) return resolve();
        const seg = C.segments[C.idx];
        if (!seg) return resolve();
        if (C.video.currentTime < seg.start - 0.05) C.video.currentTime = seg.start;
        drawFrame();
        const p = $('c-exportbar');
        let played = 0;
        for (let k = 0; k < C.idx && k < C.segments.length; k++) played += C.segments[k].end - C.segments[k].start;
        played += Math.max(0, Math.min(seg.end - seg.start, C.video.currentTime - seg.start));
        elapsed = Math.min(total, played);
        if (p) p.style.width = (elapsed / total * 100).toFixed(1) + '%';
        const pc = $('c-exportpct');
        if (pc) pc.textContent = Math.round(elapsed / total * 100) + '%';
        V.raf = requestAnimationFrame(step);
      };
      C.video.currentTime = C.segments[0].start + 0.01;
      C.video.play().catch(function () {});
      C.video.ontimeupdate = function () {
        const seg = C.segments[C.idx];
        if (!seg) return resolve();
        if (C.video.currentTime >= seg.end - 0.02) {
          C.idx += 1;
          if (C.idx >= C.segments.length) return resolve();
          C.video.currentTime = C.segments[C.idx].start + 0.01;
        }
      };
      V.raf = requestAnimationFrame(step);
    });

    C.video.ontimeupdate = null;
    try { C.video.pause(); } catch (e) {}
    await U.sleep(220);
    try { rec.stop(); } catch (e) {}
    const blob = await done;
    C.rendering = false; C.recording = false;
    setExportUI(false);
    if (!blob || !blob.size) { SB.toast('녹화 결과가 비었습니다. 다시 시도해 주세요.', 'err', 6000); return; }

    if (C.blobUrl) { try { URL.revokeObjectURL(C.blobUrl); } catch (e) {} }
    C.blob = blob;
    C.blobUrl = URL.createObjectURL(blob);
    const pv = $('c-preview');
    if (pv) { pv.src = C.blobUrl; pv.hidden = false; }

    const thumb = (function () {
      try {
        const t = document.createElement('canvas');
        t.width = 360; t.height = 640;
        t.getContext('2d').drawImage(cv, 0, 0, 360, 640);
        return t.toDataURL('image/jpeg', 0.78);
      } catch (e) { return ''; }
    })();

    SB.toast('컷 편집 영상이 완성됐습니다 · ' + U.fmtTime(total * 1000), 'ok', 4200);
    document.dispatchEvent(new CustomEvent('sb:cut-done', {
      detail: {
        blob: blob,
        title: C.title || '컷 편집',
        duration: total,
        ratio: C.ratio,
        thumb: thumb,
        state: { lines: C.lines, ratio: C.ratio, segments: C.segments }
      }
    }));
    download();
  }

  function setExportUI(on) {
    const b = $('c-export');
    if (b) {
      b.textContent = on ? '■ 중지' : '⬇ 컷 영상 내보내기';
      b.disabled = false;
    }
    const bar = $('c-exportwrap');
    if (bar) bar.hidden = !on && !C.blob;
  }

  function download() {
    if (!C.blob) { SB.toast('먼저 [컷 영상 내보내기]를 눌러 주세요.', 'err'); return; }
    const ext = (C.blob.type || '').indexOf('mp4') >= 0 ? 'mp4' : 'webm';
    U.download(C.blob, U.safeName(C.title, 'cut') + '_컷편집.' + ext);
    SB.toast('영상 파일을 저장했습니다.', 'ok');
  }

  /* ================= 바인딩 ================= */
  function bind() {
    const drop = $('c-drop');
    const input = $('c-file');
    if (!drop || !input) return;
    drop.addEventListener('click', function () { input.click(); });
    drop.addEventListener('dragover', function (e) { e.preventDefault(); drop.classList.add('drag'); });
    drop.addEventListener('dragleave', function () { drop.classList.remove('drag'); });
    drop.addEventListener('drop', function (e) {
      e.preventDefault(); drop.classList.remove('drag');
      const f = e.dataTransfer && e.dataTransfer.files && e.dataTransfer.files[0];
      if (f) loadFile(f);
    });
    input.addEventListener('change', function () {
      if (input.files && input.files[0]) loadFile(input.files[0]);
      input.value = '';
    });

    const po = $('c-play');
    if (po) po.addEventListener('click', function () { if (C.playing) stop(); else { if (!C.playing) { C.idx = 0; } play(); } });
    const ex = $('c-export');
    if (ex) ex.addEventListener('click', function () { if (C.rendering) { C.rendering = false; stop(); setExportUI(false); } else exportVideo(); });
    const dl = $('c-download');
    if (dl) dl.addEventListener('click', download);
    const pl = $('c-pull');
    if (pl) pl.addEventListener('click', pullFromShorts);
    const ap = $('c-apply');
    if (ap) ap.addEventListener('click', function () {
      if (!C.env) { SB.toast('영상을 먼저 넣어 주세요.', 'err'); return; }
      detect(); buildSegments(); renderTimeline(); renderCutList(); C.idx = 0; seekPreview(0);
      SB.toast('컷 ' + C.segments.length + '개로 다시 정리했습니다.', 'ok');
    });
    const ta = $('c-script');
    if (ta) ta.addEventListener('input', function () { applyLines(); });

    const sens = $('c-sens');
    if (sens) sens.addEventListener('change', function () {
      C.sensitivity = parseFloat(sens.value) || 0.09;
      if (C.env) { detect(); buildSegments(); renderTimeline(); renderCutList(); }
    });
    const padR = $('c-pad');
    if (padR) {
      const out = $('c-padval');
      padR.addEventListener('input', function () {
        C.pad = parseFloat(padR.value) || 0;
        if (out) out.textContent = C.pad.toFixed(2) + '초';
        if (C.env) { buildSegments(); renderTimeline(); renderCutList(); }
      });
    }
    $$('#c-ratio button').forEach(function (b) {
      b.addEventListener('click', function () {
        $$('#c-ratio button').forEach(function (x) { x.classList.toggle('on', x === b); });
        setRatio(b.dataset.ratio);
      });
    });

    const cur = (function () { try { return localStorage.getItem('sb.cutRatio') || '9:16'; } catch (e) { return '9:16'; } })();
    $$('#c-ratio button').forEach(function (b) { b.classList.toggle('on', b.dataset.ratio === cur); });
    setRatio(cur);
    setExportUI(false);
  }

  function $$(sel) { return Array.prototype.slice.call(document.querySelectorAll(sel)); }

  /* ================= 외부 연결 ================= */
  SB.cut = {
    onShow: function () { setTimeout(function () { drawFrame(); renderTimeline(); }, 80); },
    loadProject: async function (p) {
      if (!p || !p.video) { SB.toast('저장된 원본 영상이 없습니다.', 'err'); return; }
      const f = new File([p.video], (p.title || 'cut') + '.webm', { type: p.video.type || 'video/webm' });
      await loadFile(f);
      if (p.state && p.state.lines) {
        const ta = $('c-script');
        if (ta) ta.value = p.state.lines.join('\n');
        C.lines = p.state.lines.slice();
        renderCutList();
        drawFrame();
      }
      if (p.state && p.state.ratio) setRatio(p.state.ratio);
      SB.toast('프로젝트를 열었습니다. 원본에서 다시 분석했습니다.', 'ok');
    },
    get state() { return C; }
  };

  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', bind);
  else bind();
})();
