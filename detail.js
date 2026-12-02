/* =========================================================================
   셀러부스트 AI — detail.js  v1.3
   모듈 B : 상세페이지 & SEO 생성 (860px DOM 미리보기 · PNG · HTML 내보내기)
   - 히어로 오버레이 타이포 · 신뢰 스트립 · 문제-해결 스토리 · 3단 카드
   - 리얼 리뷰 블록 · 구매 전 체크리스트 · 스펙 표 · CTA
   ========================================================================= */
(function () {
  'use strict';
  const SB = window.SB = window.SB || {};
  const U = SB.util;
  const DW = 860;

  const D = { photos: [], data: null, input: null, canvas: null, font: 'gowundodum' };

  function fam() { return SB.fonts ? SB.fonts.stack(D.font) : '"Pretendard","Noto Sans KR",sans-serif'; }

  /* ================= 헬퍼 ================= */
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

  function stars(n) {
    let s = '';
    for (let i = 0; i < 5; i++) s += i < n ? '★' : '☆';
    return s;
  }

  function dataReady(d) {
    const x = d || {};
    return {
      seoNames: (x.seoNames && x.seoNames.length ? x.seoNames : ['상품명']),
      tags: x.tags || [],
      hook: x.hook || { headline: '', sub: '' },
      empathy: x.empathy || { title: '', body: '' },
      strengths: x.strengths && x.strengths.length ? x.strengths : [{ title: '', desc: '' }],
      spec: x.spec || [],
      reviews: x.reviews || [],
      checklist: x.checklist || [],
      care: x.care || { title: '', body: '' },
      cta: x.cta || { title: '', sub: '', button: '지금 주문하기' },
      channelTips: x.channelTips || []
    };
  }

  /* ================= DOM 미리보기 / HTML ================= */
  function pageHTML() {
    const d = dataReady(D.data), p = D.input;
    if (!D.data) return '';
    const photos = D.photos.map(x => x.dataUrl);
    const hero = photos[0] || '';
    const thumbs = photos.slice(1, 4);
    const price = String(p.price || '').replace(/[^\d]/g, '');
    const origin = String(p.origin || '').replace(/[^\d]/g, '');
    const rate = price && origin && Number(origin) > Number(price) ? U.pct(Number(price), Number(origin)) : 0;
    const brand = p.brand || '솔찬이네농수산';

    return '' +
      '<div class="sp-brandbar"><span>' + U.esc(brand) + ' · ' + U.esc(p.channel || '스마트스토어') + '</span><span class="r">셀러부스트 AI</span></div>' +

      '<div class="sp-hero">' +
        (hero ? '<img class="sp-hero-bg" src="' + hero + '" alt="' + U.esc(p.name) + '">' : '') +
        '<div class="sp-hero-shade"></div>' +
        '<div class="sp-hero-in">' +
          '<span class="sp-badge">' + U.esc(p.channel || '스마트스토어') + ' 공식 상세</span>' +
          '<h1 class="sp-title">' + U.esc(d.seoNames[0] || p.name) + '</h1>' +
          '<div class="sp-price-row">' +
            (rate ? '<span class="sp-rate">' + rate + '%</span>' : '') +
            '<span class="sp-price">' + (price ? U.won(price) : '가격 확인') + '<small>원</small></span>' +
            (origin && Number(origin) > Number(price) ? '<span class="sp-origin">' + U.won(origin) + '원</span>' : '') +
          '</div>' +
          '<div class="sp-ship-row"><span>🚚 오늘 출고</span><span>🌿 산지직송</span><span>🔁 교환·환불 7일</span></div>' +
        '</div>' +
      '</div>' +
      (thumbs.length ? '<div class="sp-thumbs">' + thumbs.map(t => '<img src="' + t + '" alt="">').join('') + '</div>' : '') +

      '<div class="sp-hook"><div class="line"></div><h2>' + U.esc(d.hook.headline) + '</h2><p>' + U.esc(d.hook.sub) + '</p></div>' +

      '<div class="sp-sec alt">' +
        '<div class="sp-eyebrow">WHY WE PICKED</div>' +
        '<h3>' + U.esc(d.empathy.title) + '</h3>' +
        '<p class="body">' + U.esc(d.empathy.body) + '</p>' +
        (d.strengths[0] ? '<div class="sp-quote">“' + U.esc(d.strengths[0].title) + '” — ' + U.esc(brand) + '</div>' : '') +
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

      (d.reviews.length ?
      '<div class="sp-sec">' +
        '<div class="sp-eyebrow">REAL REVIEW</div>' +
        '<h3>먼저 받아 본 분들의 이야기</h3>' +
        '<div class="sp-reviews">' +
          d.reviews.map(r =>
            '<div class="sp-review"><div class="rv-top"><span class="rv-stars">' + stars(r.stars) + '</span><span class="rv-name">' + U.esc(r.name) + '</span></div>' +
            '<p>' + U.esc(r.text) + '</p></div>'
          ).join('') +
        '</div>' +
      '</div>' : '') +

      '<div class="sp-sec alt">' +
        '<div class="sp-eyebrow">HOW TO KEEP</div>' +
        '<h3>' + U.esc(d.care.title) + '</h3>' +
        '<div class="sp-care"><p>' + U.esc(d.care.body) + '</p></div>' +
        (d.checklist.length ?
        '<div class="sp-check"><b>구매 전 꼭 확인하세요</b><ul>' +
          d.checklist.map(c => '<li>' + U.esc(c) + '</li>').join('') +
        '</ul></div>' : '') +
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
    page.style.setProperty('--sp-font', fam());
    page.hidden = false;
    empty.style.display = 'none';
    fitPreview();
    ['d-png', 'd-jpg', 'd-copy-html', 'd-dl-html'].forEach(id => { const b = document.getElementById(id); if (b) b.disabled = false; });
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
    const d = dataReady(D.data);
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

  async function generate(silent) {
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
    if (SB.hideAiError) SB.hideAiError('d-gen-err');

    try {
      if (!SB.access.consume()) { SB.openLicense(); return; }
      const data = await SB.ai.generateDetail(input);
      D.data = data;
      D.input = input;
      if (SB.fonts) await SB.fonts.load(D.font);
      renderSEO();
      renderPreview();
      note.textContent = data.source === 'gemini'
        ? 'Gemini(' + (data.model || 'AI') + ')로 생성했습니다. 아래 PNG·HTML로 바로 내보내세요.'
        : 'API 키가 없어 내장 샘플 생성기로 만들었습니다. 키를 등록하면 카피가 더 정교해집니다.';
      SB.toast('상세페이지가 완성됐습니다.', 'ok');
      document.getElementById('d-seo-card').scrollIntoView({ behavior: 'smooth', block: 'start' });
      /* v2.0: 내 프로젝트 보관함에 남긴다 (데모 자동 생성은 제외) */
      try {
        if (silent) throw new Error('skip');
        document.dispatchEvent(new CustomEvent('sb:detail-done', {
          detail: {
            title: input.name || '상세페이지',
            thumb: (D.photos && D.photos[0] && D.photos[0].dataUrl) || '',
            state: { input: input, data: data, font: D.font }
          }
        }));
      } catch (e) {}
    } catch (e) {
      note.textContent = '생성 실패 — 원인을 아래에 그대로 표시했습니다(상태코드·구글 메시지·시도 모델).';
      if (SB.showAiError) SB.showAiError('d-gen-err', e, '상세페이지 생성 실패');
      SB.toast('생성 실패: ' + (e.message || e), 'err', 6000);
    } finally {
      btn.disabled = false;
      btn.textContent = old;
    }
  }

  /* ================= 캔버스 페인터 ================= */
  function makePainter(dry, ctx) {
    const c = ctx || document.createElement('canvas').getContext('2d');
    const P = { ctx: c, y: 0, dry: dry, W: DW, pad: 44 };

    P.font = function (size, weight) { c.font = (weight || 500) + ' ' + size + 'px ' + fam(); };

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

    P.measure = function (text, size, weight, maxW) {
      P.font(size, weight);
      return wrapLines(c, String(text || ''), maxW || (DW - P.pad * 2));
    };

    P.bg = function (x, y, w, h, r, fill) {
      if (dry) return;
      c.save();
      c.globalCompositeOperation = 'destination-over';
      c.fillStyle = fill;
      if (r) { roundRect(c, x, y, w, h, r); c.fill(); }
      else c.fillRect(x, y, w, h);
      c.restore();
    };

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

    P.starsText = function (n, x, y, size, color) {
      if (dry) return;
      c.save();
      c.font = '500 ' + size + 'px "Segoe UI Symbol","Apple Symbols",sans-serif';
      c.fillStyle = color || '#f0b429';
      c.textAlign = 'left'; c.textBaseline = 'top';
      c.fillText(stars(n), x, y);
      c.restore();
    };

    return P;
  }

  function buildLayout(P) {
    const d = dataReady(D.data), inp = D.input;
    const photos = D.photos.map(x => x.img);
    const hero = photos[0];
    const price = Number(inp.price || 0), origin = Number(inp.origin || 0);
    const rate = price && origin && origin > price ? U.pct(price, origin) : 0;
    const brand = inp.brand || '솔찬이네농수산';
    const pad = P.pad, innerW = DW - pad * 2;
    const c = P.ctx;

    /* ---- 브랜드 바 ---- */
    P.rect(0, 0, DW, 46, 0, '#0f172a');
    if (!P.dry) {
      P.font(12, 800);
      c.fillStyle = '#ffffff'; c.textAlign = 'left'; c.textBaseline = 'middle';
      c.fillText(brand + ' · ' + (inp.channel || '스마트스토어'), pad, 23);
      P.font(12, 700);
      c.fillStyle = '#c7d2fe'; c.textAlign = 'right';
      c.fillText('셀러부스트 AI', DW - pad, 23);
    }

    /* ---- 히어로 (이미지 + 오버레이 타이포) ---- */
    const heroH = hero ? Math.round(DW * 0.92) : 420;
    const heroTop = 46;
    if (hero) {
      P.img(hero, 0, heroTop, DW, heroH, 0);
      if (!P.dry) {
        const g = c.createLinearGradient(0, heroTop, 0, heroTop + heroH);
        g.addColorStop(0, 'rgba(6,10,20,.62)');
        g.addColorStop(0.45, 'rgba(6,10,20,.18)');
        g.addColorStop(1, 'rgba(6,10,20,.90)');
        c.fillStyle = g; c.fillRect(0, heroTop, DW, heroH);
      }
    } else {
      P.rect(0, heroTop, DW, heroH, 0, '#101a33');
    }

    // 배지
    let y = heroTop + 34;
    if (!P.dry) {
      P.font(12, 900);
      const bt = (inp.channel || '스마트스토어') + ' 공식 상세';
      const bw = c.measureText(bt).width + 28;
      c.fillStyle = 'rgba(255,255,255,.16)';
      roundRect(c, pad, y, bw, 30, 15); c.fill();
      c.strokeStyle = 'rgba(255,255,255,.34)'; c.lineWidth = 1; c.stroke();
      c.fillStyle = '#fff'; c.textAlign = 'left'; c.textBaseline = 'middle';
      c.fillText(bt, pad + 14, y + 16);
    }
    y += 30 + 16;

    // 제목 (하단 정렬을 위해 미리 측정)
    P.font(38, 900);
    const titleLines = wrapLines(c, d.seoNames[0] || inp.name, innerW).slice(0, 3);
    const titleH = titleLines.length * 38 * 1.26;
    let blockTop = heroTop + heroH - 44 - (34 + 16) - titleH - 92;
    if (blockTop < y) blockTop = y;

    if (!P.dry) {
      c.font = '900 38px ' + fam();
      c.fillStyle = '#ffffff'; c.textAlign = 'left'; c.textBaseline = 'top';
      c.shadowColor = 'rgba(0,0,0,.45)'; c.shadowBlur = 18;
      titleLines.forEach((l, i) => c.fillText(l, pad, blockTop + i * 38 * 1.26, innerW));
      c.shadowColor = 'transparent';
    }

    // 가격
    let py = blockTop + titleH + 16;
    if (!P.dry) {
      let x = pad;
      c.textBaseline = 'alphabetic'; c.textAlign = 'left';
      if (rate) {
        P.font(24, 900); c.fillStyle = '#ffd7a1';
        const rt = rate + '%';
        c.fillText(rt, x, py + 32); x += c.measureText(rt).width + 12;
      }
      P.font(40, 900); c.fillStyle = '#ffffff';
      const pt = (price ? U.won(price) : '가격 확인') + (price ? '원' : '');
      c.fillText(pt, x, py + 34); x += c.measureText(pt).width + 12;
      if (origin > price) {
        P.font(17, 700); c.fillStyle = 'rgba(255,255,255,.62)';
        const ot = U.won(origin) + '원';
        c.fillText(ot, x, py + 32);
        c.fillRect(x, py + 25, c.measureText(ot).width, 1.5);
      }
    }
    // 배송 배지 줄
    py += 48;
    const badges = ['오늘 출고', '산지직송', '교환·환불 7일'];
    if (!P.dry) {
      let x = pad;
      P.font(12, 800);
      badges.forEach(function (b) {
        const w = c.measureText(b).width + 26;
        c.fillStyle = 'rgba(255,255,255,.14)';
        roundRect(c, x, py, w, 28, 14); c.fill();
        c.fillStyle = '#e8edff'; c.textAlign = 'left'; c.textBaseline = 'middle';
        c.fillText(b, x + 13, py + 15);
        x += w + 8;
      });
    }
    P.y = heroTop + heroH;

    /* ---- 썸네일 ---- */
    const th = photos.slice(1, 4);
    if (th.length <= 1 && !th.length) { /* nothing */ }
    if (th.length) {
      const gap = 8, tw = Math.round((DW - gap * (th.length - 1)) / th.length);
      th.forEach((im, i) => P.img(im, i * (tw + gap), P.y, tw, Math.round(tw * 0.62), 0));
      P.y += Math.round(th[0] ? tw * 0.62 : 0);
    }

    /* ---- 훅 밴드 ---- */
    const hookTop = P.y;
    P.y += 56;
    if (!P.dry) { c.fillStyle = '#d4af5a'; c.fillRect(DW / 2 - 22, P.y - 32, 44, 3); }
    P.text(d.hook.headline, { size: 33, weight: 900, color: '#ffffff', lh: 1.42, maxW: DW - 120, align: 'center' });
    P.y += 14;
    P.text(d.hook.sub, { size: 18, weight: 600, color: '#dbe0ff', lh: 1.65, maxW: DW - 170, align: 'center' });
    P.y += 52;
    if (!P.dry) {
      const g = c.createLinearGradient(0, hookTop, DW, P.y);
      g.addColorStop(0, '#141a3a'); g.addColorStop(0.5, '#232a5c'); g.addColorStop(1, '#1b2350');
      P.bg(0, hookTop, DW, P.y - hookTop, 0, g);
    }

    /* ---- 신뢰 스트립 ---- */
    const trustTop = P.y;
    const trust = [
      { t: '오늘 출고', s: '평일 2시 이전' },
      { t: '산지 직송', s: '중간 유통 없이' },
      { t: '안전 포장', s: '파손 시 재발송' }
    ];
    P.y += 22;
    if (!P.dry) {
      const colW = innerW / 3;
      trust.forEach(function (item, i) {
        const x = pad + colW * i;
        P.font(15, 900); c.fillStyle = '#14203a'; c.textAlign = 'left'; c.textBaseline = 'top';
        c.fillText(item.t, x, P.y);
        P.font(12.5, 600); c.fillStyle = '#7b8798';
        c.fillText(item.s, x, P.y + 24);
        if (i > 0) { c.fillStyle = '#e6ebf4'; c.fillRect(x - 14, P.y + 2, 1, 40); }
      });
    }
    P.y += 58;
    P.bg(0, trustTop, DW, P.y - trustTop, 0, '#ffffff');

    /* ---- 공감 ---- */
    const empTop = P.y;
    P.y += 48;
    P.text('WHY WE PICKED', { size: 12, weight: 900, color: '#b8860b', lh: 1.4 });
    P.y += 10;
    P.text(d.empathy.title, { size: 27, weight: 900, color: '#14203a', lh: 1.36 });
    P.y += 16;
    P.text(d.empathy.body, { size: 17, weight: 500, color: '#3c4a5e', lh: 1.86 });
    P.y += 22;
    const qTop = P.y;
    P.y += 20;
    P.text('“' + (d.strengths[0] ? d.strengths[0].title : '') + '” — ' + brand,
      { size: 15.5, weight: 800, color: '#2b3172', lh: 1.7, x: pad + 26, maxW: innerW - 52 });
    P.y += 20;
    P.bg(pad, qTop, innerW, P.y - qTop, 12, '#ffffff');
    P.rect(pad, qTop, 4, P.y - qTop, 0, '#4338ca');
    P.y += 48;
    P.bg(0, empTop, DW, P.y - empTop, 0, '#f7f8fb');

    /* ---- 강점 3 ---- */
    P.text('POINT 01 — 03', { size: 12, weight: 900, color: '#b8860b', lh: 1.4 });
    P.y += 10;
    P.text('이 상품을 고른 세 가지 이유', { size: 27, weight: 900, color: '#14203a', lh: 1.36 });
    P.y += 24;

    d.strengths.forEach(function (s, i) {
      const top = P.y;
      P.y += 20;
      const startY = P.y;
      if (!P.dry) {
        P.rect(pad + 18, startY, 44, 44, 13, '#eef2ff');
        P.font(17, 900); c.fillStyle = '#4338ca'; c.textAlign = 'center'; c.textBaseline = 'middle';
        c.fillText('0' + (i + 1), pad + 40, startY + 23);
      }
      const tx = pad + 18 + 44 + 16;
      const tw = innerW - (44 + 16 + 40);
      P.y = startY;
      P.text(s.title, { size: 18.5, weight: 900, color: '#14203a', lh: 1.4, x: tx, maxW: tw });
      P.y += 6;
      P.text(s.desc, { size: 15, weight: 500, color: '#475569', lh: 1.74, x: tx, maxW: tw });
      P.y = Math.max(P.y, startY + 44) + 20;
      P.bg(pad, top, innerW, P.y - top, 16, '#ffffff');
      P.stroke(pad, top, innerW, P.y - top, 16, '#e6ebf4', 1);
      P.y += 12;
    });

    if (photos[1]) {
      P.y += 6;
      const ih = Math.round(innerW * 0.62);
      P.img(photos[1], pad, P.y, innerW, ih, 16);
      P.y += ih + 20;
    }

    /* ---- 스펙 ---- */
    const specTop = P.y;
    P.y += 40;
    P.text('SPEC', { size: 12, weight: 900, color: '#b8860b', lh: 1.4 });
    P.y += 10;
    P.text('상품 정보', { size: 27, weight: 900, color: '#14203a', lh: 1.36 });
    P.y += 20;
    const tableTop = P.y;
    d.spec.forEach(function (row) {
      const rowTop = P.y;
      P.font(15, 800);
      const labelLines = wrapLines(c, row.label, 150);
      P.font(15, 700);
      const valueLines = wrapLines(c, row.value, innerW - 190 - 36);
      const lineH = 15 * 1.6;
      const h = Math.max(labelLines.length, valueLines.length) * lineH + 26;
      if (!P.dry) {
        c.save();
        c.fillStyle = '#ffffff'; c.fillRect(pad, rowTop, innerW, h);
        c.fillStyle = '#f7f9fc'; c.fillRect(pad, rowTop, 176, h);
        c.fillStyle = '#64748b'; c.font = '800 15px ' + fam();
        c.textAlign = 'left'; c.textBaseline = 'top';
        labelLines.forEach((l, li) => c.fillText(l, pad + 18, rowTop + 13 + li * lineH));
        c.fillStyle = '#1e293b'; c.font = '700 15px ' + fam();
        valueLines.forEach((l, li) => c.fillText(l, pad + 176 + 18, rowTop + 13 + li * lineH));
        c.fillStyle = '#eef2f7';
        c.fillRect(pad, rowTop + h - 1, innerW, 1);
        c.restore();
      }
      P.y = rowTop + h;
    });
    P.stroke(pad, tableTop, innerW, P.y - tableTop, 14, '#e6ebf4', 1);

    if (photos[2]) {
      P.y += 22;
      const ih = Math.round(innerW * 0.6);
      P.img(photos[2], pad, P.y, innerW, ih, 16);
      P.y += ih;
    }
    P.y += 44;
    P.bg(0, specTop, DW, P.y - specTop, 0, '#f7f8fb');

    /* ---- 리뷰 ---- */
    if (d.reviews.length) {
      P.y += 44;
      P.text('REAL REVIEW', { size: 12, weight: 900, color: '#b8860b', lh: 1.4 });
      P.y += 10;
      P.text('먼저 받아 본 분들의 이야기', { size: 27, weight: 900, color: '#14203a', lh: 1.36 });
      P.y += 20;
      d.reviews.forEach(function (r) {
        const top = P.y;
        P.y += 18;
        P.starsText(r.stars, pad + 20, P.y, 15);
        if (!P.dry) {
          P.font(12.5, 800); c.fillStyle = '#94a3b8'; c.textAlign = 'right'; c.textBaseline = 'top';
          c.fillText(r.name, pad + innerW - 20, P.y + 1);
        }
        P.y += 26;
        P.text(r.text, { size: 15, weight: 600, color: '#3c4a5e', lh: 1.78, x: pad + 20, maxW: innerW - 40 });
        P.y += 18;
        P.bg(pad, top, innerW, P.y - top, 14, '#ffffff');
        P.stroke(pad, top, innerW, P.y - top, 14, '#e6ebf4', 1);
        P.y += 10;
      });
      P.y += 26;
    }

    /* ---- 보관 + 체크리스트 ---- */
    const careTop = P.y;
    P.y += 40;
    P.text('HOW TO KEEP', { size: 12, weight: 900, color: '#b8860b', lh: 1.4 });
    P.y += 10;
    P.text(d.care.title, { size: 27, weight: 900, color: '#14203a', lh: 1.36 });
    P.y += 20;
    const boxTop = P.y;
    P.y += 22;
    P.text(d.care.body, { size: 15.5, weight: 600, color: '#6b5a2a', lh: 1.8, x: pad + 24, maxW: innerW - 48 });
    P.y += 22;
    P.bg(pad, boxTop, innerW, P.y - boxTop, 14, '#fdf9ed');
    P.stroke(pad, boxTop, innerW, P.y - boxTop, 14, '#f0dfae', 1);
    P.y += 26;

    if (d.checklist.length) {
      const chTop = P.y;
      P.y += 18;
      P.text('구매 전 꼭 확인하세요', { size: 15.5, weight: 900, color: '#14203a', lh: 1.5, x: pad + 22, maxW: innerW - 44 });
      P.y += 6;
      d.checklist.forEach(function (item) {
        if (!P.dry) {
          P.rect(pad + 22, P.y + 5, 16, 16, 4, '#eef2ff');
          P.font(11, 900); c.fillStyle = '#4338ca'; c.textAlign = 'center'; c.textBaseline = 'middle';
          c.fillText('✓', pad + 30, P.y + 14);
        }
        P.text(item, { size: 14.5, weight: 600, color: '#475569', lh: 1.7, x: pad + 48, maxW: innerW - 90 });
        P.y += 4;
      });
      P.y += 12;
      P.bg(pad, chTop, innerW, P.y - chTop, 14, '#ffffff');
      P.stroke(pad, chTop, innerW, P.y - chTop, 14, '#e6ebf4', 1);
    }
    P.y += 44;
    P.bg(0, careTop, DW, P.y - careTop, 0, '#f7f8fb');

    /* ---- CTA ---- */
    const ctaTop = P.y;
    P.y += 54;
    P.text(d.cta.title, { size: 30, weight: 900, color: '#ffffff', lh: 1.36, maxW: DW - 120, align: 'center' });
    P.y += 12;
    P.text(d.cta.sub, { size: 16, weight: 600, color: '#c7d2fe', lh: 1.66, maxW: DW - 180, align: 'center' });
    P.y += 24;
    P.text('판매가', { size: 13, weight: 800, color: '#94a3b8', lh: 1.4, align: 'center' });
    P.y += 6;
    P.text(U.won(price) + '원', { size: 38, weight: 900, color: '#ffffff', lh: 1.3, align: 'center' });
    P.y += 24;
    if (!P.dry) {
      P.font(19, 900);
      const bt = d.cta.button + ' →';
      const bw = Math.min(c.measureText(bt).width + 80, DW - 120);
      const bg = c.createLinearGradient(0, P.y, 0, P.y + 62);
      bg.addColorStop(0, '#f7d888'); bg.addColorStop(1, '#d9a92c');
      P.rect((DW - bw) / 2, P.y, bw, 62, 14, bg);
      c.fillStyle = '#1a1405'; c.textAlign = 'center'; c.textBaseline = 'middle';
      c.fillText(bt, DW / 2, P.y + 32);
    }
    P.y += 62 + 54;
    P.bg(0, ctaTop, DW, P.y - ctaTop, 0, '#0f172a');

    /* ---- 푸터 ---- */
    const footTop = P.y;
    P.y += 26;
    P.text(brand + ' · ' + inp.name, { size: 12.5, weight: 700, color: '#64748b', lh: 1.7 });
    P.text('상품 정보 고시: 원산지·중량·보관법은 상품 정보 표를 확인해 주세요. 교환·환불은 수령 후 7일 이내 가능합니다.', { size: 12, weight: 600, color: '#94a3b8', lh: 1.7 });
    P.text('이 상세페이지는 셀러부스트 AI(원철프로그램연구소)로 제작되었습니다.', { size: 12, weight: 700, color: '#64748b', lh: 1.7 });
    P.y += 30;
    P.bg(0, footTop, DW, P.y - footTop, 0, '#f7f8fb');
    P.rect(0, footTop, DW, 1, 0, '#e6ebf4');

    return P.y;
  }

  /* ================= PNG 생성 ================= */
  function renderCanvas() {
    if (!D.data) return null;
    const measure = makePainter(true);
    measure.y = 0;
    const totalH = Math.ceil(buildLayout(measure)) + 20;
    const MAX_AREA = 180000000; // 1720 x 104,000 수준까지 안전

    let scale = 2;
    while (scale > 1 && DW * scale * totalH * scale * 4 > MAX_AREA) scale -= 0.25;
    if (scale < 1) scale = 1;

    const canvas = document.createElement('canvas');
    canvas.width = Math.round(DW * scale);
    canvas.height = Math.round(totalH * scale);
    const ctx = canvas.getContext('2d');
    ctx.scale(scale, scale);

    const p = makePainter(false, ctx);
    p.y = 0;
    buildLayout(p);

    ctx.save();
    ctx.globalCompositeOperation = 'destination-over';
    ctx.fillStyle = '#ffffff';
    ctx.fillRect(0, 0, DW, totalH);
    ctx.restore();

    if (isDemo()) {
      ctx.save();
      ctx.globalAlpha = 0.12;
      ctx.fillStyle = '#4338ca';
      ctx.font = '900 96px ' + fam();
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
    let canvas;
    try {
      canvas = renderCanvas();
      if (!canvas) throw new Error('렌더링 실패');
    } catch (e) {
      SB.toast('이미지 생성 실패: ' + (e.message || e) + ' (사진 수를 줄이거나 JPG로 시도해 보세요)', 'err', 6000);
      return;
    }
    const base = U.safeName(D.input.name, 'detail') + '_상세페이지';
    const type = kind === 'jpg' ? 'image/jpeg' : 'image/png';
    const q = kind === 'jpg' ? 0.92 : undefined;
    const finish = function (blob) {
      if (!blob) { SB.toast((kind === 'jpg' ? 'JPG' : 'PNG') + ' 생성에 실패했습니다. JPG로 다시 시도해 주세요.', 'err', 5000); return; }
      U.download(blob, base + (kind === 'jpg' ? '.jpg' : '.png'));
      SB.toast('저장 완료 · ' + canvas.width + '×' + canvas.height + 'px, ' + (blob.size / 1048576).toFixed(1) + 'MB', 'ok', 4200);
    };
    try {
      if (canvas.toBlob) canvas.toBlob(finish, type, q);
      else finish(null);
    } catch (e) {
      // 메모리 초과 → 1배 해상도로 재시도
      try {
        const c2 = document.createElement('canvas');
        c2.width = DW; c2.height = Math.round(canvas.height / 2);
        c2.getContext('2d').drawImage(canvas, 0, 0, DW, c2.height);
        canvas = c2;
        canvas.toBlob(finish, type, q);
      } catch (e2) {
        SB.toast('이미지가 너무 커서 저장하지 못했습니다. 사진을 줄여 다시 시도해 주세요.', 'err', 6000);
      }
    }
  }

  /* ================= HTML 내보내기 ================= */
  function exportCSS() {
    let rules = '';
    try {
      Array.prototype.slice.call(document.styleSheets).forEach(function (sheet) {
        let list;
        try { list = sheet.cssRules; } catch (e) { return; }
        if (!list) return;
        Array.prototype.slice.call(list).forEach(function (r) {
          const t = r.cssText || '';
          if (/\.sp-/.test(t)) rules += t + '\n';
        });
      });
    } catch (e) { /* noop */ }
    return rules;
  }

  function htmlDocument() {
    const css = exportCSS();
    const f = SB.fonts ? SB.fonts.find(D.font) : null;
    const googleFam = f && f.id !== 'pretendard'
      ? '&family=' + encodeURIComponent(f.family.replace(/"/g, '')).replace(/%20/g, '+') + ':wght@400;700'
      : '';
    return '<!doctype html>\n<html lang="ko">\n<head>\n<meta charset="utf-8">\n' +
      '<meta name="viewport" content="width=device-width, initial-scale=1">\n' +
      '<meta name="color-scheme" content="light only">\n' +
      '<title>' + U.esc(D.input.name) + ' 상세페이지</title>\n' +
      '<link rel="preconnect" href="https://fonts.gstatic.com" crossorigin>\n' +
      '<link rel="stylesheet" href="https://fonts.googleapis.com/css2?family=Noto+Sans+KR:wght@400;500;700;900&family=Noto+Serif+KR:wght@700' + googleFam + '&display=swap">\n' +
      '<style>\n:root{color-scheme:light only}\n' +
      'body{margin:0;background:#eef1f7;font-family:' + fam().replace(/"/g, "'") + ';-webkit-font-smoothing:antialiased}\n' +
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
    Promise.all(SB.sample.photos.map(u => U.urlToImage(u))).then(function (imgs) {
      D.photos = imgs.map(function (img, i) { return { name: 'sample' + (i + 1), dataUrl: U.imgToDataUrl(img), img: img }; });
      renderThumbs();
      SB.toast('샘플 상품과 사진을 채웠습니다.', 'ok');
      if (autogen) generate(true);
    }).catch(function () { if (autogen) generate(true); });
  }

  /* ================= 사진 ================= */
  async function addPhotos(files) {
    const room = 4 - D.photos.length;
    if (room <= 0) { SB.toast('사진은 최대 4장까지 넣을 수 있습니다.', 'err'); return; }
    try {
      const items = await SB.media.read(Array.prototype.slice.call(files).filter(f => SB.media.isImage(f)), room);
      D.photos = D.photos.concat(items.map(function (m) { return { name: m.name, dataUrl: m.dataUrl, img: m.img }; }));
      renderThumbs();
    } catch (e) {
      SB.toast('사진을 읽지 못했습니다: ' + (e.message || e), 'err', 5000);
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

  /* ================= 폰트 선택 ================= */
  function renderFontSelect() {
    const sel = document.getElementById('d-font');
    if (!sel || !SB.fonts) return;
    sel.innerHTML = SB.fonts.list.map(f =>
      '<option value="' + f.id + '"' + (f.id === D.font ? ' selected' : '') + '>' + f.name + ' · ' + f.sub + '</option>'
    ).join('');
    sel.addEventListener('change', async function () {
      D.font = sel.value;
      await SB.fonts.load(D.font);
      const page = document.getElementById('d-page');
      if (page) page.style.setProperty('--sp-font', fam());
      if (D.data) renderPreview();
    });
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
    document.getElementById('d-png').addEventListener('click', () => downloadImage('png'));
    document.getElementById('d-jpg').addEventListener('click', () => downloadImage('jpg'));
    document.getElementById('d-copy-html').addEventListener('click', copyHTML);
    document.getElementById('d-dl-html').addEventListener('click', downloadHTML);

    document.getElementById('d-copy-tags').addEventListener('click', () => {
      if (!D.data) return;
      U.copy(dataReady(D.data).tags.map(t => '#' + t).join(' '), '태그 10개를 복사했습니다.');
    });
    document.getElementById('d-copy-names').addEventListener('click', () => {
      if (!D.data) return;
      U.copy(dataReady(D.data).seoNames.join('\n'), '상품명 5안을 복사했습니다.');
    });

    window.addEventListener('resize', fitPreview);
    renderFontSelect();

    if (SB.access.isDemo()) {
      const params = (function () { try { return new URLSearchParams(location.search); } catch (e) { return null; } })();
      if (params && params.get('demo') === '1') setTimeout(() => fillSample(true), 1100);
    }
  }

  SB.detail = {
    fillSample: fillSample,
    generate: generate,
    onShow: function () { setTimeout(fitPreview, 60); },
    downloadPng: function () { downloadImage('png'); },
    /* v2.0 : 내 프로젝트에서 다시 열기 */
    loadProject: function (p) {
      if (!p) return;
      const st = p.state || {};
      const inp = st.input || {};
      const set = function (id, v) { const el = document.getElementById(id); if (el && v != null) el.value = v; };
      set('d-name', inp.name); set('d-price', inp.price); set('d-origin', inp.origin);
      set('d-target', inp.target); set('d-features', inp.features); set('d-category', inp.category);
      set('d-brand', inp.brand); set('d-channel', inp.channel); set('d-font', inp.font || p.state && p.state.font);
      if (p.thumb) {
        const img = new Image();
        img.src = p.thumb;
        D.photos = [{ name: 'project', dataUrl: p.thumb, img: img }];
      }
      if (st.data) {
        D.data = st.data;
        D.input = inp;
        try { renderSEO(); renderPreview(); } catch (e) {}
      }
      setTimeout(fitPreview, 80);
      SB.toast('저장한 상세페이지를 열었습니다.', 'ok');
    },
    get data() { return D.data; }
  };

  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', bind);
  else bind();
})();
