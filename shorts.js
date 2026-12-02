/* =========================================================================
   셀러부스트 AI — shorts.js  v1.5
   모듈 A : 9:16 쇼츠 자동 제작기
   - 사진 + 동영상 클립 혼합 · 부드러운 켄번즈 · 크로스페이드 컷 전환
   - 프로 숏폼 자막(다크 박스 + 키워드 강조 + 자동 줄바꿈)
   - 성우 10종 ·자막 폰트 20종
   - AI 대본 3안(후킹/공감/특가) 선택 · 오류 상세 표시
   - 배경음악(BGM)은 v1.5에서 완전히 제거 — 나레이션과 영상에 집중
   ========================================================================= */
(function () {
  'use strict';
  const SB = window.SB = window.SB || {};
  const U = SB.util;
  const RATIOS = { '9:16': [720, 1280], '1:1': [720, 720], '16:9': [1280, 720] };
  let W = 720, H = 1280;
  const SAFE = 52;
  const XFADE = 0.34;            // 컷 전환 길이(초)
  const GOLD = '#f5cf6b';

  const S = {
    media: [],
    script: null,
    variants: [],
    varIdx: 0,
    duration: 15,
    blob: null,
    blobUrl: '',
    rendering: false,
    raf: 0,
    recorder: null,
    voice: 'v01',
    voiceRate: 1,
    font: 'blackhan',
    narrate: false,
    voiceBuf: null,
    narrBuf: null,
    narrSrc: null,
    previewSrc: null,
    ttsCache: null,
    fontsLoading: false,
    ratio: '9:16',
    captionStyle: 'pro',
    lastIdx: -1,
    snap: null,
    snapCtx: null,
    snapReady: false,
    wakeLock: null
  };
  S.ttsCache = new Map();

  /* ================= 기본 헬퍼 ================= */
  function loadVoiceRate() {
    try {
      const v = parseFloat(localStorage.getItem('sb.voiceRate') || '1');
      if (isFinite(v) && v >= 0.75 && v <= 1.5) return Math.round(v * 20) / 20;
    } catch (e) {}
    return 1;
  }
  S.voiceRate = loadVoiceRate();

  function easeOut(t) { return 1 - Math.pow(1 - U.clamp(t, 0, 1), 3); }
  function easeInOut(t) { t = U.clamp(t, 0, 1); return t < 0.5 ? 2 * t * t : 1 - Math.pow(-2 * t + 2, 2) / 2; }

  function fontOf(size, weight) {
    /* 1:1 · 16:9 처럼 세로가 짧은 프레임에서는 글자 크기도 함께 줄인다 */
    const k = H < 1100 ? 0.82 : 1;
    return (weight || SB.fonts.weight(S.font)) + ' ' + Math.max(9, Math.round(size * k)) + 'px ' + SB.fonts.stack(S.font);
  }

  function roundRect(ctx, x, y, w, h, r) {
    const rr = Math.max(0, Math.min(r, w / 2, h / 2));
    ctx.beginPath();
    ctx.moveTo(x + rr, y);
    ctx.arcTo(x + w, y, x + w, y + h, rr);
    ctx.arcTo(x + w, y + h, x, y + h, rr);
    ctx.arcTo(x, y + h, x, y, rr);
    ctx.arcTo(x, y, x + w, y, rr);
    ctx.closePath();
  }

  function wrapLines(ctx, text, maxW) {
    const words = String(text || '').replace(/\s+/g, ' ').trim().split(' ').filter(Boolean);
    const out = [];
    let line = '';
    for (let i = 0; i < words.length; i++) {
      const w = words[i];
      const test = line ? line + ' ' + w : w;
      if (ctx.measureText(test).width <= maxW) { line = test; continue; }
      if (line) { out.push(line); line = ''; }
      if (ctx.measureText(w).width <= maxW) { line = w; continue; }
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

  function fitText(ctx, text, o) {
    const maxW = o.maxW, maxLines = o.maxLines || 2;
    let size = o.size;
    const min = o.minSize || Math.round(o.size * 0.64);
    let lines = [];
    while (size >= min) {
      ctx.font = fontOf(size, o.weight);
      lines = wrapLines(ctx, text, maxW);
      if (lines.length <= maxLines) break;
      size -= 2;
    }
    if (lines.length > maxLines) {
      lines = lines.slice(0, maxLines);
      ctx.font = fontOf(size, o.weight);
      // 마지막 줄이 넘치면 말줄임
      while (lines[maxLines - 1] && ctx.measureText(lines[maxLines - 1]).width > maxW && lines[maxLines - 1].length > 2) {
        lines[maxLines - 1] = lines[maxLines - 1].slice(0, -2) + '…';
      }
    }
    return { lines: lines, size: size, lineHeight: size * (o.lineHeight || 1.32) };
  }

  /* 키워드/숫자 강조 */
  const HL_RE = /(\d[\d,]*\s?(?:원|%|kg|g|개|ml|L|cm|입|팩|박스|브릭스)|무료배송|최저가|당일\s?발송|당일|한정|오늘만|오늘까지|특가|1\+1|품절|새벽|산지직송|리뷰\s?\d+)/gi;
  function segmentsOf(line) {
    const out = [];
    let last = 0, m;
    HL_RE.lastIndex = 0;
    while ((m = HL_RE.exec(line)) !== null) {
      if (m.index > last) out.push({ t: line.slice(last, m.index), hl: false });
      out.push({ t: m[0], hl: true });
      last = m.index + m[0].length;
    }
    if (last < line.length) out.push({ t: line.slice(last), hl: false });
    return out.length ? out : [{ t: line, hl: false }];
  }

  function drawRichLine(ctx, line, cx, baseline, color, hlColor) {
    const segs = segmentsOf(line);
    ctx.textAlign = 'left';
    const widths = segs.map(s => ctx.measureText(s.t).width);
    let total = 0;
    for (let i = 0; i < widths.length; i++) total += widths[i];
    let x = cx - total / 2;
    for (let i = 0; i < segs.length; i++) {
      ctx.fillStyle = segs[i].hl ? hlColor : color;
      ctx.fillText(segs[i].t, x, baseline);
      x += widths[i];
    }
  }

  /* ================= 미디어 ================= */
  function mediaEl(item) {
    if (!item) return null;
    if (item.kind === 'video') {
      const v = item.video;
      if (v && v.readyState >= 2 && !v.paused) return { el: v, w: v.videoWidth || item.width, h: v.videoHeight || item.height };
      return item.posterImg && item.posterImg.complete ? { el: item.posterImg, w: item.posterImg.naturalWidth || item.width, h: item.posterImg.naturalHeight || item.height } : null;
    }
    if (!item.img || !item.img.complete) return null;
    return { el: item.img, w: item.img.naturalWidth || item.width, h: item.img.naturalHeight || item.height };
  }

  function drawCover(ctx, item, prog, dir, zoom) {
    const m = mediaEl(item);
    if (!m || !m.w || !m.h) return false;
    const e = easeInOut(prog);
    const z = 1.01 + (zoom == null ? 0.09 : zoom) * e;
    const s = Math.max(W / m.w, H / m.h) * z;
    const dw = m.w * s, dh = m.h * s;
    const panX = (dir >= 0 ? 1 : -1) * (e - 0.5) * 24;
    const panY = (e - 0.5) * -12;
    ctx.drawImage(m.el, (W - dw) / 2 + panX, (H - dh) / 2 + panY, dw, dh);
    return true;
  }

  function scrim(ctx, topA, botA) {
    let g = ctx.createLinearGradient(0, 0, 0, H * 0.40);
    g.addColorStop(0, 'rgba(4,7,15,' + topA + ')');
    g.addColorStop(1, 'rgba(4,7,15,0)');
    ctx.fillStyle = g; ctx.fillRect(0, 0, W, H * 0.40);
    g = ctx.createLinearGradient(0, H * 0.42, 0, H);
    g.addColorStop(0, 'rgba(4,7,15,0)');
    g.addColorStop(0.5, 'rgba(4,7,15,' + (botA * 0.72) + ')');
    g.addColorStop(1, 'rgba(4,7,15,' + botA + ')');
    ctx.fillStyle = g; ctx.fillRect(0, H * 0.42, W, H * 0.58);
  }

  function brandChip(ctx, text) {
    ctx.save();
    ctx.font = fontOf(24, 800);
    ctx.textAlign = 'left'; ctx.textBaseline = 'middle';
    const label = '● ' + text;
    const w = Math.min(ctx.measureText(label).width + 34, W - 120);
    ctx.fillStyle = 'rgba(10,14,24,.46)';
    roundRect(ctx, SAFE, 54, w, 48, 24); ctx.fill();
    ctx.strokeStyle = 'rgba(255,255,255,.26)'; ctx.lineWidth = 1.2; ctx.stroke();
    ctx.fillStyle = GOLD;
    ctx.fillText('●', SAFE + 16, 79);
    ctx.fillStyle = '#fff';
    ctx.fillText(text, SAFE + 34, 79, w - 52);
    ctx.restore();
  }

  function watermark(ctx, demo) {
    ctx.save();
    ctx.font = fontOf(19, 700);
    ctx.fillStyle = 'rgba(255,255,255,.42)';
    ctx.textAlign = 'right'; ctx.textBaseline = 'alphabetic';
    ctx.fillText('SELLERBOOST AI', W - SAFE, H - 30);
    if (demo) {
      ctx.save();
      ctx.translate(W - 100, 262);
      ctx.rotate(-Math.PI / 2);
      ctx.font = fontOf(26, 900);
      ctx.fillStyle = 'rgba(255,255,255,.4)';
      ctx.textAlign = 'left';
      ctx.fillText('DEMO', 0, 0);
      ctx.restore();
    }
    ctx.restore();
  }

  /* ================= 장면 ================= */
  function drawHook(ctx, scene, p, t) {
    if (!drawCover(ctx, scene.media, p, 1, 0.10)) {
      const g = ctx.createLinearGradient(0, 0, W, H);
      g.addColorStop(0, '#1b2340'); g.addColorStop(1, '#0b1020');
      ctx.fillStyle = g; ctx.fillRect(0, 0, W, H);
    }
    scrim(ctx, 0.55, 0.88);
    // 훅 문구 뒤 앵은 밴드 (프로 숏폼처럼 글자가 또렷하게)
    const band = ctx.createLinearGradient(0, H * 0.26, 0, H * 0.66);
    band.addColorStop(0, 'rgba(4,7,15,0)');
    band.addColorStop(0.34, 'rgba(4,7,15,.42)');
    band.addColorStop(0.72, 'rgba(4,7,15,.42)');
    band.addColorStop(1, 'rgba(4,7,15,0)');
    ctx.fillStyle = band; ctx.fillRect(0, H * 0.26, W, H * 0.40);
    brandChip(ctx, state.brand);

    // 상단 라벨
    ctx.save();
    ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
    ctx.font = fontOf(23, 800);
    const lab = '3초만 보세요';
    const lw = ctx.measureText(lab).width + 46;
    ctx.fillStyle = 'rgba(245,207,107,.16)';
    roundRect(ctx, (W - lw) / 2, 158, lw, 46, 23); ctx.fill();
    ctx.strokeStyle = 'rgba(245,207,107,.45)'; ctx.lineWidth = 1.2; ctx.stroke();
    ctx.fillStyle = GOLD;
    ctx.fillText(lab, W / 2, 182);
    ctx.restore();

    // 훅 문구 — 줄 단위로 살짝 떠오르며 등장
    const hook = (S.script && S.script.hook) || '이 상품, 사기 전에 꼭 보세요';
    const f = fitText(ctx, hook, { maxW: W - SAFE * 2 - 24, maxLines: 4, size: 66, minSize: 42, lineHeight: 1.30 });
    ctx.save();
    ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
    ctx.font = fontOf(f.size);
    ctx.shadowColor = 'rgba(0,0,0,.6)'; ctx.shadowBlur = 26; ctx.shadowOffsetY = 6;
    const blockH = f.lines.length * f.lineHeight;
    let y = H * 0.44 - blockH / 2 + f.lineHeight / 2;
    f.lines.forEach(function (l, i) {
      const rev = U.clamp((p * 3.2 - i * 0.22) / 0.6, 0, 1);
      const a = easeOut(rev);
      ctx.globalAlpha = a;
      drawRichLine(ctx, l, W / 2, y + (1 - a) * 26, '#ffffff', GOLD);
      y += f.lineHeight;
    });
    ctx.globalAlpha = 1;
    ctx.shadowColor = 'transparent';
    ctx.fillStyle = GOLD;
    roundRect(ctx, W / 2 - 32, y - f.lineHeight * 0.30, 64, 5, 2.5); ctx.fill();
    ctx.restore();

    // 하단 안내
    ctx.save();
    ctx.textAlign = 'center';
    ctx.font = fontOf(24, 700);
    ctx.fillStyle = 'rgba(255,255,255,.72)';
    ctx.fillText('끝까지 보면 가격이 나옵니다', W / 2, H - 172);
    ctx.restore();

    watermark(ctx, scene.demo);
  }

  function drawCaption(ctx, caption, sub, bottom, local) {
    const maxW = W - SAFE * 2 - 68;
    const f = fitText(ctx, caption, { maxW: maxW, maxLines: 2, size: 56, minSize: 38, lineHeight: 1.32 });
    const subSize = 28;
    let subLines = [];
    ctx.font = fontOf(subSize, 700);
    if (sub) subLines = wrapLines(ctx, sub, maxW).slice(0, 1);
    const padX = 34, padY = 24, gap = subLines.length ? 12 : 0;
    ctx.font = fontOf(f.size);
    let maxLine = 0;
    f.lines.forEach(function (l) { maxLine = Math.max(maxLine, ctx.measureText(l).width); });
    if (subLines.length) {
      ctx.font = fontOf(subSize, 700);
      maxLine = Math.max(maxLine, ctx.measureText(subLines[0]).width);
    }
    const boxW = Math.min(W - SAFE * 2, maxLine + padX * 2);
    // 보조 문구가 상자 밖으로 나가 잘리지 않도록 높이 계산을 맞춘다 (v1.5)
    const boxH = f.lines.length * f.lineHeight + (subLines.length ? gap + subSize * 1.38 : 0) + padY * 2;
    const bx = (W - boxW) / 2;
    // 등장 애니메이션 (살짝 떠오르며 나타남)
    const pop = easeOut(U.clamp(((local == null ? 1 : local) * 4.2) / 0.9, 0, 1));
    const by = bottom - boxH + (1 - pop) * 26;

    ctx.save();
    ctx.globalAlpha = pop;
    ctx.fillStyle = 'rgba(8,12,22,.66)';
    roundRect(ctx, bx, by, boxW, boxH, 22); ctx.fill();
    ctx.strokeStyle = 'rgba(255,255,255,.13)'; ctx.lineWidth = 1.4; ctx.stroke();
    ctx.fillStyle = GOLD;
    roundRect(ctx, bx + 14, by + 16, 5, boxH - 32, 2.5); ctx.fill();

    ctx.font = fontOf(f.size);
    ctx.textBaseline = 'alphabetic';
    let y = by + padY + f.lineHeight * 0.78;
    f.lines.forEach(function (l) {
      drawRichLine(ctx, l, W / 2 + 6, y, '#ffffff', GOLD);
      y += f.lineHeight;
    });
    if (subLines.length) {
      ctx.font = fontOf(subSize, 700);
      ctx.fillStyle = 'rgba(226,232,240,.9)';
      ctx.textAlign = 'center';
      ctx.fillText(subLines[0], W / 2 + 6, by + padY + f.lines.length * f.lineHeight + gap + subSize * 0.95);
    }
    ctx.restore();
  }

  /* ================= DropCut 스타일 프로 자막 ================= */
  function sceneTag(scene) {
    const s = S.script || {};
    if (s.tag) return String(s.tag).slice(0, 18);
    const hook = String(s.hook || '').split(/[,.!?·\n]/)[0].trim();
    if (hook) return hook.slice(0, 16);
    return scene.brand || '';
  }

  /* 상단 강조 태그 + 굵은 외곽선 2색 메인 타이틀 + 하단 내레이션 자막 */
  function drawProCaption(ctx, scene, p) {
    const t = U.clamp(p == null ? 1 : p, 0, 1);
    const appear = easeOut(U.clamp(t / 0.16, 0, 1));
    if (appear <= 0) return;
    const maxW = W - SAFE * 2 - 24;
    const caption = String(scene.caption || '').trim();
    const f = fitText(ctx, caption, { maxW: maxW, maxLines: 2, size: 64, minSize: 40, lineHeight: 1.24, weight: 900 });
    const tag = sceneTag(scene);
    const blockH = (tag ? 46 : 0) + f.lines.length * f.lineHeight;
    const top = H * 0.46 - blockH / 2;

    ctx.save();
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.globalAlpha = appear;
    ctx.translate(W / 2, H * 0.46);
    ctx.scale(0.94 + 0.06 * appear, 0.94 + 0.06 * appear);
    ctx.translate(-W / 2, -H * 0.46);

    if (tag) {
      ctx.font = fontOf(27, 900);
      const tagSize = Math.max(9, Math.round((H < 1100 ? 0.82 : 1) * 27));
      ctx.lineJoin = 'round';
      ctx.lineWidth = tagSize * 0.26;
      ctx.strokeStyle = 'rgba(8,11,20,.9)';
      ctx.strokeText(tag, W / 2, top + 20);
      ctx.fillStyle = '#ffd93d';
      ctx.fillText(tag, W / 2, top + 20);
    }

    ctx.font = fontOf(f.size, 900);
    ctx.lineJoin = 'round';
    ctx.miterLimit = 2;
    const lw = Math.max(4, Math.round(f.size * 0.20 * (H < 1100 ? 0.82 : 1)));
    let y = top + (tag ? 46 : 0) + f.lineHeight * 0.72;
    f.lines.forEach(function (l, i) {
      ctx.lineWidth = lw;
      ctx.strokeStyle = 'rgba(8,11,20,.92)';
      ctx.strokeText(l, W / 2, y);
      ctx.fillStyle = (f.lines.length > 1 && i === 1) ? '#ffe14d' : '#ffffff';
      ctx.fillText(l, W / 2, y);
      y += f.lineHeight;
    });
    ctx.restore();

    /* 하단 내레이션 자막 (작은 검정 바) */
    const sub = String(scene.sub || '').trim();
    if (sub) {
      const subSize = Math.max(9, Math.round((H < 1100 ? 0.82 : 1) * 27));
      const baseY = H - 132;
      const lines = (function () {
        ctx.save();
        ctx.font = fontOf(27, 800);
        const r = wrapLines(ctx, sub, maxW - 60);
        ctx.restore();
        return r.slice(0, 2);
      })();
      ctx.save();
      ctx.font = fontOf(27, 800);
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      let maxLine = 0;
      lines.forEach(function (l) { maxLine = Math.max(maxLine, ctx.measureText(l).width); });
      const boxW = Math.min(W - SAFE * 2, maxLine + 46);
      const boxH = lines.length * subSize * 1.34 + 20;
      ctx.globalAlpha = appear;
      ctx.fillStyle = 'rgba(8,11,20,.62)';
      roundRect(ctx, (W - boxW) / 2, baseY - boxH / 2, boxW, boxH, 14);
      ctx.fill();
      lines.forEach(function (l, i) {
        ctx.fillStyle = '#fff';
        ctx.fillText(l, W / 2, baseY - boxH / 2 + 12 + subSize * 0.72 + i * subSize * 1.34);
      });
      ctx.restore();
    }
  }

  /* 형광 하이라이트 (예능 자막) 스타일 */
  function drawNeonCaption(ctx, scene, p) {
    const t = U.clamp(p == null ? 1 : p, 0, 1);
    const appear = easeOut(U.clamp(t / 0.16, 0, 1));
    if (appear <= 0) return;
    const maxW = W - SAFE * 2 - 40;
    const f = fitText(ctx, String(scene.caption || ''), { maxW: maxW - 40, maxLines: 2, size: 58, minSize: 38, lineHeight: 1.45, weight: 900 });
    ctx.save();
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.globalAlpha = appear;
    ctx.font = fontOf(f.size, 900);
    const blockH = f.lines.length * f.lineHeight;
    let y = H * 0.50 - blockH / 2 + f.lineHeight / 2;
    f.lines.forEach(function (l) {
      const w = ctx.measureText(l).width;
      ctx.fillStyle = '#ffe14d';
      roundRect(ctx, W / 2 - w / 2 - 14, y - f.lineHeight * 0.52, w + 28, f.lineHeight * 0.98, 6);
      ctx.fill();
      ctx.fillStyle = '#101319';
      ctx.fillText(l, W / 2, y);
      y += f.lineHeight;
    });
    ctx.restore();
    const sub = String(scene.sub || '').trim();
    if (sub) {
      const f2 = fitText(ctx, sub, { maxW: maxW, maxLines: 1, size: 27, minSize: 20, weight: 800 });
      ctx.save();
      ctx.font = fontOf(f2.size, 800);
      ctx.textAlign = 'center';
      ctx.lineJoin = 'round';
      ctx.lineWidth = Math.max(3, Math.round(f2.size * 0.18));
      ctx.strokeStyle = 'rgba(8,11,20,.85)';
      const sy = H - 150;
      ctx.strokeText(f2.lines[0] || sub, W / 2, sy);
      ctx.fillStyle = '#fff';
      ctx.fillText(f2.lines[0] || sub, W / 2, sy);
      ctx.restore();
    }
  }

  function drawPhoto(ctx, scene, p) {
    if (!drawCover(ctx, scene.media, p, scene.dir, 0.075)) {
      ctx.fillStyle = '#0b1020'; ctx.fillRect(0, 0, W, H);
    }
    const pro = S.captionStyle !== 'box';
    scrim(ctx, pro ? 0.34 : 0.42, pro ? 0.74 : 0.86);
    if (scene.brand) brandChip(ctx, scene.brand);
    if (S.captionStyle === 'neon') drawNeonCaption(ctx, scene, p);
    else if (S.captionStyle === 'box') drawCaption(ctx, scene.caption || '', scene.sub || '', H - 196, p);
    else drawProCaption(ctx, scene, p);
    watermark(ctx, scene.demo);
  }

  function drawEnd(ctx, t, scene) {
    const g = ctx.createLinearGradient(0, 0, W, H);
    g.addColorStop(0, '#111a3a'); g.addColorStop(0.5, '#1b2456'); g.addColorStop(1, '#080d1c');
    ctx.fillStyle = g; ctx.fillRect(0, 0, W, H);

    const rg = ctx.createRadialGradient(W * 0.5, H * 0.34, 30, W * 0.5, H * 0.34, 560);
    rg.addColorStop(0, 'rgba(245,207,107,.22)');
    rg.addColorStop(1, 'rgba(245,207,107,0)');
    ctx.fillStyle = rg; ctx.fillRect(0, 0, W, H);

    // 은은한 라인
    ctx.strokeStyle = 'rgba(255,255,255,.06)'; ctx.lineWidth = 1;
    for (let i = 0; i < 5; i++) {
      ctx.beginPath(); ctx.moveTo(SAFE, 220 + i * 62); ctx.lineTo(W - SAFE, 220 + i * 62); ctx.stroke();
    }

    const s = S.script || {};
    const a = easeOut(U.clamp(t / 0.5, 0, 1));
    ctx.save();
    ctx.globalAlpha = a;
    ctx.textAlign = 'center';

    ctx.font = fontOf(24, 800);
    ctx.fillStyle = 'rgba(199,210,254,.9)';
    ctx.fillText(state.brand || '솔찬이네농수산', W / 2, 210);

    const nf = fitText(ctx, state.name || '상품명', { maxW: W - SAFE * 2 - 40, maxLines: 3, size: 54, minSize: 34, lineHeight: 1.32 });
    ctx.font = fontOf(nf.size);
    ctx.fillStyle = '#fff';
    let y = H * 0.32;
    nf.lines.forEach(function (l) { ctx.fillText(l, W / 2, y); y += nf.lineHeight; });

    const priceLine = s.priceLine || (state.price ? '지금 ' + U.won(state.price) + '원' : '한정 수량');
    const pf = fitText(ctx, priceLine, { maxW: W - SAFE * 2 - 40, maxLines: 1, size: 58, minSize: 30, weight: 900, lineHeight: 1.2 });
    ctx.font = fontOf(pf.size, 900);
    ctx.fillStyle = GOLD;
    ctx.shadowColor = 'rgba(245,207,107,.5)'; ctx.shadowBlur = 26;
    ctx.fillText(pf.lines[0] || priceLine, W / 2, H * 0.56, W - SAFE * 2 - 40);
    ctx.shadowBlur = 0;

    const btn = s.cta || '지금 주문하기';
    ctx.font = fontOf(40, 900);
    const bw = Math.min(ctx.measureText(btn).width + 128, W - SAFE * 2 - 24);
    const by = H * 0.64;
    const bg = ctx.createLinearGradient(0, by, 0, by + 104);
    bg.addColorStop(0, '#f7d888'); bg.addColorStop(1, '#d9a92c');
    ctx.fillStyle = bg;
    roundRect(ctx, (W - bw) / 2, by, bw, 104, 52); ctx.fill();
    ctx.fillStyle = '#1a1405';
    ctx.textBaseline = 'middle';
    ctx.fillText(btn, W / 2, by + 54, bw - 40);
    ctx.textBaseline = 'alphabetic';

    ctx.font = fontOf(23, 700);
    ctx.fillStyle = 'rgba(199,210,254,.8)';
    ctx.fillText((s.hashtags || []).slice(0, 3).join('  '), W / 2, H * 0.80, W - SAFE * 2);

    ctx.font = fontOf(21, 700);
    ctx.fillStyle = 'rgba(255,255,255,.4)';
    ctx.fillText('셀러부스트 AI로 제작 · 원철프로그램연구소', W / 2, H - 74);
    ctx.restore();

    watermark(ctx, scene.demo);
  }

  /* ================= 타임라인 ================= */
  function buildTimeline() {
    const s = S.script;
    if (!s || !s.cuts || !s.cuts.length) return { scenes: [], total: 0 };
    const n = s.cuts.length;
    const hookDur = 2.6;
    let endDur = 3.3;
    const base = S.duration;
    // 나레이션이 있으면 그 길이에 맞춰 영상을 늘린다(목소리가 잘리지 않게). 최대 60초.
    const narrDur = (S.narrate && S.voiceBuf) ? (S.voiceBuf.duration / (S.voiceRate || 1)) : 0;
    const total = narrDur ? Math.min(60, Math.max(base, narrDur + 0.9)) : base;
    const body = Math.max(1.2, total - hookDur - endDur);

    // 컷 길이: 자막이 긴 컷에 시간을 더 준다(목소리와 자막 타이밍을 맞춘다)
    const weights = s.cuts.map(function (c) {
      return Math.max(6, String(c.caption || '').length + String(c.sub || '').length * 0.4);
    });
    const wsum = weights.reduce(function (a, b) { return a + b; }, 0) || 1;
    const minEach = 1.3;
    let durs;
    if (minEach * n >= body) {
      durs = s.cuts.map(function () { return body / n; });
    } else {
      const extra = body - minEach * n;
      durs = weights.map(function (w) { return minEach + extra * (w / wsum); });
    }

    const scenes = [];
    const first = S.media[0];
    scenes.push({ type: 'hook', dur: hookDur, media: first, demo: state.demo });
    s.cuts.forEach(function (c, i) {
      const item = S.media.length ? S.media[i % S.media.length] : null;
      scenes.push({
        type: 'photo', dur: durs[i] || 1.5, media: item,
        caption: c.caption, sub: c.sub,
        dir: i % 2 === 0 ? 1 : -1, brand: state.brand, demo: state.demo
      });
    });
    scenes.push({ type: 'end', dur: endDur, demo: state.demo });
    const sum = scenes.reduce(function (a, sc) { return a + sc.dur; }, 0);
    return { scenes: scenes, total: sum };
  }

  function activeVideo(scene) {
    if (!scene || !scene.media || scene.media.kind !== 'video') return null;
    return scene.media.video || null;
  }

  function syncVideos(scene) {
    const v = activeVideo(scene);
    S.media.forEach(function (m) {
      if (m.kind !== 'video' || !m.video) return;
      if (m.video === v) {
        try {
          m.video.loop = true;
          if (m.video.paused) m.video.play().catch(function () {});
        } catch (e) {}
      } else if (!m.video.paused) {
        try { m.video.pause(); } catch (e) {}
      }
    });
  }

  function drawScene(ctx, scene, local) {
    if (!scene) return;
    if (scene.type === 'hook') drawHook(ctx, scene, local, local * scene.dur);
    else if (scene.type === 'photo') drawPhoto(ctx, scene, local);
    else drawEnd(ctx, local * scene.dur, scene);
  }

  function drawAt(ctx, tl, ms) {
    if (!tl.scenes.length) return;
    if (!S.snap) {
      S.snap = document.createElement('canvas');
      S.snap.width = W; S.snap.height = H;
      S.snapCtx = S.snap.getContext('2d');
    }
    const t = Math.min(tl.total - 0.001, ms / 1000);
    let acc = 0, idx = 0, scene = tl.scenes[0];
    for (let i = 0; i < tl.scenes.length; i++) {
      const sc = tl.scenes[i];
      if (t < acc + sc.dur || i === tl.scenes.length - 1) { scene = sc; idx = i; break; }
      acc += sc.dur;
    }
    const local = U.clamp((t - acc) / scene.dur, 0, 1);

    if (idx !== S.lastIdx) {
      if (S.lastIdx >= 0 && S.snapCtx) {
        try {
          S.snapCtx.clearRect(0, 0, W, H);
          S.snapCtx.drawImage(ctx.canvas, 0, 0, W, H);
          S.snapReady = true;
        } catch (e) { S.snapReady = false; }
      }
      S.lastIdx = idx;
      syncVideos(scene);
    }

    ctx.save();
    ctx.fillStyle = '#05070f';
    ctx.fillRect(0, 0, W, H);
    if (S.snapReady && local < XFADE) {
      try { ctx.drawImage(S.snap, 0, 0, W, H); } catch (e) {}
      const p = local / XFADE;
      ctx.globalAlpha = easeInOut(p);
      drawScene(ctx, scene, p * 0.35);
      ctx.globalAlpha = 1;
    } else {
      S.snapReady = false;
      drawScene(ctx, scene, local);
    }
    ctx.restore();

    // 상단 진행 게이지
    const prog = U.clamp(t / tl.total, 0, 1);
    ctx.save();
    ctx.fillStyle = 'rgba(0,0,0,.22)';
    ctx.fillRect(0, 0, W, 7);
    const g = ctx.createLinearGradient(0, 0, W, 0);
    g.addColorStop(0, '#f7d888'); g.addColorStop(1, GOLD);
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, W * prog, 7);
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
    U.$$('#s-cuts input[data-cut]').forEach(function (inp, i) {
      const c = S.script.cuts[i];
      if (c) c.caption = inp.value.trim();
    });
    U.$$('#s-cuts input[data-sub]').forEach(function (inp, i) {
      const c = S.script.cuts[i];
      if (c) c.sub = inp.value.trim();
    });
    const priceEl = document.querySelector('#s-cuts input[data-price]');
    if (priceEl) S.script.priceLine = priceEl.value.trim();
    return S.script;
  }

  function renderVariants() {
    const box = document.getElementById('s-variants');
    if (!box) return;
    if (!S.variants.length) { box.hidden = true; box.innerHTML = ''; return; }
    box.hidden = false;
    box.innerHTML = S.variants.map(function (v, i) {
      return '<button class="var-card' + (i === S.varIdx ? ' on' : '') + '" type="button" data-var="' + i + '">' +
        '<span class="vc-top"><span class="vc-short">' + U.esc(v.short || String(i + 1)) + '</span>' +
        '<b>' + U.esc(v.label || ('대본 ' + (i + 1))) + '</b>' +
        '<span class="vc-pick">' + (i === S.varIdx ? '적용 중' : '적용') + '</span></span>' +
        '<span class="vc-desc">' + U.esc(v.desc || '') + '</span>' +
        '<span class="vc-hook">“' + U.esc(v.hook || '') + '”</span>' +
        '<span class="vc-cuts">' + ((v.cuts && v.cuts.length) || 0) + '컷 · 해시태그 ' + ((v.hashtags && v.hashtags.length) || 0) + '개</span>' +
        '</button>';
    }).join('');
    U.$$('#s-variants [data-var]').forEach(function (b) {
      b.addEventListener('click', function () { applyVariant(b.dataset.var); });
    });
  }

  function renderScriptUI() {
    const s = S.script;
    if (!s) return;
    document.getElementById('s-script-card').hidden = false;
    renderVariants();
    document.getElementById('s-hook').textContent = s.hook;
    const cuts = document.getElementById('s-cuts');
    const rows = s.cuts.map(function (c, i) {
      return '<div class="cut"><span class="n">' + (i + 1) + '</span><div>' +
        '<input class="input" data-cut="' + i + '" value="' + U.esc(c.caption) + '" maxlength="60">' +
        '<input class="input" data-sub="' + i + '" value="' + U.esc(c.sub || '') + '" maxlength="40" style="font-size:11.5px;font-weight:700;color:#64748b;margin-top:2px">' +
        '</div></div>';
    }).join('');
    const priceRow = '<div class="cut" style="background:#fffdf6;border-color:#f0dfae"><span class="n" style="background:#fdf7e3;color:#a16207">₩</span><div>' +
      '<input class="input" data-price="1" value="' + U.esc(s.priceLine || '') + '" maxlength="40" placeholder="가격 한 줄 (엔딩 카드)">' +
      '<small>엔딩 카드에 크게 표시됩니다</small></div></div>';
    cuts.innerHTML = rows + priceRow;

    document.getElementById('s-tags').innerHTML = s.hashtags.map(function (t) {
      return '<span class="tag">' + U.esc(t) + '</span>';
    }).join('');

    document.getElementById('s-render').disabled = false;
    document.getElementById('s-preview-play').disabled = !S.blob;
    narrateEnough();
  }

  function narrateText() {
    if (!S.script) return '';
    const parts = [S.script.hook];
    S.script.cuts.forEach(function (c) { if (c.caption) parts.push(c.caption); });
    if (S.script.priceLine) parts.push(S.script.priceLine);
    if (S.script.cta) parts.push(S.script.cta);
    return parts.filter(Boolean).join('. ');
  }

  /* ================= 미디어 UI ================= */
  function renderThumbs() {
    const box = document.getElementById('s-thumbs');
    if (!box) return;
    box.innerHTML = S.media.map(function (m, i) {
      const badge = m.kind === 'video'
        ? '<span class="vbadge">▶ ' + SB.media.fmtDur(m.duration) + '</span>'
        : '';
      return '<div class="thumb' + (m.kind === 'video' ? ' is-video' : '') + '">' +
        '<img src="' + (m.dataUrl || m.poster || '') + '" alt="미디어 ' + (i + 1) + '">' + badge +
        '<span class="idx">' + (i + 1) + '</span>' +
        '<button class="x" type="button" data-del="' + i + '" aria-label="삭제">✕</button></div>';
    }).join('');
    U.$$('#s-thumbs [data-del]').forEach(function (b) {
      b.addEventListener('click', function (ev) {
        ev.stopPropagation();
        const i = Number(b.dataset.del);
        SB.media.release(S.media[i]);
        S.media.splice(i, 1);
        renderThumbs();
        if (S.script) drawPoster();
      });
    });
    const counter = document.getElementById('s-media-count');
    if (counter) counter.textContent = S.media.length ? S.media.length + '개 첨부됨 (사진 ' + S.media.filter(function (m) { return m.kind === 'image'; }).length + ' · 영상 ' + S.media.filter(function (m) { return m.kind === 'video'; }).length + ')' : '';
  }

  async function addFiles(files) {
    const room = SB.media.limits.room - S.media.length;
    if (room <= 0) { SB.toast('미디어는 최대 ' + SB.media.limits.room + '개까지 넣을 수 있습니다.', 'err'); return; }
    const note = document.getElementById('s-drop-note');
    if (note) note.textContent = '불러오는 중…';
    try {
      const items = await SB.media.read(files, room);
      S.media = S.media.concat(items);
      renderThumbs();
      if (items.errors && items.errors.length) SB.toast(items.errors[0], 'err', 5000);
      if (S.script) drawPoster();
      if (S.media.length === 1) SB.toast('첫 장이 쇼츠의 첫 컷이 됩니다. 사진 2장 이상을 권장합니다.', 'ok');
      document.dispatchEvent(new CustomEvent('sb:media', { detail: { count: S.media.length, add: items.length } }));
    } catch (e) {
      SB.toast(e.message || '파일을 읽지 못했습니다.', 'err', 5000);
    } finally {
      if (note) note.textContent = '';
    }
  }

  async function loadSamplePhotos() {
    S.media = [];
    for (const url of SB.sample.photos) {
      const img = await U.urlToImage(url);
      S.media.push({ kind: 'image', name: url.split('/').pop(), dataUrl: U.imgToDataUrl(img), img: img, width: img.naturalWidth, height: img.naturalHeight });
    }
    renderThumbs();
    document.dispatchEvent(new CustomEvent('sb:media', { detail: { count: S.media.length, add: S.media.length } }));
  }

  /* ================= 생성 (대본 3안) ================= */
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
    btn.innerHTML = '<span class="spin"></span> 대본 3안 생성 중';
    note.textContent = 'AI가 성격이 다른 3가지 대본(후킹·공감·특가)을 만들고 있습니다…';
    SB.hideAiError('s-gen-err');

    try {
      if (!SB.access.consume()) { SB.openLicense(); return; }
      const res = await SB.ai.generateShorts(input);
      const list = (res && res.variants) || [];
      if (!list.length) throw new Error('AI가 대본을 만들지 못했습니다. 다시 시도해 주세요.');
      S.variants = list;
      S.varIdx = 0;
      S.script = list[0];
      state.demo = !SB.api.getKey() || SB.access.isDemo();
      if (SB.access.isDemo() && SB.license.get()) state.demo = false;
      state.name = input.name;
      renderScriptUI();
      await SB.fonts.load(S.font);
      drawPoster();
      note.textContent = res.source === 'gemini'
        ? 'Gemini(' + (res.model || 'AI') + ')로 성격이 다른 3가지 대본을 만들었습니다. 하나를 골라 쓰세요.'
        : 'API 키가 없어 내장 샘플 생성기로 3가지 대본을 만들었습니다. 키를 등록하면 문장이 더 좋아집니다.';
      SB.toast('대본 3안이 완성됐습니다. 하나를 골라 렌더링하세요.', 'ok');
      const card = document.getElementById('s-script-card');
      card.scrollIntoView({ behavior: 'smooth', block: 'start' });
    } catch (e) {
      note.textContent = '생성 실패 — 원인을 아래에 그대로 표시했습니다(상태코드·구글 메시지·시도 모델).';
      SB.showAiError('s-gen-err', e, '대본 생성 실패');
      SB.toast('대본 생성 실패: ' + (e.message || e), 'err', 6000);
    } finally {
      btn.disabled = false;
      btn.textContent = old;
    }
  }

  /* 대본 3안 중 하나를 자막·나레이션에 적용 */
  function applyVariant(i) {
    if (!S.variants.length) return;
    const idx = Math.max(0, Math.min(S.variants.length - 1, Number(i) || 0));
    if (S.script && S.variants[S.varIdx]) collectScript();
    S.varIdx = idx;
    S.script = S.variants[idx];
    renderScriptUI();
    drawPoster();
    const v = S.variants[idx];
    SB.toast('대본 ' + (v.short || '') + ' ' + (v.label || '') + ' 적용 — 자막·나레이션에 반영됩니다', 'ok', 2200);
  }

  function drawPoster() {
    const canvas = document.getElementById('s-canvas');
    if (!canvas || !S.script) return;
    const ctx = canvas.getContext('2d');
    collectScript();
    const tl = buildTimeline();
    if (!tl.scenes.length) return;
    const empty = document.getElementById('s-empty');
    if (empty) empty.style.display = 'none';
    document.getElementById('s-frame').classList.remove('show-video');
    S.lastIdx = -1; S.snapReady = false;
    drawAt(ctx, tl, 420);
    document.getElementById('s-meta').textContent = '포스터 프레임 · ' + S.duration + '초 대기';
  }

  /* ================= 렌더링 ================= */
  async function requestWakeLock() {
    try {
      if ('wakeLock' in navigator && document.visibilityState === 'visible') {
        S.wakeLock = await navigator.wakeLock.request('screen');
      }
    } catch (e) { S.wakeLock = null; }
  }
  function releaseWakeLock() {
    try { if (S.wakeLock) S.wakeLock.release(); } catch (e) {}
    S.wakeLock = null;
  }

  async function startRender() {
    if (S.rendering) { stopRender(); return; }
    if (!S.script) { SB.toast('먼저 대본을 생성해 주세요.', 'err'); return; }
    if (!S.media.length) { SB.toast('사진이나 동영상을 1개 이상 넣어 주세요.', 'err'); return; }
    collectScript();

    state.demo = SB.access.isDemo() && !(SB.license.get() && !SB.license.get().expired);
    const canvas = document.getElementById('s-canvas');
    const ctx = canvas.getContext('2d');
    await SB.fonts.load(S.font);
    const tl = buildTimeline();
    if (!('MediaRecorder' in window) || !canvas.captureStream) {
      SB.toast('이 브라우저는 영상 녹화를 지원하지 않습니다. 크롬·삼성 인터넷 최신 버전을 사용해 주세요.', 'err', 6000);
      return;
    }

    document.getElementById('s-frame').classList.remove('show-video');
    document.getElementById('s-empty').style.display = 'none';

    // 오디오 준비 (AI 성우 나레이션만 · BGM 없음)
    if (SB.audio) SB.audio.ensure();
    const hasAudio = !!(S.narrate && S.voiceBuf);
    let dest = null;
    if (hasAudio && SB.audio) dest = SB.audio.beginRecording();

    const canvasStream = canvas.captureStream(30);
    let stream = canvasStream;
    if (dest) {
      try {
        stream = new MediaStream(canvasStream.getVideoTracks().concat(dest.stream.getAudioTracks()));
      } catch (e) { stream = canvasStream; }
    }

    const mime = U.pickMime(hasAudio);
    let rec;
    try {
      const opt = { videoBitsPerSecond: 8000000 };
      if (mime) opt.mimeType = mime;
      if (hasAudio && dest) opt.audioBitsPerSecond = 128000;
      rec = new MediaRecorder(stream, opt);
    } catch (e) {
      try { rec = new MediaRecorder(stream); }
      catch (e2) {
        SB.toast('녹화를 시작하지 못했습니다: ' + (e2.message || e2), 'err', 6000);
        if (SB.audio) SB.audio.endRecording();
        return;
      }
    }

    const chunks = [];
    rec.ondataavailable = function (ev) { if (ev.data && ev.data.size) chunks.push(ev.data); };
    const done = new Promise(function (resolve) {
      rec.onstop = function () {
        stream.getTracks().forEach(function (t) { try { t.stop(); } catch (e) {} });
        const type = ((rec.mimeType || mime || 'video/webm').split(';')[0]) || 'video/webm';
        resolve(new Blob(chunks, { type: type }));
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
    const totalMs = tl.total * 1000;

    S.lastIdx = -1; S.snapReady = false;
    await requestWakeLock();
    try { drawAt(ctx, tl, 0); } catch (e) {}

    // 오디오 시작 (AI 성우 나레이션)
    const narrOn = !!(S.narrate && S.voiceBuf && SB.audio);
    if (narrOn) {
      try {
        // 말하기 속도만큼 길이를 늘리거나 줄인 오디오(피치 유지)를 만들어 녹음한다
        S.narrBuf = SB.audio.stretch(S.voiceBuf, S.voiceRate);
        S.narrSrc = SB.audio.playBuffer(S.narrBuf);
      } catch (e) { S.narrSrc = null; S.narrBuf = null; }
    }

    try { rec.start(200); } catch (e) {
      SB.toast('녹화를 시작하지 못했습니다: ' + (e.message || e), 'err', 6000);
      S.rendering = false; resetRenderBtn(); releaseWakeLock();
      if (SB.audio) { SB.audio.stop(); SB.audio.endRecording(); }
      return;
    }

    let acc = 0, last = performance.now();
    let wakeFrame = null;
    /* 중지 버튼이 취소한 프레임을 기다리며 멈추지 않도록, 깨우는 함수를 밖에 둔다 */
    S.frameWake = function () { if (wakeFrame) { const w = wakeFrame; wakeFrame = null; w(); } };
    await new Promise(function (resolve) {
      wakeFrame = resolve;
      function frame(now) {
        if (!S.rendering) return resolve();
        const dt = Math.min(120, now - last);
        last = now;
        acc += dt;
        drawAt(ctx, tl, acc);
        const p = Math.min(1, acc / totalMs);
        bar.style.width = (p * 100).toFixed(1) + '%';
        pctEl.textContent = Math.round(p * 100) + '%';
        metaEl.textContent = '렌더링 ' + U.fmtTime(acc) + ' / ' + U.fmtTime(totalMs);
        dockSync();
        if (acc >= totalMs) return resolve();
        S.raf = requestAnimationFrame(frame);
      }
      S.raf = requestAnimationFrame(frame);
    });
    S.frameWake = null;
    wakeFrame = null;

    if (SB.audio) { SB.audio.stop(); try { if (S.narrSrc) S.narrSrc.stop(); } catch (e) {} }
    releaseWakeLock();

    if (!S.rendering) {
      metaEl.textContent = '렌더링을 중지했습니다.';
      bar.style.width = '0%';
      pctEl.textContent = '0%';
      try { rec.stop(); } catch (e) {}
      S.rendering = false;
      resetRenderBtn();
      if (SB.audio) SB.audio.endRecording();
      return;
    }

    // 마지막 프레임 여유
    await U.sleep(220);
    try { rec.stop(); } catch (e) {}
    const blob = await done;
    S.rendering = false;
    resetRenderBtn();
    if (SB.audio) SB.audio.endRecording();

    if (!blob || !blob.size) {
      metaEl.textContent = '녹화 결과가 비었습니다. 다시 시도해 주세요.';
      SB.toast('영상 녹화에 실패했습니다. 페이지를 새로고침 후 다시 시도해 주세요.', 'err', 6000);
      return;
    }

    if (S.blobUrl) { try { URL.revokeObjectURL(S.blobUrl); } catch (e) {} }
    S.blob = blob;
    S.blobUrl = URL.createObjectURL(blob);

    const video = document.getElementById('s-video');
    video.src = S.blobUrl;
    document.getElementById('s-frame').classList.add('show-video');
    drawAt(ctx, tl, totalMs - 30);

    bar.style.width = '100%';
    pctEl.textContent = '100%';
    const mb = (blob.size / 1048576).toFixed(1);
    const secs = Math.round(tl.total);
    metaEl.textContent = '완료 · ' + secs + '초 · ' + mb + 'MB (' + (hasAudio && narrOn ? '성우 나레이션 ' + S.voiceRate.toFixed(2) + 'x' : '무음') + ')';
    dlBtn.disabled = false;
    document.getElementById('s-preview-play').disabled = false;
    dockSync();
    SB.toast('영상이 완성됐습니다. 아래에서 재생하거나 저장하세요.', 'ok', 4000);

    /* 완성본·썸네일을 내 프로젝트 보관함에 넘긴다 (app.v2.js) */
    let thumb = '';
    try {
      const tc = document.createElement('canvas');
      tc.width = W; tc.height = H;
      const tctx = tc.getContext('2d');
      const keepSnap = S.snap, keepReady = S.snapReady, keepIdx = S.lastIdx;
      S.snap = null; S.snapCtx = null; S.snapReady = false; S.lastIdx = -1;
      drawAt(tctx, tl, Math.min(tl.total * 1000 - 10, tl.total * 340));
      S.snap = keepSnap; S.snapCtx = keepSnap ? keepSnap.getContext('2d') : null;
      S.snapReady = keepReady; S.lastIdx = keepIdx;
      thumb = tc.toDataURL('image/jpeg', 0.78);
    } catch (e) { thumb = ''; }
    document.dispatchEvent(new CustomEvent('sb:render-done', {
      detail: {
        blob: blob,
        title: state.name || '쇼츠',
        duration: tl.total,
        ratio: S.ratio,
        thumb: thumb,
        state: { name: state.name, points: (document.getElementById('s-points') || {}).value || '', cta: (document.getElementById('s-cta') || {}).value || '', brand: state.brand, script: S.script, font: S.font, voice: S.voice, voiceRate: S.voiceRate, ratio: S.ratio, captionStyle: S.captionStyle, duration: S.duration }
      }
    }));
    try { await video.play(); } catch (e) {}
  }

  function resetRenderBtn() {
    const btn = document.getElementById('s-render');
    if (!btn) return;
    btn.textContent = '🎬 영상 렌더링 시작';
    btn.classList.add('btn-gold'); btn.classList.remove('btn-ghost');
    dockSync();
  }

  /* ================= 하단 생성·다운로드 도크 (v1.5.1) ================= */
  const DOCK = {};
  const DOCK_IDLE_META = '대본을 만든 뒤 [🎬 쇼츠 영상 생성하기]를 누르면 진행률이 여기 표시됩니다';

  function dockCache() {
    DOCK.root = document.getElementById('s-dock');
    if (!DOCK.root) return false;
    DOCK.tag = document.getElementById('s-dock-tag');
    DOCK.meta = document.getElementById('s-dock-meta');
    DOCK.pct = document.getElementById('s-dock-pct');
    DOCK.bar = document.getElementById('s-dock-bar');
    DOCK.fill = document.getElementById('s-dock-progress');
    DOCK.render = document.getElementById('s-dock-render');
    DOCK.renderIco = document.getElementById('s-dock-render-ico');
    DOCK.renderLabel = document.getElementById('s-dock-render-label');
    DOCK.renderPct = document.getElementById('s-dock-render-pct');
    DOCK.dl = document.getElementById('s-dock-download');
    return true;
  }

  /* 상단(#s-render·#s-download·#s-progress·#s-pct·#s-meta)과 상태를 그대로 맞춘다 */
  function dockSync() {
    if (!DOCK.root) return;
    const metaSrc = document.getElementById('s-meta');
    const pctSrc = document.getElementById('s-pct');
    const barSrc = document.getElementById('s-progress');
    const rendering = !!S.rendering;
    const hasBlob = !!S.blob && !rendering;
    const metaText = (metaSrc && metaSrc.textContent) || '';
    const pctText = (pctSrc && pctSrc.textContent) || '0%';
    const width = (barSrc && barSrc.style.width) || '0%';

    let tag = '준비';
    if (rendering) tag = '렌더링 중';
    else if (/중지/.test(metaText)) tag = '중지됨';
    else if (S.blob) tag = '완성';

    if (DOCK.tag.textContent !== tag) DOCK.tag.textContent = tag;
    DOCK.root.classList.toggle('is-rendering', rendering);
    DOCK.root.classList.toggle('is-done', !rendering && !/중지/.test(metaText) && !!S.blob);
    DOCK.root.classList.toggle('is-stopped', /중지/.test(metaText));

    const dockMeta = (!metaText || metaText === '대기 중')
      ? (S.blob ? '완성된 영상은 아래 [⬇ 완성 영상 다운로드]로 저장하세요' : DOCK_IDLE_META)
      : metaText;
    if (DOCK.meta.textContent !== dockMeta) DOCK.meta.textContent = dockMeta;
    if (DOCK.pct.textContent !== pctText) DOCK.pct.textContent = pctText;
    const showPct = rendering || !!S.blob;
    if (DOCK.pct.hidden !== !showPct) DOCK.pct.hidden = !showPct;
    if (DOCK.fill.style.width !== width) DOCK.fill.style.width = width;
    DOCK.bar.setAttribute('aria-valuenow', String(Math.round(parseFloat(pctText) || 0)));

    if (rendering) {
      if (DOCK.renderIco.textContent !== '■') DOCK.renderIco.textContent = '■';
      if (DOCK.renderLabel.textContent !== '렌더링 중지') DOCK.renderLabel.textContent = '렌더링 중지';
      if (DOCK.renderPct.hidden) DOCK.renderPct.hidden = false;
      if (DOCK.renderPct.textContent !== pctText) DOCK.renderPct.textContent = pctText;
    } else {
      if (DOCK.renderIco.textContent !== '🎬') DOCK.renderIco.textContent = '🎬';
      const label = S.blob ? '쇼츠 영상 다시 생성' : '쇼츠 영상 생성하기';
      if (DOCK.renderLabel.textContent !== label) DOCK.renderLabel.textContent = label;
      if (!DOCK.renderPct.hidden) DOCK.renderPct.hidden = true;
      if (DOCK.renderPct.textContent) DOCK.renderPct.textContent = '';
    }
    DOCK.render.classList.toggle('is-stop', rendering);

    DOCK.dl.disabled = !hasBlob;
    DOCK.dl.classList.toggle('is-ready', hasBlob);
  }

  function downloadVideo() {
    if (!S.blob) { SB.toast('먼저 [🎬 쇼츠 영상 생성하기]를 눌러 영상을 만들어 주세요.', 'err'); return; }
    const ext = (S.blob.type || '').indexOf('mp4') >= 0 ? 'mp4' : 'webm';
    U.download(S.blob, U.safeName(state.name, 'shorts') + '_쇼츠_' + S.duration + 's.' + ext);
    SB.toast('영상 파일을 저장했습니다.', 'ok');
  }

  function dockBind() {
    if (!dockCache()) return;
    DOCK.render.addEventListener('click', async function () {
      if (!S.rendering) await prepareNarration();
      startRender();
    });
    DOCK.dl.addEventListener('click', downloadVideo);
    /* 도크 높이를 CSS 변수로 넘겨 알림(toast)이 버튼을 가리지 않게 한다 */
    if (window.ResizeObserver) {
      const syncH = function () {
        const h = DOCK.root.offsetHeight || 0;
        document.documentElement.style.setProperty('--dock-h', h + 'px');
      };
      new ResizeObserver(syncH).observe(DOCK.root);
      window.addEventListener('resize', syncH);
      syncH();
    }
    dockSync();
  }

  function stopRender() {
    if (!S.rendering) return;
    S.rendering = false;
    cancelAnimationFrame(S.raf);
    if (S.frameWake) S.frameWake();
    if (SB.audio) { SB.audio.stop(); try { if (S.narrSrc) S.narrSrc.stop(); } catch (e) {} }
    releaseWakeLock();
    try { if (S.recorder) S.recorder.stop(); } catch (e) {}
  }

  /* ================= UI : 성우 · 폰트 ================= */
  function markVoice(id) {
    S.voice = id;
    U.$$('#s-voices .voice-card').forEach(function (c) { c.classList.toggle('on', c.dataset.voice === id); });
  }

  /* 미리듣기 — ① Gemini TTS(키 있을 때, 성우마다 다른 실제 목소리)
                  ② 오프라인 샘플 mp3(사전 생성, 10종 서로 다른 목소리)
                  ③ 기기 음성(최후 수단) */
  async function previewVoice(id, btn) {
    const v = SB.voice.find(id);
    if (!v) return;
    markVoice(id);
    stopPreview();
    btn.classList.add('playing');
    const done = function () { btn.classList.remove('playing'); };
    const text = (S.script ? narrateText() : '').slice(0, 120) || v.demo || '';
    const demoText = v.demo || text;
    const speed = S.voiceRate || 1;

    if (SB.api.getKey()) {
      const cacheKey = id + '|' + speed.toFixed(2) + '|' + demoText;
      btn.classList.add('busy');
      try {
        let buf = S.ttsCache.get(cacheKey);
        const cached = !!buf;
        if (!buf) {
          const out = await SB.ai.tts(demoText, v.gemini, v.style, { timeout: 45000 });
          buf = out.buffer;
          S.ttsCache.set(cacheKey, buf);
        }
        let play = buf;
        try { play = SB.audio.stretch(buf, speed); } catch (e) { play = buf; }
        S.previewSrc = SB.audio.playBuffer(play);
        SB.toast('미리듣기 · ' + v.name + ' · Gemini ' + v.gemini + (cached ? ' (캐시 · 무료)' : ''), 'ok', 2200);
        const dur = (play.duration || 2) * 1000;
        setTimeout(done, Math.min(9000, dur));
        return;
      } catch (e) {
        SB.toast('Gemini 미리듣기 실패(' + (e.status || '-') + ') — 오프라인 샘플로 대신 재생합니다', 'err', 4200);
      } finally {
        btn.classList.remove('busy');
      }
    }

    const ok = await SB.voice.playSample(id, speed, done);
    if (ok) {
      if (!SB.api.getKey()) {
        SB.toast('오프라인 샘플 · ' + v.name + ' — API 키를 연결하면 실제 Gemini 목소리(' + v.gemini + ')로 들립니다', 'ok', 3600);
      }
      return;
    }
    if (SB.voice.speak(demoText, id, done, speed)) {
      SB.toast('기기 음성으로 재생 · ' + v.name, 'ok', 2000);
    } else {
      btn.classList.remove('playing');
      SB.toast('이 브라우저는 음성 재생을 지원하지 않습니다.', 'err');
    }
  }

  function stopPreview() {
    try { if (S.previewSrc) S.previewSrc.stop(); } catch (e) {}
    S.previewSrc = null;
    if (SB.voice) SB.voice.stop();
  }

  function renderVoiceUI() {
    const box = document.getElementById('s-voices');
    if (!box || !SB.voice) return;
    box.innerHTML = SB.voice.list.map(function (v) {
      return '<div class="voice-card' + (v.id === S.voice ? ' on' : '') + '" data-voice="' + v.id + '" role="button" tabindex="0">' +
        '<span class="vc-row"><span class="vc-badge">' + v.badge + '</span>' +
        '<button class="vc-play" type="button" data-prev="' + v.id + '" aria-label="' + v.name + ' 미리듣기">▶</button></span>' +
        '<b class="vc-name">' + v.name + '</b>' +
        '<span class="vc-desc">' + v.tone + ' · ' + v.desc + '</span>' +
        '</div>';
    }).join('');
    U.$$('#s-voices .voice-card').forEach(function (card) {
      card.addEventListener('click', function () {
        markVoice(card.dataset.voice);
        const v = SB.voice.find(S.voice);
        SB.toast('성우: ' + v.name + ' 선택됨', 'ok', 1800);
      });
      card.addEventListener('keydown', function (e) { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); card.click(); } });
    });
    U.$$('#s-voices [data-prev]').forEach(function (b) {
      b.addEventListener('click', function (ev) {
        ev.stopPropagation();
        previewVoice(b.dataset.prev, b);
      });
    });
  }

  /* ---- 성우 말하기 속도 UI ---- */
  function setVoiceRate(v, announce) {
    const n = U.clamp(Math.round((parseFloat(v) || 1) * 20) / 20, 0.75, 1.5);
    S.voiceRate = n;
    try { localStorage.setItem('sb.voiceRate', String(n)); } catch (e) {}
    renderSpeedUI();
    if (announce) SB.toast('말하기 속도 ' + n.toFixed(2) + 'x', 'ok', 1400);
  }

  function renderSpeedUI() {
    const range = document.getElementById('s-speed-range');
    const val = document.getElementById('s-speed-val');
    if (range) range.value = String(S.voiceRate);
    if (val) val.textContent = S.voiceRate.toFixed(2) + 'x';
    U.$$('#s-speed-presets [data-rate]').forEach(function (b) {
      const r = parseFloat(b.dataset.rate);
      b.classList.toggle('on', Math.abs(r - S.voiceRate) < 0.001);
    });
  }

  function bindSpeedUI() {
    const range = document.getElementById('s-speed-range');
    if (range) {
      range.addEventListener('input', function () { setVoiceRate(range.value, false); });
      range.addEventListener('change', function () { setVoiceRate(range.value, true); });
    }
    U.$$('#s-speed-presets [data-rate]').forEach(function (b) {
      b.addEventListener('click', function () { setVoiceRate(b.dataset.rate, true); });
    });
    renderSpeedUI();
  }

  function renderFontUI() {
    const box = document.getElementById('s-fonts');
    const cats = document.getElementById('s-font-cats');
    if (!box || !SB.fonts) return;
    if (cats) {
      cats.innerHTML = SB.fonts.cats.map(function (c) {
        return '<button class="fchip' + (c.id === (S.fontCat || 'all') ? ' on' : '') + '" type="button" data-fontcat="' + c.id + '">' + c.label + '</button>';
      }).join('');
      U.$$('[data-fontcat]').forEach(function (b) {
        b.addEventListener('click', function () {
          S.fontCat = b.dataset.fontcat;
          renderFontUI();
        });
      });
    }
    const cat = S.fontCat || 'all';
    box.innerHTML = SB.fonts.list.filter(function (f) { return cat === 'all' || f.cat === cat; }).map(function (f) {
      return '<div class="font-item' + (f.id === S.font ? ' on' : '') + '" data-font="' + f.id + '" role="button" tabindex="0">' +
        '<span class="fi-sample" data-fsample="' + f.id + '" style="font-family:' + f.family.replace(/"/g, "'") + ';font-weight:' + f.w + '">가나다 12,900원</span>' +
        '<span class="fi-name">' + f.name + ' · ' + f.sub + '</span>' +
        '</div>';
    }).join('');
    U.$$('#s-fonts .font-item').forEach(function (el) {
      el.addEventListener('click', async function () {
        S.font = el.dataset.font;
        SB.fonts.set(S.font);
        U.$$('#s-fonts .font-item').forEach(function (c) { c.classList.toggle('on', c === el); });
        await SB.fonts.load(S.font);
        if (S.script) drawPoster();
        SB.toast('자막 폰트: ' + SB.fonts.find(S.font).name, 'ok', 1500);
      });
    });
    ensureFontsLoaded();
  }

  /* 20종을 실제로 내려받아 그리드가 진짜 글꼴로 보이게 한다 */
  function ensureFontsLoaded() {
    if (S.fontsLoading) return;
    S.fontsLoading = true;
    const lab = document.getElementById('s-font-status');
    SB.fonts.loadAll(function (f, ok, n, total) {
      const el = document.querySelector('[data-fsample="' + f.id + '"]');
      if (el && !ok) el.classList.add('fv-miss');
      if (lab && n < total) lab.textContent = '글꼴 불러오는 중 ' + n + '/' + total;
    }).then(function (res) {
      if (lab) {
        const okN = res.filter(function (r) { return r.loaded; }).length;
        lab.textContent = '글꼴 ' + okN + '/' + res.length + ' 로드됨';
      }
    });
  }

  function narrateEnough() {
    const box = document.getElementById('s-narrate-wrap');
    if (!box) return;
    const hasKey = !!SB.api.getKey();
    box.classList.toggle('disabled', !hasKey);
    const hint = document.getElementById('s-narrate-hint');
    if (hint) {
      hint.textContent = hasKey
        ? '체크하면 선택한 성우의 목소리가 Gemini TTS로 생성되어 영상에 함께 녹음됩니다.'
        : 'API 키를 연결하면 선택한 성우 목소리가 영상에 실제로 들어갑니다. (키 없이도 미리듣기는 가능)';
    }
  }

  async function prepareNarration() {
    const r = document.getElementById('s-narrate');
    S.narrate = !!(r && r.checked);
    S.voiceBuf = null;
    if (!S.narrate) return true;
    const key = SB.api.getKey();
    if (!key) { SB.toast('AI 성우 나레이션은 API 키가 필요합니다. 미리듣기만 지금도 가능합니다.', 'err', 4500); S.narrate = false; return false; }
    const v = SB.voice.find(S.voice);
    const note = document.getElementById('s-render-note');
    if (note) note.textContent = '성우 목소리를 생성하고 있습니다… (10~20초)';
    try {
      const out = await SB.ai.tts(narrateText(), v.gemini, v.style);
      S.voiceBuf = out.buffer;
      const playSec = out.duration / S.voiceRate;
      if (note) note.textContent = '성우 ' + v.name + ' · ' + playSec.toFixed(1) + '초 · ' + S.voiceRate.toFixed(2) + 'x 속도로 영상에 들어갑니다';
      return true;
    } catch (e) {
      SB.toast('성우 나레이션 생성 실패(' + (e.status || '-') + '): ' + (e.message || e) + ' — 나레이션 없이 렌더링합니다.', 'err', 6000);
      S.narrate = false;
      return false;
    }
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
    loadSamplePhotos().then(function () {
      SB.toast('샘플 상품과 사진을 채웠습니다.', 'ok');
      if (autogen) generate();
    });
  }

  /* ================= 바인딩 ================= */
  function bind() {
    const input = document.getElementById('s-photos');
    const drop = document.getElementById('s-drop');
    if (drop && input) {
      drop.addEventListener('click', function () { input.click(); });
      drop.addEventListener('dragover', function (e) { e.preventDefault(); drop.classList.add('drag'); });
      drop.addEventListener('dragleave', function () { drop.classList.remove('drag'); });
      drop.addEventListener('drop', function (e) {
        e.preventDefault(); drop.classList.remove('drag');
        if (e.dataTransfer && e.dataTransfer.files) addFiles(e.dataTransfer.files);
      });
    }
    if (input) input.addEventListener('change', function () {
      if (input.files && input.files.length) addFiles(input.files);
      input.value = '';
    });

    document.getElementById('s-sample').addEventListener('click', function () { fillSample(false); });
    document.getElementById('s-gen').addEventListener('click', generate);
    document.getElementById('s-render').addEventListener('click', async function () {
      if (!S.rendering) await prepareNarration();
      startRender();
    });

    const voiceStop = document.getElementById('s-voice-stop');
    if (voiceStop) voiceStop.addEventListener('click', function () {
      stopPreview();
      SB.toast('음성을 멈췄습니다.', 'ok', 1400);
    });

    document.getElementById('s-download').addEventListener('click', downloadVideo);

    document.getElementById('s-preview-play').addEventListener('click', function () {
      const v = document.getElementById('s-video');
      if (!S.blob) return;
      document.getElementById('s-frame').classList.add('show-video');
      v.currentTime = 0;
      v.play().catch(function () {});
    });

    document.getElementById('s-copy-hook').addEventListener('click', function () {
      const t = (S.script && S.script.hook) || '';
      if (!t) { SB.toast('아직 대본이 없습니다.', 'err'); return; }
      U.copy(t, '훅 문구를 복사했습니다.');
    });

    document.getElementById('s-copy-tags').addEventListener('click', function () {
      if (!S.script) return;
      U.copy(S.script.hashtags.join(' '), '해시태그를 복사했습니다.');
    });

    document.getElementById('s-copy-script').addEventListener('click', function () {
      if (!S.script) return;
      collectScript();
      const t = '[훅] ' + S.script.hook + '\n\n' +
        S.script.cuts.map(function (c, i) { return (i + 1) + '컷 · ' + c.caption + (c.sub ? ' / ' + c.sub : ''); }).join('\n') +
        '\n\n[가격] ' + (S.script.priceLine || '') + '\n[CTA] ' + (S.script.cta || '') +
        '\n\n' + S.script.hashtags.join(' ');
      U.copy(t, '전체 대본을 복사했습니다.');
    });

    const narrateBox = document.getElementById('s-narrate');
    if (narrateBox) narrateBox.addEventListener('change', function () { S.narrate = narrateBox.checked; });

    U.$$('.script-tabs button').forEach(function (b) {
      b.addEventListener('click', function () {
        U.$$('.script-tabs button').forEach(function (x) { x.classList.remove('active'); });
        b.classList.add('active');
        U.$$('#s-script-card .script-pane').forEach(function (p) { p.classList.toggle('active', p.dataset.pane === b.dataset.spane); });
      });
    });

    const card = document.getElementById('s-script-card');
    card.addEventListener('input', function () { if (S.script && !S.rendering) drawPoster(); });

    document.getElementById('s-duration').addEventListener('change', function (e) {
      S.duration = parseInt(e.target.value, 10) || 15;
      if (S.script) drawPoster();
    });

    renderVoiceUI();
    bindSpeedUI();
    renderFontUI();
    narrateEnough();
    dockBind();

    if (SB.access.isDemo()) {
      const params = (function () { try { return new URLSearchParams(location.search); } catch (e) { return null; } })();
      if (params && params.get('demo') === '1') setTimeout(function () { fillSample(true); }, 400);
    }
  }

  /* ================= v2.0 : 화면 비율 · 그래픽 스타일 · 프로젝트 ================= */
  function setRatio(r, quiet) {
    if (!RATIOS[r]) r = '9:16';
    S.ratio = r;
    W = RATIOS[r][0]; H = RATIOS[r][1];
    const c = document.getElementById('s-canvas');
    if (c) { c.width = W; c.height = H; }
    const fr = document.getElementById('s-frame');
    if (fr) fr.setAttribute('data-ratio', r);
    const lab = document.getElementById('s-size-label');
    if (lab) lab.textContent = W + ' × ' + H;
    S.snap = null; S.snapCtx = null; S.snapReady = false; S.lastIdx = -1;
    try { localStorage.setItem('sb.ratio', r); } catch (e) {}
    if (S.script) drawPoster();
    if (!quiet) SB.toast('화면 비율 ' + r + ' (' + W + '×' + H + ')', 'ok', 1600);
  }

  function setCaptionStyle(st, quiet) {
    if (['pro', 'neon', 'box'].indexOf(st) < 0) st = 'pro';
    S.captionStyle = st;
    try { localStorage.setItem('sb.captionStyle', st); } catch (e) {}
    if (S.script) drawPoster();
    if (!quiet) {
      const name = st === 'pro' ? '프로 외곽선' : st === 'neon' ? '형광 하이라이트' : '다크 박스';
      SB.toast('자막 스타일 · ' + name, 'ok', 1500);
    }
  }

  /* 프로젝트 보관함에 넣을 미디어 사본 (사진 dataURL · 영상 Blob) */
  async function snapshot() {
    const out = [];
    const list = S.media.slice(0, 8);
    for (let i = 0; i < list.length; i++) {
      const m = list[i];
      if (m.kind === 'image' && m.dataUrl) out.push({ kind: 'image', name: m.name || ('photo' + (i + 1)), dataUrl: m.dataUrl });
      else if (m.kind === 'video' && m.url) {
        try { const b = await (await fetch(m.url)).blob(); out.push({ kind: 'video', name: m.name || ('clip' + (i + 1)), blob: b }); } catch (e) {}
      }
    }
    return out;
  }

  /* 내 프로젝트에서 다시 열기 */
  async function loadProject(p) {
    if (!p) return;
    S.media = [];
    (p.media || []).forEach(function (m) {
      if (m.kind === 'image' && m.dataUrl) {
        const img = new Image();
        img.src = m.dataUrl;
        S.media.push({ kind: 'image', name: m.name, dataUrl: m.dataUrl, img: img, width: img.naturalWidth || 720, height: img.naturalHeight || 1280 });
      } else if (m.kind === 'video' && m.blob) {
        const url = URL.createObjectURL(m.blob);
        const v = document.createElement('video');
        v.src = url; v.muted = true; v.loop = true; v.playsInline = true;
        v.setAttribute('playsinline', ''); v.preload = 'auto';
        S.media.push({ kind: 'video', name: m.name, video: v, url: url, poster: '', posterImg: null, width: 720, height: 1280, duration: 0 });
      }
    });
    await Promise.all(S.media.filter(function (m) { return m.kind === 'image'; }).map(function (m) {
      return new Promise(function (r) { if (m.img.complete) return r(); m.img.onload = r; m.img.onerror = r; });
    }));
    const st = p.state || {};
    const set = function (id, v) { const el = document.getElementById(id); if (el && v != null) el.value = v; };
    set('s-name', st.name || p.title); set('s-points', st.points); set('s-cta', st.cta); set('s-brand', st.brand);
    state.name = st.name || p.title || '';
    state.brand = st.brand || state.brand;
    if (st.duration) { set('s-duration', String(st.duration)); S.duration = st.duration; }
    if (st.font && SB.fonts) { S.font = st.font; SB.fonts.set(S.font); renderFontUI(); }
    if (st.voice) { S.voice = st.voice; U.$$('#s-voices .voice-card').forEach(function (c) { c.classList.toggle('on', c.dataset.voice === st.voice); }); }
    if (st.voiceRate) setVoiceRate(st.voiceRate, false);
    if (st.script) {
      S.script = st.script;
      S.variants = [st.script];
      S.varIdx = 0;
      renderScriptUI();
    }
    if (p.ratio) setRatio(p.ratio, true);
    if (st.captionStyle) setCaptionStyle(st.captionStyle, true);
    renderThumbs();
    document.dispatchEvent(new CustomEvent('sb:media', { detail: { count: S.media.length, scroll: false } }));
    drawPoster();
    SB.toast('프로젝트를 열었습니다. 이어서 고치고 다시 생성할 수 있어요.', 'ok', 3200);
  }

  SB.shorts = {
    fillSample: fillSample,
    generate: generate,
    startRender: startRender,
    drawPoster: drawPoster,
    refreshKeyState: narrateEnough,
    setRatio: setRatio,
    setCaptionStyle: setCaptionStyle,
    snapshot: snapshot,
    loadProject: loadProject,
    debug: { drawCaption: drawCaption, drawPhoto: drawPhoto, buildTimeline: buildTimeline, state: S },
    get state() { return S; }
  };

  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', bind);
  else bind();
})();
