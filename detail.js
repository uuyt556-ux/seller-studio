/* =========================================================================
   셀러부스트 AI — detail.js
   모듈 B : 상세페이지 & SEO 생성 (860px DOM 미리보기 · PNG · HTML 내보내기)
   ========================================================================= */
(function () {
  'use strict';
  const SB = window.SB = window.SB || {};
  const U = SB.util;
  const FONT = '"Pretendard","Noto Sans KR","Apple SD Gothic Neo","Malgun Gothic","Segoe UI",sans-serif';
  const DW = 860;

  const D = { photos: [], data: null, input: null, canvas: null };

  /* ================= 텍스트 헬퍼 ================= */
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

  function roundRect(ctx, x, y, w, h, r) {
    const rr = Math.max(0, Math.min(r || 0, w / 2, h / 2));
    ctx.beginPath();
    ctx.moveTo(x + rr, y);
    ctx.arcTo(x + w, y, x + w, y + h, rr);
    ctx.arcTo(x + w, y + h, x, y + h, rr);
    ctx.arcTo(x, y + h, x, y, rr);
    ctx.arcTo(x, y, x + w, y, rr);
    ctx.closePath();
  }

  function isDemo() {
    return SB.access.isDemo() && !(SB.license.get() && !SB.license.get().expired);
  }

  /* ================= DOM 미리보기 / HTML ================= */
  function pageHTML() {
    const d = D.data, p = D.input;
    if (!d) return '';
    const photos = D.photos.map(x => x.dataUrl);
    const hero = photos[0] || '';
    const thumbs = photos.slice(1, 4);
    const price = String(p.price || '').replace(/[^\d]/g, '');
    const origin = String(p.origin || '').replace(/[^\d]/g, '');
    const rate = price && origin && Number(origin) > Number(price) ? U.pct(Number(price), Number(origin)) : 0;
    const brand = p.brand || '솔찬이네농수산';

    return '' +
      '<div class="sp-brandbar"><span>' + U.esc(brand) + ' · ' + U.esc(p.channel || '스마트스토어') + '</span><span class="r">셀러부스트 AI 제작</span></div>' +
      '<div class="sp-cover">' +
        '<span class="sp-badge">' + U.esc(p.channel || '스마트스토어') + ' 공식 상세</span>' +
        '<h1 class="sp-title">' + U.esc(d.seoNames[0] || p.name) + '</h1>' +
        '<div class="sp-price-row">' +
          (rate ? '<span class="sp-rate">' + rate + '%</span>' : '') +
          '<span class="sp-price">' + (price ? U.won(price) : '가격 확인') + '<small>원</small></span>' +
          (origin && Number(origin) > Number(price) ? '<span class="sp-origin">' + U.won(origin) + '원</span>' : '') +
          '<span class="sp-ship">오늘 출고 · 산지직송</span>' +
        '</div>' +
        (hero ? '<div class="sp-hero-img"><img src="' + hero + '" alt="' + U.esc(p.name) + '"></div>' : '') +
        (thumbs.length ? '<div class="sp-thumbs">' + thumbs.map(t => '<img src="' + t + '" alt="">').join('') + '</div>' : '') +
      '</div>' +
      '<div class="sp-hook"><div class="line"></div><h2>' + U.esc(d.hook.headline) + '</h2><p>' + U.esc(d.hook.sub) + '</p></div>' +
      '<div class="sp-sec alt">' +
        '<div class="sp-eyebrow">WHY WE PICKED</div>' +
        '<h3>' + U.esc(d.empathy.title) + '</h3>' +
        '<p class="body">' + U.esc(d.empathy.body) + '</p>' +
        '<div class="sp-quote">“' + U.esc(d.strengths[0] ? d.strengths[0].title : '') + '” — ' + U.esc(brand) + '</div>' +
      '</div>' +
      '<div class="sp-sec">' +
        '<div class="sp-eyebrow">POINT 01 — 03</div>' +
        '<h3>이 상품을 고른 세 가지 이유</h3>' +
        '<div class="sp-strong">' +
          d.strengths.map((s, i) =>
            '<div class="sp-strong-item"><div class="no">0' + (i + 1) + '</div><div><h4>' + U.esc(s.title) + '</h4><p>' + U.esc(s.desc) + '</p></div></div>'
          ).join('') +
        '</div>' +
        (photos[1] ? '<div class="sp-photo"><img src="' + photos[1] + '" alt=""></div>' : '') +
      '</div>' +
      '<div class="sp-sec alt">' +
        '<div class="sp-eyebrow">SPEC</div>' +
        '<h3>상품 정보</h3>' +
        '<table class="sp-spec"><tbody>' +
          d.spec.map(s => '<tr><th>' + U.esc(s.label) + '</th><td>' + U.esc(s.value) + '</td></tr>').join('') +
        '</tbody></table>' +
        (photos[2] ? '<div class="sp-photo"><img src="' + photos[2] + '" alt=""></div>' : '') +
      '</div>' +
      '<div class="sp-sec">' +
        '<div class="sp-eyebrow">HOW TO KEEP</div>' +
        '<h3>' + U.esc(d.care.title) + '</h3>' +
        '<div class="sp-care"><h4>' + U.esc(brand) + ' 보관 가이드</h4><p>' + U.esc(d.care.body) + '</p></div>' +
      '</div>' +
      '<div class="sp-cta">' +
        '<h3>' + U.esc(d.cta.title) + '</h3>' +
        '<p>' + U.esc(d.cta.sub) + '</p>' +
        '<div class="price">' + (price ? '<span>판매가</span>' + U.won(price) + '원' : U.esc(p.name)) + '</div>' +
        '<span class="sp-btn">' + U.esc(d.cta.button) + ' →</span>' +
      '</div>' +
      '<div class="sp-foot">' +
        '<b>' + U.esc(brand) + '</b> · ' + U.esc(p.name) + '<br>' +
        '상품 정보 고시: 원산지·중량·보관법은 상품 정보 표를 확인해 주세요. 교환·환불은 수령 후 7일 이내 가능합니다.<br>' +
        '이 상세페이지는 <b>셀러부스트 AI</b>(원철프로그램연구소)로 제작되었습니다.' +
      '</div>';
  }

  function renderPreview() {
    const page = document.getElementById('d-page');
    const empty = document.getElementById('d-empty');
    page.innerHTML = pageHTML();
    page.hidden = false;
    empty.style.display = 'none';
    fitPreview();
    document.getElementById('d-png').disabled = false;
    document.getElementById('d-jpg').disabled = false;
    document.getElementById('d-copy-html').disabled = false;
    document.getElementById('d-dl-html').disabled = false;
  }

  function fitPreview() {
    const vp = document.getElementById('d-viewport');
    const scaler = document.getElementById('d-scaler');
    const page = document.getElementById('d-page');
    if (!vp || !page || page.hidden) return;
    const avail = vp.clientWidth - 24;
    const s = Math.min(1, avail / DW);
    scaler.style.transform = 'scale(' + s + ')';
    scaler.style.width = DW + 'px';
    scaler.style.height = (page.offsetHeight * s) + 'px';
  }

  /* ================= SEO UI ================= */
  function renderSEO() {
    const d = D.data;
    document.getElementById('d-seo-card').hidden = false;
    document.getElementById('d-names').innerHTML = d.seoNames.map((n, i) =>
      '<div class="seo-name' + (i === 0 ? ' best' : '') + '" data-name="' + U.esc(n) + '" role="button" tabindex="0" title="클릭해서 복사">' +
      '<span class="n">' + (i + 1) + '</span><span class="txt">' + U.esc(n) + '</span>' +
      '<span style="font-size:11px;color:#64748b;font-weight:800">복사</span></div>'
    ).join('');
    U.$$('#d-names .seo-name').forEach(el => {
      const copy = () => U.copy(el.dataset.name, '상품명을 복사했습니다.');
      el.addEventListener('click', copy);
      el.addEventListener('keydown', e => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); copy(); } });
    });
    document.getElementById('d-tags').innerHTML = d.tags.map(t => '<span class="tag tag-gold">#' + U.esc(t) + '</span>').join('');
    document.getElementById('d-tips').innerHTML = d.channelTips.map(t =>
      '<div style="font-size:12.5px;color:#475569;font-weight:600;line-height:1.6;background:#f8fafc;border:1px solid #e2e8f0;border-radius:9px;padding:9px 11px">💡 ' + U.esc(t) + '</div>'
    ).join('');
  }

  /* ================= 입력 ================= */
  function readForm() {
    const val = id => (document.getElementById(id).value || '').trim();
    return {
      name: val('d-name'),
      price: val('d-price').replace(/[^\d]/g, ''),
      origin: val('d-origin').replace(/[^\d]/g, ''),
      target: val('d-target'),
      features: document.getElementById('d-features').value.trim(),
      category: val('d-category'),
      channel: document.getElementById('d-channel').value,
      brand: val('d-brand') || '솔찬이네농수산',
      prompt: (SB.promptbook && SB.promptbook.getPrompt) ? SB.promptbook.getPrompt('detail') : ''
    };
  }

  async function generate() {
    const input = readForm();
    if (!input.name) { SB.toast('상품명을 입력해 주세요.', 'err'); document.getElementById('d-name').focus(); return; }
    if (!input.price) { SB.toast('판매가를 입력해 주세요.', 'err'); document.getElementById('d-price').focus(); return; }
    if (!SB.requireAccess()) return;

    const btn = document.getElementById('d-gen');
    const note = document.getElementById('d-gen-note');
    const old = btn.textContent;
    btn.disabled = true;
    btn.innerHTML = '<span class="spin"></span> 생성 중';
    note.textContent = 'AI가 상세 카피와 SEO 요소를 만들고 있습니다…';

    try {
      if (!SB.access.consume()) { SB.openLicense(); return; }
      const data = await SB.ai.generateDetail(input);
      D.data = data;
      D.input = input;
      renderSEO();
      renderPreview();
      note.textContent = data.source === 'gemini'
        ? 'Gemini(' + (data.model || 'AI') + ')로 생성했습니다. 아래 PNG·HTML로 바로 내보내세요.'
        : 'API 키가 없어 내장 샘플 생성기로 만들었습니다. 키를 등록하면 카피가 더 정교해집니다.';
      SB.toast('상세페이지가 완성됐습니다.', 'ok');
      document.getElementById('d-seo-card').scrollIntoView({ behavior: 'smooth', block: 'start' });
    } catch (e) {
      note.textContent = '생성 실패: ' + (e.message || e);
      SB.toast('생성 실패: ' + (e.message || e), 'err', 5000);
    } finally {
      btn.disabled = false;
      btn.textContent = old;
    }
  }

  /* ================= 캔버스 페인터 ================= */
  function makePainter(dry, ctx) {
    const c = ctx || document.createElement('canvas').getContext('2d');
    const P = { ctx: c, y: 0, dry: dry, W: DW, pad: 44 };

    P.font = function (size, weight) { c.font = (weight || 500) + ' ' + size + 'px ' + FONT; };

    P.text = function (text, opt) {
      const o = opt || {};
      const size = o.size || 17;
      const weight = o.weight || 500;
      const lh = o.lh || 1.7;
      const maxW = o.maxW || (DW - P.pad * 2);
      P.font(size, weight);
      const lines = wrapLines(c, String(text == null ? '' : text), maxW);
      const shown = o.maxLines ? lines.slice(0, o.maxLines) : lines;
      if (!dry) {
        c.fillStyle = o.color || '#334155';
        c.textAlign = o.align || 'left';
        c.textBaseline = 'top';
        const x = o.align === 'center' ? DW / 2 : (o.x != null ? o.x : P.pad);
        shown.forEach((l, i) => c.fillText(l, x, P.y + i * size * lh, maxW));
      }
      P.y += shown.length * size * lh + (o.gap || 0);
      return shown.length * size * lh;
    };

    // 배경/카드: 이미 그린 내용 뒤로 깔린다
    P.bg = function (x, y, w, h, r, fill) {
      if (dry) return;
      c.save();
      c.globalCompositeOperation = 'destination-over';
      c.fillStyle = fill;
      if (r) { roundRect(c, x, y, w, h, r); c.fill(); }
      else c.fillRect(x, y, w, h);
      c.restore();
    };

    // 전경 도형 (버튼·바 등)
    P.rect = function (x, y, w, h, r, fill) {
      if (dry) return;
      c.save();
      c.fillStyle = fill;
      if (r) { roundRect(c, x, y, w, h, r); c.fill(); }
      else c.fillRect(x, y, w, h);
      c.restore();
    };

    P.stroke = function (x, y, w, h, r, color, lw) {
      if (dry) return;
      c.save();
      c.strokeStyle = color; c.lineWidth = lw || 1;
      roundRect(c, x + 0.5, y + 0.5, w - 1, h - 1, r || 0);
      c.stroke();
      c.restore();
    };

    P.img = function (img, x, y, w, h, r) {
      if (dry || !img || !img.width) return;
      c.save();
      if (r) { roundRect(c, x, y, w, h, r); c.clip(); }
      const ir = img.width / img.height, br = w / h;
      let sw = img.width, sh = img.height, sx = 0, sy = 0;
      if (ir > br) { sw = img.height * br; sx = (img.width - sw) / 2; }
      else { sh = img.width / br; sy = (img.height - sh) / 2; }
      c.drawImage(img, sx, sy, sw, sh, x, y, w, h);
      c.restore();
    };

    return P;
  }

  function buildLayout(P) {
    const d = D.data, inp = D.input;
    const photos = D.photos.map(x => x.img);
    const hero = photos[0];
    const price = Number(inp.price || 0), origin = Number(inp.origin || 0);
    const rate = price && origin && origin > price ? U.pct(price, origin) : 0;
    const brand = inp.brand || '솔찬이네농수산';
    const pad = P.pad, innerW = DW - pad * 2;
    const c = P.ctx;

    /* ---- 브랜드 바 ---- */
    P.rect(0, 0, DW, 52, 0, '#0f172a');
    P.y = 18;
    P.text(brand + ' · ' + (inp.channel || '스마트스토어'), { size: 12.5, weight: 800, color: '#ffffff', lh: 1.2 });
    if (!P.dry) {
      c.font = '700 12.5px ' + FONT; c.fillStyle = '#c7d2fe';
      c.textAlign = 'right'; c.textBaseline = 'top';
      c.fillText('셀러부스트 AI 제작', DW - pad, 18);
    }

    /* ---- 커버 ---- */
    P.y = 52 + 34;
    if (!P.dry) {
      c.font = '900 12px ' + FONT;
      const bt = (inp.channel || '스마트스토어') + ' 공식 상세';
      const bw = c.measureText(bt).width + 26;
      P.rect(pad, P.y, bw, 30, 15, '#eef2ff');
      c.fillStyle = '#4338ca'; c.textAlign = 'left'; c.textBaseline = 'middle';
      c.fillText(bt, pad + 13, P.y + 16);
    }
    P.y += 30 + 14;

    P.text(d.seoNames[0] || inp.name, { size: 38, weight: 900, color: '#14203a', lh: 1.26, maxW: innerW });
    P.y += 14;

    // 가격 줄
    if (!P.dry) {
      let x = pad;
      c.textBaseline = 'alphabetic'; c.textAlign = 'left';
      if (rate) {
        c.font = '900 26px ' + FONT; c.fillStyle = '#b91c1c';
        const rt = rate + '%';
        c.fillText(rt, x, P.y + 34); x += c.measureText(rt).width + 12;
      }
      c.font = '900 38px ' + FONT; c.fillStyle = '#0f172a';
      const pt = U.won(price) + '원';
      c.fillText(pt, x, P.y + 34); x += c.measureText(pt).width + 12;
      if (origin > price) {
        c.font = '700 17px ' + FONT; c.fillStyle = '#94a3b8';
        const ot = U.won(origin) + '원';
        c.fillText(ot, x, P.y + 32);
        c.fillRect(x, P.y + 25, c.measureText(ot).width, 1.6);
      }
    }
    P.y += 50 + 18;

    // 대표 이미지 + 썸네일
    if (hero) {
      const ih = Math.round(innerW * 0.68);
      P.img(hero, pad, P.y, innerW, ih, 16);
      P.y += ih + 8;
      const th = photos.slice(1, 4);
      if (th.length) {
        const gap = 8;
        const tw = Math.round((innerW - gap * (th.length - 1)) / 3);
        th.forEach((im, i) => P.img(im, pad + i * (tw + gap), P.y, tw, tw, 12));
        P.y += tw + 8;
      }
    }
    P.y += 30;

    /* ---- 훅 ---- */
    const hookTop = P.y;
    P.y += 52;
    if (!P.dry) { c.fillStyle = '#d4af5a'; c.fillRect(DW / 2 - 22, P.y - 30, 44, 3); }
    P.y += 0;
    P.text(d.hook.headline, { size: 34, weight: 900, color: '#ffffff', lh: 1.42, maxW: DW - 112, align: 'center' });
    P.y += 14;
    P.text(d.hook.sub, { size: 18, weight: 600, color: '#dbe0ff', lh: 1.65, maxW: DW - 160, align: 'center' });
    P.y += 52;
    if (!P.dry) {
      const g = c.createLinearGradient(0, hookTop, DW, P.y);
      g.addColorStop(0, '#1e1b4b'); g.addColorStop(0.55, '#312e81'); g.addColorStop(1, '#4338ca');
      P.bg(0, hookTop, DW, P.y - hookTop, 0, g);
    }

    /* ---- 공감 ---- */
    const empTop = P.y;
    P.y += 46;
    P.text('WHY WE PICKED', { size: 12.5, weight: 900, color: '#b8860b', lh: 1.4 });
    P.y += 8;
    P.text(d.empathy.title, { size: 27, weight: 900, color: '#14203a', lh: 1.35 });
    P.y += 16;
    P.text(d.empathy.body, { size: 17.5, weight: 500, color: '#334155', lh: 1.82 });
    P.y += 20;
    const qTop = P.y;
    P.y += 18;
    P.text('“' + (d.strengths[0] ? d.strengths[0].title : '') + '” — ' + brand,
      { size: 16, weight: 700, color: '#312e81', lh: 1.7, x: pad + 24, maxW: innerW - 48 });
    P.y += 18;
    P.bg(pad, qTop, innerW, P.y - qTop, 12, '#ffffff');
    P.rect(pad, qTop, 4, P.y - qTop, 0, '#4338ca');
    P.y += 46;
    P.bg(0, empTop, DW, P.y - empTop, 0, '#f8fafc');

    /* ---- 강점 3 ---- */
    P.text('POINT 01 — 03', { size: 12.5, weight: 900, color: '#b8860b', lh: 1.4 });
    P.y += 8;
    P.text('이 상품을 고른 세 가지 이유', { size: 27, weight: 900, color: '#14203a', lh: 1.35 });
    P.y += 24;

    d.strengths.forEach((s, i) => {
      const top = P.y;
      P.y += 22;
      const startY = P.y;
      if (!P.dry) {
        P.rect(pad + 20, startY, 46, 46, 13, '#eef2ff');
        c.fillStyle = '#4338ca'; c.font = '900 18px ' + FONT;
        c.textAlign = 'center'; c.textBaseline = 'middle';
        c.fillText('0' + (i + 1), pad + 43, startY + 24);
      }
      const tx = pad + 20 + 46 + 16;
      const tw = innerW - (46 + 16 + 40);
      P.y = startY;
      P.text(s.title, { size: 19, weight: 900, color: '#14203a', lh: 1.4, x: tx, maxW: tw });
      P.y += 6;
      P.text(s.desc, { size: 15.5, weight: 500, color: '#475569', lh: 1.72, x: tx, maxW: tw });
      P.y = Math.max(P.y, startY + 46) + 22;
      P.bg(pad, top, innerW, P.y - top, 16, '#ffffff');
      P.stroke(pad, top, innerW, P.y - top, 16, '#e6ebf4', 1);
      P.y += 14;
    });

    if (photos[1]) {
      P.y += 4;
      const ih = Math.round(innerW * 10 / 16);
      P.img(photos[1], pad, P.y, innerW, ih, 16);
      P.y += ih + 18;
    }

    /* ---- 스펙 ---- */
    const specTop = P.y;
    P.y += 30;
    P.text('SPEC', { size: 12.5, weight: 900, color: '#b8860b', lh: 1.4 });
    P.y += 8;
    P.text('상품 정보', { size: 27, weight: 900, color: '#14203a', lh: 1.35 });
    P.y += 20;
    const tableTop = P.y;
    d.spec.forEach((row, i) => {
      const rowTop = P.y;
      P.font(15.5, 800);
      const labelLines = wrapLines(c, row.label, 150);
      P.font(15.5, 700);
      const valueLines = wrapLines(c, row.value, innerW - 190 - 36);
      const lineH = 15.5 * 1.6;
      const h = Math.max(labelLines.length, valueLines.length) * lineH + 28;
      if (!P.dry) {
        c.save();
        c.fillStyle = '#ffffff'; c.fillRect(pad, rowTop, innerW, h);
        c.fillStyle = '#f8fafc'; c.fillRect(pad, rowTop, 190, h);
        c.fillStyle = '#64748b'; c.font = '800 15.5px ' + FONT;
        c.textAlign = 'left'; c.textBaseline = 'top';
        labelLines.forEach((l, li) => c.fillText(l, pad + 18, rowTop + 14 + li * lineH));
        c.fillStyle = '#1e293b'; c.font = '700 15.5px ' + FONT;
        valueLines.forEach((l, li) => c.fillText(l, pad + 190 + 18, rowTop + 14 + li * lineH));
        c.fillStyle = '#eef2f7';
        c.fillRect(pad, rowTop + h - 1, innerW, 1);
        c.restore();
      }
      P.y = rowTop + h;
    });
    P.stroke(pad, tableTop, innerW, P.y - tableTop, 14, '#e6ebf4', 1);

    if (photos[2]) {
      P.y += 20;
      const ih = Math.round(innerW * 10 / 16);
      P.img(photos[2], pad, P.y, innerW, ih, 16);
      P.y += ih;
    }
    P.y += 46;
    P.bg(0, specTop, DW, P.y - specTop, 0, '#f8fafc');

    /* ---- 보관 ---- */
    P.text('HOW TO KEEP', { size: 12.5, weight: 900, color: '#b8860b', lh: 1.4 });
    P.y += 8;
    P.text(d.care.title, { size: 27, weight: 900, color: '#14203a', lh: 1.35 });
    P.y += 20;
    const careTop = P.y;
    P.y += 24;
    P.text(brand + ' 보관 가이드', { size: 19, weight: 900, color: '#7c5e10', lh: 1.4, x: pad + 26, maxW: innerW - 52 });
    P.y += 10;
    P.text(d.care.body, { size: 15.5, weight: 600, color: '#6b5a2a', lh: 1.8, x: pad + 26, maxW: innerW - 52 });
    P.y += 24;
    P.bg(pad, careTop, innerW, P.y - careTop, 16, '#fdf9ed');
    P.stroke(pad, careTop, innerW, P.y - careTop, 16, '#f0dfae', 1);
    P.y += 46;

    /* ---- CTA ---- */
    const ctaTop = P.y;
    P.y += 52;
    P.text(d.cta.title, { size: 30, weight: 900, color: '#ffffff', lh: 1.35, maxW: DW - 120, align: 'center' });
    P.y += 12;
    P.text(d.cta.sub, { size: 16.5, weight: 600, color: '#c7d2fe', lh: 1.65, maxW: DW - 180, align: 'center' });
    P.y += 24;
    P.text('판매가', { size: 14, weight: 800, color: '#94a3b8', lh: 1.4, align: 'center' });
    P.y += 6;
    P.text(U.won(price) + '원', { size: 36, weight: 900, color: '#ffffff', lh: 1.3, align: 'center' });
    P.y += 24;
    if (!P.dry) {
      c.font = '900 19px ' + FONT;
      const bt = d.cta.button + ' →';
      const bw = Math.min(c.measureText(bt).width + 76, DW - 120);
      const bg = c.createLinearGradient(0, P.y, 0, P.y + 62);
      bg.addColorStop(0, '#f0c75e'); bg.addColorStop(1, '#d4a62f');
      P.rect((DW - bw) / 2, P.y, bw, 62, 14, bg);
      c.fillStyle = '#1a1405'; c.textAlign = 'center'; c.textBaseline = 'middle';
      c.fillText(bt, DW / 2, P.y + 32);
    }
    P.y += 62 + 52;
    P.bg(0, ctaTop, DW, P.y - ctaTop, 0, '#0f172a');

    /* ---- 푸터 ---- */
    const footTop = P.y;
    P.y += 26;
    P.text(brand + ' · ' + inp.name, { size: 12.5, weight: 700, color: '#64748b', lh: 1.7 });
    P.text('상품 정보 고시: 원산지·중량·보관법은 상품 정보 표를 확인해 주세요. 교환·환불은 수령 후 7일 이내 가능합니다.', { size: 12.5, weight: 600, color: '#94a3b8', lh: 1.7 });
    P.text('이 상세페이지는 셀러부스트 AI(원철프로그램연구소)로 제작되었습니다.', { size: 12.5, weight: 700, color: '#64748b', lh: 1.7 });
    P.y += 30;
    P.bg(0, footTop, DW, P.y - footTop, 0, '#f8fafc');
    P.rect(0, footTop, DW, 1, 0, '#e6ebf4');

    return P.y;
  }

  /* ================= PNG 생성 ================= */
  function renderCanvas() {
    if (!D.data) return null;
    const measure = makePainter(true);
    measure.y = 0;
    const totalH = Math.ceil(buildLayout(measure)) + 20;

    const scale = 2;
    const canvas = document.createElement('canvas');
    canvas.width = DW * scale;
    canvas.height = totalH * scale;
    const ctx = canvas.getContext('2d');
    ctx.scale(scale, scale);

    const p = makePainter(false, ctx);
    p.y = 0;
    buildLayout(p);

    // 페이지 바닥(흰색)을 맨 뒤에 깐다 (섹션 배경보다 뒤)
    ctx.save();
    ctx.globalCompositeOperation = 'destination-over';
    ctx.fillStyle = '#ffffff';
    ctx.fillRect(0, 0, DW, totalH);
    ctx.restore();

    if (isDemo()) {
      ctx.save();
      ctx.globalAlpha = 0.13;
      ctx.fillStyle = '#4338ca';
      ctx.font = '900 96px ' + FONT;
      ctx.translate(DW / 2, totalH / 2);
      ctx.rotate(-Math.PI / 6);
      ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
      ctx.fillText('DEMO · 셀러부스트 AI', 0, 0);
      ctx.restore();
    }

    D.canvas = canvas;
    return canvas;
  }

  function downloadImage(kind) {
    if (!D.data) { SB.toast('먼저 상세페이지를 생성해 주세요.', 'err'); return; }
    try {
      const canvas = renderCanvas();
      if (!canvas) throw new Error('렌더링 실패');
      const base = U.safeName(D.input.name, 'detail') + '_상세페이지';
      if (kind === 'jpg') {
        canvas.toBlob(blob => {
          if (!blob) { SB.toast('JPG 생성에 실패했습니다.', 'err'); return; }
          U.download(blob, base + '.jpg');
          SB.toast('가벼운 JPG를 저장했습니다 (' + (blob.size / 1048576).toFixed(1) + 'MB)', 'ok', 4000);
        }, 'image/jpeg', 0.92);
        return;
      }
      canvas.toBlob(blob => {
        if (!blob) { SB.toast('PNG 생성에 실패했습니다.', 'err'); return; }
        U.download(blob, base + '.png');
        SB.toast('상세페이지 PNG를 저장했습니다 (' + canvas.width + '×' + canvas.height + 'px, ' + (blob.size / 1048576).toFixed(1) + 'MB)', 'ok', 4200);
      }, 'image/png');
    } catch (e) {
      SB.toast('이미지 생성 실패: ' + (e.message || e), 'err', 5000);
    }
  }

  function downloadPNG() { downloadImage('png'); }

  /* ================= HTML 내보내기 ================= */
  function exportCSS() {
    let rules = '';
    try {
      Array.prototype.slice.call(document.styleSheets).forEach(sheet => {
        let list;
        try { list = sheet.cssRules; } catch (e) { return; }
        if (!list) return;
        Array.prototype.slice.call(list).forEach(r => {
          const t = r.cssText || '';
          if (/\.sp-/.test(t)) rules += t + '\n';
        });
      });
    } catch (e) { /* noop */ }
    return rules;
  }

  function htmlDocument() {
    const css = exportCSS();
    return '<!doctype html>\n<html lang="ko">\n<head>\n<meta charset="utf-8">\n' +
      '<meta name="viewport" content="width=device-width, initial-scale=1">\n' +
      '<meta name="color-scheme" content="light only">\n' +
      '<title>' + U.esc(D.input.name) + ' 상세페이지</title>\n' +
      '<style>\n:root{color-scheme:light only}\n' +
      'body{margin:0;background:#eef1f7;font-family:"Pretendard","Noto Sans KR","Apple SD Gothic Neo","Malgun Gothic",sans-serif;-webkit-font-smoothing:antialiased}\n' +
      '.sp-wrap{width:860px;margin:0 auto;background:#fff}\n' + css + '\n' +
      '@media (max-width:880px){.sp-wrap{width:100%}}\n' +
      '</style>\n</head>\n<body>\n<div class="sp-wrap">\n<div class="sp-page">\n' +
      pageHTML() + '\n</div>\n</div>\n</body>\n</html>';
  }

  function copyHTML() {
    if (!D.data) return;
    U.copy(htmlDocument(), 'HTML 소스를 복사했습니다. 스마트스토어·자사몰 편집기에 붙여넣으세요.');
  }

  function downloadHTML() {
    if (!D.data) return;
    const blob = new Blob([htmlDocument()], { type: 'text/html;charset=utf-8' });
    U.download(blob, U.safeName(D.input.name, 'detail') + '_상세페이지.html');
    SB.toast('HTML 파일을 저장했습니다.', 'ok');
  }

  /* ================= 샘플 ================= */
  function fillSample(autogen) {
    document.getElementById('d-name').value = '제주 노지 햇감귤 10kg 로얄과';
    document.getElementById('d-price').value = '24900';
    document.getElementById('d-origin').value = '35900';
    document.getElementById('d-target').value = '겨울철 아이 간식 챙기는 30~40대 주부';
    document.getElementById('d-features').value = '11월 28일 수확\n당도 11~12브릭스\n10kg (로얄과)\n서귀포 해풍 재배\n새벽 수확 후 당일 발송\n흠집과 5% 이내';
    document.getElementById('d-category').value = '과일 > 감귤';
    document.getElementById('d-brand').value = '솔찬이네농수산';
    document.getElementById('d-channel').value = '스마트스토어';

    D.photos = [];
    Promise.all(SB.sample.photos.map(u => U.urlToImage(u))).then(imgs => {
      D.photos = imgs.map((img, i) => ({ name: 'sample' + (i + 1), dataUrl: U.imgToDataUrl(img), img: img }));
      renderThumbs();
      SB.toast('샘플 상품과 사진을 채웠습니다.', 'ok');
      if (autogen) generate();
    }).catch(() => { if (autogen) generate(); });
  }

  /* ================= 사진 ================= */
  async function addPhotos(files) {
    const room = 4 - D.photos.length;
    if (room <= 0) { SB.toast('사진은 최대 4장까지 넣을 수 있습니다.', 'err'); return; }
    try {
      const imgs = await U.readImages(files, room);
      D.photos = D.photos.concat(imgs);
      renderThumbs();
    } catch (e) {
      SB.toast('사진을 읽지 못했습니다: ' + (e.message || e), 'err');
    }
  }

  function renderThumbs() {
    const box = document.getElementById('d-thumbs');
    box.innerHTML = D.photos.map((p, i) =>
      '<div class="thumb"><img src="' + p.dataUrl + '" alt="사진 ' + (i + 1) + '"><span class="idx">' + (i + 1) + '</span>' +
      '<button class="x" type="button" data-del="' + i + '" aria-label="삭제">✕</button></div>'
    ).join('');
    U.$$('#d-thumbs [data-del]').forEach(b => b.addEventListener('click', ev => {
      ev.stopPropagation();
      D.photos.splice(Number(b.dataset.del), 1);
      renderThumbs();
      if (D.data) renderPreview();
    }));
  }

  /* ================= 바인딩 ================= */
  function bind() {
    const input = document.getElementById('d-photos');
    const drop = document.getElementById('d-drop');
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

    document.getElementById('d-sample').addEventListener('click', () => fillSample(false));
    document.getElementById('d-gen').addEventListener('click', generate);
    document.getElementById('d-png').addEventListener('click', downloadPNG);
    document.getElementById('d-jpg').addEventListener('click', () => downloadImage('jpg'));
    document.getElementById('d-copy-html').addEventListener('click', copyHTML);
    document.getElementById('d-dl-html').addEventListener('click', downloadHTML);

    document.getElementById('d-copy-tags').addEventListener('click', () => {
      if (!D.data) return;
      U.copy(D.data.tags.map(t => '#' + t).join(' '), '태그 10개를 복사했습니다.');
    });
    document.getElementById('d-copy-names').addEventListener('click', () => {
      if (!D.data) return;
      U.copy(D.data.seoNames.join('\n'), '상품명 5안을 복사했습니다.');
    });

    window.addEventListener('resize', fitPreview);

    if (SB.access.isDemo()) {
      const params = (function () { try { return new URLSearchParams(location.search); } catch (e) { return null; } })();
      if (params && params.get('demo') === '1') setTimeout(() => fillSample(true), 700);
    }
  }

  SB.detail = {
    fillSample: fillSample,
    generate: generate,
    onShow: function () { setTimeout(fitPreview, 60); },
    get data() { return D.data; }
  };

  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', bind);
  else bind();
})();
