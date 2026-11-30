/* =========================================================================
   셀러부스트 AI — shorts.js
   모듈 A : 9:16 쇼츠 자동 제작기 (Canvas + MediaRecorder 실제 렌더링)
   ========================================================================= */
(function () {
  'use strict';
  const SB = window.SB = window.SB || {};
  const U = SB.util;
  const W = 720, H = 1280;
  const FONT = '"Pretendard","Noto Sans KR","Apple SD Gothic Neo","Malgun Gothic",sans-serif';

  const S = {
    photos: [],       // [{name, dataUrl, img}]
    script: null,
    duration: 15,
    blob: null,
    rendering: false,
    raf: 0,
    recorder: null
  };

  /* ================= 캔버스 헬퍼 ================= */
  function roundRect(ctx, x, y, w, h, r) {
    const rr = Math.min(r, w / 2, h / 2);
    ctx.beginPath();
    ctx.moveTo(x + rr, y);
    ctx.arcTo(x + w, y, x + w, y + h, rr);
    ctx.arcTo(x + w, y + h, x, y + h, rr);
    ctx.arcTo(x, y + h, x, y, rr);
    ctx.arcTo(x, y, x + w, y, rr);
    ctx.closePath();
  }

  function wrapLines(ctx, text, maxW) {
    const words = String(text || '').replace(/\s+/g, ' ').trim().split(' ');
    const out = [];
    let line = '';
    for (let i = 0; i < words.length; i++) {
      const w = words[i];
      const test = line ? line + ' ' + w : w;
      if (ctx.measureText(test).width <= maxW) { line = test; continue; }
      if (line) { out.push(line); line = ''; }
      if (ctx.measureText(w).width <= maxW) { line = w; continue; }
      // 단어 하나가 너무 길면 글자 단위로 자른다
      let cur = '';
      for (const ch of w) {
        if (ctx.measureText(cur + ch).width > maxW && cur) { out.push(cur); cur = ch; }
        else cur += ch;
      }
      if (cur) line = cur;
    }
    if (line) out.push(line);
    return out;
  }

  function fitText(ctx, text, opts) {
    // opts: {maxW, maxLines, size, minSize, weight, lineHeight}
    const maxW = opts.maxW, maxLines = opts.maxLines || 3;
    let size = opts.size;
    const min = opts.minSize || Math.round(opts.size * 0.62);
    let lines = [];
    while (size >= min) {
      ctx.font = (opts.weight || 800) + ' ' + size + 'px ' + FONT;
      lines = wrapLines(ctx, text, maxW);
      if (lines.length <= maxLines && lines.every(l => ctx.measureText(l).width <= maxW)) break;
      size -= 2;
    }
    return { lines: lines.slice(0, maxLines), size: size, lineHeight: size * (opts.lineHeight || 1.28) };
  }

  function drawCover(ctx, img, prog, dir) {
    if (!img || !img.width) return;
    const s = dir > 0 ? 1.04 + 0.12 * prog : 1.16 - 0.12 * prog;
    const dw = W * s, dh = H * s;
    const pan = (prog - 0.5) * 40 * (dir > 0 ? 1 : -1);
    const dx = (W - dw) / 2 + pan;
    const dy = (H - dh) / 2 + pan * 0.4;
    ctx.drawImage(img, dx, dy, dw, dh);
  }

  function darken(ctx, top, bottom) {
    let g = ctx.createLinearGradient(0, 0, 0, H * 0.42);
    g.addColorStop(0, 'rgba(3,7,18,' + top + ')');
    g.addColorStop(1, 'rgba(3,7,18,0)');
    ctx.fillStyle = g; ctx.fillRect(0, 0, W, H * 0.42);
    g = ctx.createLinearGradient(0, H * 0.46, 0, H);
    g.addColorStop(0, 'rgba(3,7,18,0)');
    g.addColorStop(0.55, 'rgba(3,7,18,' + (bottom * 0.7) + ')');
    g.addColorStop(1, 'rgba(3,7,18,' + bottom + ')');
    ctx.fillStyle = g; ctx.fillRect(0, H * 0.46, W, H * 0.54);
  }

  function brandChip(ctx, text) {
    ctx.save();
    ctx.font = '700 24px ' + FONT;
    const w = Math.min(ctx.measureText(text).width + 34, W - 96);
    ctx.fillStyle = 'rgba(255,255,255,.16)';
    roundRect(ctx, 40, 46, w, 46, 23); ctx.fill();
    ctx.strokeStyle = 'rgba(255,255,255,.34)'; ctx.lineWidth = 1.4; ctx.stroke();
    ctx.fillStyle = '#fff'; ctx.textAlign = 'left'; ctx.textBaseline = 'middle';
    ctx.fillText(text, 57, 70, w - 34);
    ctx.restore();
  }

  function watermark(ctx, demo) {
    ctx.save();
    ctx.font = '700 20px ' + FONT;
    ctx.fillStyle = 'rgba(255,255,255,.55)';
    ctx.textAlign = 'right'; ctx.textBaseline = 'alphabetic';
    ctx.fillText('SELLERBOOST AI', W - 40, H - 26);
    if (demo) {
      ctx.save();
      ctx.translate(W - 96, 210);
      ctx.rotate(-Math.PI / 2);
      ctx.font = '900 26px ' + FONT;
      ctx.fillStyle = 'rgba(255,255,255,.42)';
      ctx.textAlign = 'left';
      ctx.fillText('DEMO', 0, 0);
      ctx.restore();
    }
    ctx.restore();
  }

  /* ================= 장면 그리기 ================= */
  function drawHookScene(ctx, scene, p) {
    drawCover(ctx, scene.photo, p, 1);
    darken(ctx, 0.72, 0.82);
    const brand = state.brand || '솔찬이네농수산';
    brandChip(ctx, brand);

    // 상단 라벨
    ctx.save();
    ctx.textAlign = 'center';
    ctx.font = '800 24px ' + FONT;
    ctx.fillStyle = 'rgba(251,232,168,.95)';
    ctx.fillText('3초만 보세요', W / 2, 168);
    ctx.restore();

    // 훅 문구
    const hook = (S.script && S.script.hook) || '이 상품, 사기 전에 꼭 보세요';
    const f = fitText(ctx, hook, { maxW: W - 140, maxLines: 4, size: 64, minSize: 40, weight: 900, lineHeight: 1.34 });
    ctx.save();
    ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
    ctx.font = '900 ' + f.size + 'px ' + FONT;
    ctx.shadowColor = 'rgba(0,0,0,.55)'; ctx.shadowBlur = 24; ctx.shadowOffsetY = 4;
    ctx.fillStyle = '#fff';
    const blockH = f.lines.length * f.lineHeight;
    let y = H * 0.52 - blockH / 2 + f.lineHeight / 2;
    f.lines.forEach(l => { ctx.fillText(l, W / 2, y); y += f.lineHeight; });
    // 골드 밑줄
    ctx.shadowColor = 'transparent';
    ctx.fillStyle = '#d4af5a';
    roundRect(ctx, W / 2 - 34, y - f.lineHeight + 18, 68, 6, 3); ctx.fill();
    ctx.restore();

    watermark(ctx, scene.demo);
  }

  function drawPhotoScene(ctx, scene, p) {
    drawCover(ctx, scene.photo, p, scene.dir);
    darken(ctx, 0.55, 0.88);
    if (scene.brand) brandChip(ctx, scene.brand);

    // 자막
    const cap = scene.caption || '';
    const f = fitText(ctx, cap, { maxW: W - 130, maxLines: 3, size: 58, minSize: 36, weight: 900, lineHeight: 1.3 });
    ctx.save();
    ctx.textAlign = 'center'; ctx.textBaseline = 'alphabetic';
    ctx.font = '900 ' + f.size + 'px ' + FONT;
    let y = H - 250 - (f.lines.length - 1) * f.lineHeight;
    ctx.lineWidth = 10; ctx.strokeStyle = 'rgba(3,7,18,.55)'; ctx.lineJoin = 'round';
    f.lines.forEach(l => { ctx.strokeText(l, W / 2, y); y += f.lineHeight; });
    y = H - 250 - (f.lines.length - 1) * f.lineHeight;
    ctx.fillStyle = '#fff';
    f.lines.forEach(l => { ctx.fillText(l, W / 2, y); y += f.lineHeight; });

    if (scene.sub) {
      ctx.font = '700 32px ' + FONT;
      ctx.fillStyle = 'rgba(226,232,240,.92)';
      ctx.fillText(scene.sub, W / 2, H - 176, W - 160);
    }
    ctx.restore();

    watermark(ctx, scene.demo);
  }

  function drawEndScene(ctx, t, scene) {
    const g = ctx.createLinearGradient(0, 0, W, H);
    g.addColorStop(0, '#1e1b4b'); g.addColorStop(0.55, '#312e81'); g.addColorStop(1, '#0f172a');
    ctx.fillStyle = g; ctx.fillRect(0, 0, W, H);

    // 배경 광
    const rg = ctx.createRadialGradient(W * 0.5, H * 0.32, 40, W * 0.5, H * 0.32, 520);
    rg.addColorStop(0, 'rgba(212,175,90,.30)');
    rg.addColorStop(1, 'rgba(212,175,90,0)');
    ctx.fillStyle = rg; ctx.fillRect(0, 0, W, H);

    const s = S.script || {};
    const appear = U.clamp(t / 0.5, 0, 1);
    ctx.save();
    ctx.globalAlpha = appear;
    ctx.textAlign = 'center';

    // 상단 라벨
    ctx.font = '800 26px ' + FONT;
    ctx.fillStyle = '#c7d2fe';
    ctx.fillText(state.brand || '솔찬이네농수산', W / 2, 236);

    // 상품명
    const nf = fitText(ctx, state.name || '상품명', { maxW: W - 140, maxLines: 3, size: 52, minSize: 34, weight: 900, lineHeight: 1.34 });
    ctx.font = '900 ' + nf.size + 'px ' + FONT;
    ctx.fillStyle = '#fff';
    let y = H * 0.34;
    nf.lines.forEach(l => { ctx.fillText(l, W / 2, y); y += nf.lineHeight; });

    // 가격
    const priceLine = s.priceLine || (state.price ? '지금 ' + U.won(state.price) + '원' : '한정 수량');
    ctx.font = '900 56px ' + FONT;
    ctx.fillStyle = '#f5d67b';
    ctx.shadowColor = 'rgba(212,175,90,.5)'; ctx.shadowBlur = 22;
    ctx.fillText(priceLine, W / 2, H * 0.58, W - 120);
    ctx.shadowBlur = 0;

    // CTA 버튼
    const btnText = s.cta || '지금 주문하기';
    ctx.font = '900 42px ' + FONT;
    const bw = Math.min(ctx.measureText(btnText).width + 120, W - 120);
    const bg = ctx.createLinearGradient(0, H * 0.66, 0, H * 0.66 + 108);
    bg.addColorStop(0, '#f0c75e'); bg.addColorStop(1, '#d4a62f');
    ctx.fillStyle = bg;
    roundRect(ctx, (W - bw) / 2, H * 0.66, bw, 108, 54); ctx.fill();
    ctx.fillStyle = '#1a1405';
    ctx.textBaseline = 'middle';
    ctx.fillText(btnText, W / 2, H * 0.66 + 56, bw - 40);
    ctx.textBaseline = 'alphabetic';

    // 해시태그
    ctx.font = '700 24px ' + FONT;
    ctx.fillStyle = 'rgba(199,210,254,.85)';
    ctx.fillText((s.hashtags || []).slice(0, 3).join('  '), W / 2, H * 0.80, W - 100);

    ctx.font = '700 22px ' + FONT;
    ctx.fillStyle = 'rgba(255,255,255,.45)';
    ctx.fillText('셀러부스트 AI로 제작 · 원철프로그램연구소', W / 2, H - 70);
    ctx.restore();

    watermark(ctx, scene.demo);
  }

  /* ================= 타임라인 ================= */
  function buildTimeline() {
    const s = S.script;
    if (!s) return { scenes: [], total: 0 };
    const total = S.duration;
    const hookDur = 2.8;
    const endDur = 3.2;
    const n = s.cuts.length;
    const per = Math.max(1.8, (total - hookDur - endDur) / n);
    const scenes = [];
    scenes.push({ type: 'hook', dur: hookDur, photo: S.photos[0] && S.photos[0].img, demo: state.demo });
    s.cuts.forEach((c, i) => {
      const ph = S.photos[i % Math.max(1, S.photos.length)];
      scenes.push({
        type: 'photo', dur: per,
        photo: ph && ph.img, caption: c.caption, sub: c.sub,
        dir: i % 2 === 0 ? 1 : -1, brand: state.brand, demo: state.demo
      });
    });
    scenes.push({ type: 'end', dur: endDur, demo: state.demo });
    return { scenes: scenes, total: hookDur + per * n + endDur };
  }

  function drawAt(ctx, timeline, ms) {
    let t = ms / 1000, acc = 0, scene = timeline.scenes[0], idx = 0;
    for (let i = 0; i < timeline.scenes.length; i++) {
      const sc = timeline.scenes[i];
      if (t < acc + sc.dur || i === timeline.scenes.length - 1) { scene = sc; idx = i; break; }
      acc += sc.dur;
    }
    const local = U.clamp((t - acc) / scene.dur, 0, 1);
    ctx.save();
    ctx.fillStyle = '#050810'; ctx.fillRect(0, 0, W, H);
    if (scene.type === 'hook') drawHookScene(ctx, scene, local);
    else if (scene.type === 'photo') drawPhotoScene(ctx, scene, local);
    else drawEndScene(ctx, local * scene.dur, scene);

    // 진행 바
    const prog = U.clamp(t / timeline.total, 0, 1);
    ctx.fillStyle = 'rgba(255,255,255,.22)';
    ctx.fillRect(0, H - 8, W, 8);
    const g = ctx.createLinearGradient(0, 0, W, 0);
    g.addColorStop(0, '#6366f1'); g.addColorStop(1, '#f0c75e');
    ctx.fillStyle = g;
    ctx.fillRect(0, H - 8, W * prog, 8);
    ctx.restore();
    return { idx: idx, local: local, prog: prog };
  }

  /* ================= 상태 ================= */
  const state = { name: '', price: '', brand: '솔찬이네농수산', demo: false };

  function readForm() {
    state.name = (document.getElementById('s-name').value || '').trim();
    state.brand = (document.getElementById('s-brand').value || '').trim() || '솔찬이네농수산';
    const dur = parseInt(document.getElementById('s-duration').value, 10);
    S.duration = dur || 15;
    const toneEl = document.querySelector('input[name="s-tone"]:checked');
    return {
      name: state.name,
      points: (document.getElementById('s-points').value || '').trim(),
      cta: (document.getElementById('s-cta').value || '').trim(),
      brand: state.brand,
      tone: toneEl ? toneEl.value : 'deal',
      duration: S.duration,
      prompt: (SB.promptbook && SB.promptbook.getPrompt) ? SB.promptbook.getPrompt('shorts') : ''
    };
  }

  function collectScript() {
    if (!S.script) return null;
    const hookEl = document.getElementById('s-hook');
    if (hookEl) S.script.hook = hookEl.textContent.trim();
    U.$$('#s-cuts input[data-cut]').forEach((inp, i) => {
      const c = S.script.cuts[i];
      if (c) { c.caption = inp.value.trim(); }
    });
    U.$$('#s-cuts input[data-sub]').forEach((inp, i) => {
      const c = S.script.cuts[i];
      if (c) { c.sub = inp.value.trim(); }
    });
    const priceEl = document.querySelector('#s-cuts input[data-price]');
    if (priceEl) S.script.priceLine = priceEl.value.trim();
    return S.script;
  }

  function renderScriptUI() {
    const s = S.script;
    if (!s) return;
    document.getElementById('s-script-card').hidden = false;
    document.getElementById('s-hook').textContent = s.hook;
    const cuts = document.getElementById('s-cuts');
    const rows = s.cuts.map((c, i) =>
      '<div class="cut"><span class="n">' + (i + 1) + '</span><div>' +
      '<input class="input" data-cut="' + i + '" value="' + U.esc(c.caption) + '" maxlength="60">' +
      '<input class="input" data-sub="' + i + '" value="' + U.esc(c.sub || '') + '" maxlength="40" style="font-size:11.5px;font-weight:700;color:#64748b;margin-top:2px">' +
      '</div></div>'
    ).join('');
    const priceRow = '<div class="cut" style="background:#fffdf6;border-color:#f0dfae"><span class="n" style="background:#fdf7e3;color:#a16207">₩</span><div>' +
      '<input class="input" data-price="1" value="' + U.esc(s.priceLine || '') + '" maxlength="40" placeholder="가격 한 줄 (엔딩 카드)">' +
      '<small>엔딩 카드에 크게 표시됩니다</small></div></div>';
    cuts.innerHTML = rows + priceRow;

    document.getElementById('s-tags').innerHTML = s.hashtags.map(t =>
      '<span class="tag">' + U.esc(t) + '</span>').join('');

    document.getElementById('s-render').disabled = false;
    document.getElementById('s-preview-play').disabled = !S.blob;
  }

  /* ================= 사진 ================= */
  function renderThumbs() {
    const box = document.getElementById('s-thumbs');
    box.innerHTML = S.photos.map((p, i) =>
      '<div class="thumb"><img src="' + p.dataUrl + '" alt="사진 ' + (i + 1) + '">' +
      '<span class="idx">' + (i + 1) + '</span>' +
      '<button class="x" type="button" data-del="' + i + '" aria-label="삭제">✕</button></div>'
    ).join('');
    U.$$('#s-thumbs [data-del]').forEach(b => b.addEventListener('click', ev => {
      ev.stopPropagation();
      S.photos.splice(Number(b.dataset.del), 1);
      renderThumbs();
    }));
  }

  async function addPhotos(files) {
    const room = 6 - S.photos.length;
    if (room <= 0) { SB.toast('사진은 최대 6장까지 넣을 수 있습니다.', 'err'); return; }
    try {
      const imgs = await U.readImages(files, room);
      S.photos = S.photos.concat(imgs);
      renderThumbs();
      if (S.script) drawPoster();
      if (S.photos.length < 2) SB.toast('쇼츠는 사진 2장 이상을 권장합니다.', 'err');
    } catch (e) {
      SB.toast('사진을 읽지 못했습니다: ' + (e.message || e), 'err');
    }
  }

  async function loadSamplePhotos() {
    S.photos = [];
    for (const url of SB.sample.photos) {
      const img = await U.urlToImage(url);
      S.photos.push({ name: url.split('/').pop(), dataUrl: U.imgToDataUrl(img), img: img });
    }
    renderThumbs();
  }

  /* ================= 생성 ================= */
  async function generate() {
    const input = readForm();
    if (!input.name || !input.points) {
      SB.toast('상품명과 핵심 소구점을 먼저 입력해 주세요.', 'err');
      document.getElementById(!input.name ? 's-name' : 's-points').focus();
      return;
    }
    if (!SB.requireAccess()) return;

    const btn = document.getElementById('s-gen');
    const note = document.getElementById('s-gen-note');
    const old = btn.textContent;
    btn.disabled = true;
    btn.innerHTML = '<span class="spin"></span> 대본 생성 중';
    note.textContent = 'AI가 훅·컷 자막·해시태그를 만들고 있습니다…';

    try {
      if (!SB.access.consume()) { SB.openLicense(); return; }
      const script = await SB.ai.generateShorts(input);
      S.script = script;
      state.demo = !SB.api.getKey() || SB.access.isDemo();
      if (SB.access.isDemo() && SB.license.get()) state.demo = false;
      state.name = input.name;
      renderScriptUI();
      drawPoster();
      note.textContent = script.source === 'gemini'
        ? 'Gemini(' + (script.model || 'AI') + ')로 생성했습니다. 문구를 고친 뒤 렌더링하세요.'
        : 'API 키가 없어 내장 샘플 생성기로 만들었습니다. 키를 등록하면 문장이 더 좋아집니다.';
      SB.toast('대본이 완성됐습니다. 문구를 확인하고 렌더링하세요.', 'ok');
      const card = document.getElementById('s-script-card');
      card.scrollIntoView({ behavior: 'smooth', block: 'center' });
    } catch (e) {
      note.textContent = '생성 실패: ' + (e.message || e);
      SB.toast('대본 생성 실패: ' + (e.message || e), 'err', 5000);
    } finally {
      btn.disabled = false;
      btn.textContent = old;
    }
  }

  function drawPoster() {
    const canvas = document.getElementById('s-canvas');
    const ctx = canvas.getContext('2d');
    collectScript();
    const tl = buildTimeline();
    if (!tl.scenes.length) return;
    const empty = document.getElementById('s-empty');
    if (empty) empty.style.display = 'none';
    document.getElementById('s-frame').classList.remove('show-video');
    drawAt(ctx, tl, 300);
    document.getElementById('s-meta').textContent = '포스터 프레임 · ' + S.duration + '초 대기';
  }

  /* ================= 렌더링 ================= */
  async function startRender() {
    if (S.rendering) { stopRender(); return; }
    if (!S.script) { SB.toast('먼저 대본을 생성해 주세요.', 'err'); return; }
    if (!S.photos.length) { SB.toast('사진을 2장 이상 넣어 주세요.', 'err'); return; }
    collectScript();

    state.demo = SB.access.isDemo() && !(SB.license.get() && !SB.license.get().expired);
    const canvas = document.getElementById('s-canvas');
    const ctx = canvas.getContext('2d');
    const tl = buildTimeline();
    if (!('MediaRecorder' in window) || !canvas.captureStream) {
      SB.toast('이 브라우저는 영상 녹화를 지원하지 않습니다. 크롬·삼성 인터넷을 사용해 주세요.', 'err', 5000);
      return;
    }

    document.getElementById('s-frame').classList.remove('show-video');
    document.getElementById('s-empty').style.display = 'none';

    const mimes = ['video/webm;codecs=vp9', 'video/webm;codecs=vp8', 'video/webm', 'video/mp4'];
    let mime = '';
    for (const m of mimes) {
      if (window.MediaRecorder.isTypeSupported && MediaRecorder.isTypeSupported(m)) { mime = m; break; }
    }
    let stream, rec;
    try {
      stream = canvas.captureStream(30);
      rec = new MediaRecorder(stream, mime ? { mimeType: mime, videoBitsPerSecond: 6000000 } : undefined);
    } catch (e) {
      SB.toast('녹화를 시작하지 못했습니다: ' + (e.message || e), 'err', 5000);
      return;
    }

    const chunks = [];
    rec.ondataavailable = ev => { if (ev.data && ev.data.size) chunks.push(ev.data); };

    const done = new Promise(resolve => {
      rec.onstop = () => {
        stream.getTracks().forEach(t => t.stop());
        const type = (mime || 'video/webm').split(';')[0];
        const blob = new Blob(chunks, { type: type });
        resolve(blob);
      };
    });

    S.rendering = true;
    S.recorder = rec;
    const btn = document.getElementById('s-render');
    const dlBtn = document.getElementById('s-download');
    btn.textContent = '■ 렌더링 중지';
    btn.classList.remove('btn-gold'); btn.classList.add('btn-ghost');
    dlBtn.disabled = true;

    const bar = document.getElementById('s-progress');
    const pctEl = document.getElementById('s-pct');
    const metaEl = document.getElementById('s-meta');
    rec.start(200);

    const t0 = performance.now();
    const totalMs = tl.total * 1000;

    await new Promise(resolve => {
      function frame() {
        if (!S.rendering) return resolve();
        const ms = performance.now() - t0;
        drawAt(ctx, tl, ms);
        const p = Math.min(1, ms / totalMs);
        bar.style.width = (p * 100).toFixed(1) + '%';
        pctEl.textContent = Math.round(p * 100) + '%';
        metaEl.textContent = '렌더링 ' + U.fmtTime(ms) + ' / ' + U.fmtTime(totalMs);
        if (ms >= totalMs) return resolve();
        S.raf = requestAnimationFrame(frame);
      }
      S.raf = requestAnimationFrame(frame);
    });

    if (!S.rendering) {
      // 사용자가 중지
      metaEl.textContent = '렌더링을 중지했습니다.';
      try { rec.stop(); } catch (e) {}
      S.rendering = false;
      resetRenderBtn();
      return;
    }

    try { rec.stop(); } catch (e) {}
    const blob = await done;
    S.rendering = false;
    resetRenderBtn();

    if (!blob || !blob.size) {
      metaEl.textContent = '녹화 결과가 비었습니다. 다시 시도해 주세요.';
      SB.toast('영상 녹화에 실패했습니다. 페이지를 새로고침 후 다시 시도해 주세요.', 'err', 5000);
      return;
    }

    if (S.blob) URL.revokeObjectURL(S.blobUrl);
    S.blob = blob;
    S.blobUrl = URL.createObjectURL(blob);

    const video = document.getElementById('s-video');
    video.src = S.blobUrl;
    document.getElementById('s-frame').classList.add('show-video');
    drawAt(ctx, tl, totalMs - 10);

    bar.style.width = '100%';
    pctEl.textContent = '100%';
    const mb = (blob.size / 1048576).toFixed(1);
    metaEl.textContent = '완료 · ' + S.duration + '초 · ' + mb + 'MB (' + (mime.split(';')[0] || 'webm') + ')';
    dlBtn.disabled = false;
    document.getElementById('s-preview-play').disabled = false;
    SB.toast('영상이 완성됐습니다. 아래에서 재생하거나 저장하세요.', 'ok', 4000);
    try { await video.play(); } catch (e) {}
  }

  function resetRenderBtn() {
    const btn = document.getElementById('s-render');
    btn.textContent = '🎬 영상 렌더링 시작';
    btn.classList.add('btn-gold'); btn.classList.remove('btn-ghost');
  }

  function stopRender() {
    if (!S.rendering) return;
    S.rendering = false;
    cancelAnimationFrame(S.raf);
    try { S.recorder && S.recorder.stop(); } catch (e) {}
  }

  /* ================= 샘플 채우기 ================= */
  function fillSample(autogen) {
    document.getElementById('s-name').value = '제주 노지 햇감귤 10kg 로얄과';
    document.getElementById('s-points').value = '11월 28일 수확, 당도 11브릭스 이상\n10kg 24,900원 (정가 35,900원)\n새벽 수확 후 당일 발송';
    document.getElementById('s-cta').value = '지금 주문하면 내일 도착';
    document.getElementById('s-brand').value = '솔찬이네농수산';
    const tone = document.querySelector('input[name="s-tone"][value="deal"]');
    if (tone) tone.checked = true;
    document.getElementById('s-duration').value = '15';
    S.duration = 15;
    state.name = '제주 노지 햇감귤 10kg 로얄과';
    state.brand = '솔찬이네농수산';
    loadSamplePhotos().then(() => {
      SB.toast('샘플 상품과 사진을 채웠습니다.', 'ok');
      if (autogen) generate();
    });
  }

  /* ================= 바인딩 ================= */
  function bind() {
    const input = document.getElementById('s-photos');
    const drop = document.getElementById('s-drop');
    if (drop) {
      drop.addEventListener('click', () => input.click());
      drop.addEventListener('dragover', e => { e.preventDefault(); drop.classList.add('drag'); });
      drop.addEventListener('dragleave', () => drop.classList.remove('drag'));
      drop.addEventListener('drop', e => {
        e.preventDefault(); drop.classList.remove('drag');
        if (e.dataTransfer && e.dataTransfer.files) addPhotos(e.dataTransfer.files);
      });
    }
    if (input) input.addEventListener('change', () => {
      if (input.files) addPhotos(input.files);
      input.value = '';
    });

    document.getElementById('s-sample').addEventListener('click', () => fillSample(false));
    document.getElementById('s-gen').addEventListener('click', generate);
    document.getElementById('s-render').addEventListener('click', startRender);

    document.getElementById('s-download').addEventListener('click', () => {
      if (!S.blob) { SB.toast('먼저 렌더링을 해 주세요.', 'err'); return; }
      const ext = (S.blob.type || '').indexOf('mp4') >= 0 ? 'mp4' : 'webm';
      U.download(S.blob, U.safeName(state.name, 'shorts') + '_쇼츠_' + S.duration + 's.' + ext);
      SB.toast('영상 파일을 저장했습니다.', 'ok');
    });

    document.getElementById('s-preview-play').addEventListener('click', () => {
      const v = document.getElementById('s-video');
      if (!S.blob) return;
      document.getElementById('s-frame').classList.add('show-video');
      v.currentTime = 0;
      v.play().catch(() => {});
    });

    document.getElementById('s-copy-hook').addEventListener('click', () => {
      const t = (S.script && S.script.hook) || '';
      if (!t) { SB.toast('아직 대본이 없습니다.', 'err'); return; }
      U.copy(t, '훅 문구를 복사했습니다.');
    });

    document.getElementById('s-copy-tags').addEventListener('click', () => {
      if (!S.script) return;
      U.copy(S.script.hashtags.join(' '), '해시태그를 복사했습니다.');
    });

    document.getElementById('s-copy-script').addEventListener('click', () => {
      if (!S.script) return;
      collectScript();
      const t = '[훅] ' + S.script.hook + '\n\n' +
        S.script.cuts.map((c, i) => (i + 1) + '컷 · ' + c.caption + (c.sub ? ' / ' + c.sub : '')).join('\n') +
        '\n\n[가격] ' + (S.script.priceLine || '') + '\n[CTA] ' + (S.script.cta || '') +
        '\n\n' + S.script.hashtags.join(' ');
      U.copy(t, '전체 대본을 복사했습니다.');
    });

    document.querySelectorAll('.script-tabs button').forEach(b => {
      b.addEventListener('click', () => {
        U.$$('.script-tabs button').forEach(x => x.classList.remove('active'));
        b.classList.add('active');
        U.$$('#s-script-card .script-pane').forEach(p => p.classList.toggle('active', p.dataset.pane === b.dataset.spane));
      });
    });

    // 대본 수정 → 포스터 갱신
    const card = document.getElementById('s-script-card');
    card.addEventListener('input', () => { if (S.script && !S.rendering) drawPoster(); });

    document.getElementById('s-duration').addEventListener('change', e => {
      S.duration = parseInt(e.target.value, 10) || 15;
      if (S.script) drawPoster();
    });

    // 데모/딥링크 진입 시 자동 샘플
    if (SB.access.isDemo()) {
      const params = (function () { try { return new URLSearchParams(location.search); } catch (e) { return null; } })();
      if (params && params.get('demo') === '1') {
        setTimeout(() => fillSample(true), 300);
      }
    }
  }

  SB.shorts = {
    fillSample: fillSample,
    generate: generate,
    startRender: startRender,
    get state() { return S; }
  };

  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', bind);
  else bind();
})();
