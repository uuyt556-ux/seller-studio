/* =========================================================================
   셀러부스트 AI — core.js
   상태 · 저장소 · 이용권 · 모달 · 공통 유틸
   ========================================================================= */
(function () {
  'use strict';

  const SB = window.SB = window.SB || {};
  SB.errors = [];
  SB.version = '1.5.0';

  /* ---------- 오류 수집 (콘솔 0건 검증용) ---------- */
  window.addEventListener('error', function (e) {
    SB.errors.push({ type: 'error', msg: e.message, src: e.filename + ':' + e.lineno });
  });
  window.addEventListener('unhandledrejection', function (e) {
    const r = e.reason;
    SB.errors.push({ type: 'rejection', msg: (r && (r.message || String(r))) || 'unknown' });
  });

  /* ---------- 저장소 ---------- */
  const K = {
    KEY: 'sb.apiKey',
    MODEL: 'sb.model',
    LICENSE: 'sb.license',
    TRIAL: 'sb.trialLeft',
    DEMO: 'sb.demo'
  };

  const store = {
    get(k, d) {
      try { const v = localStorage.getItem(k); return v === null ? d : v; }
      catch (e) { return d; }
    },
    set(k, v) { try { localStorage.setItem(k, v); } catch (e) { /* 사생활 보호 모드 */ } },
    del(k) { try { localStorage.removeItem(k); } catch (e) {} },
    json(k, d) {
      try { const v = localStorage.getItem(k); return v ? JSON.parse(v) : d; }
      catch (e) { return d; }
    },
    setJson(k, v) { try { localStorage.setItem(k, JSON.stringify(v)); } catch (e) {} }
  };
  SB.store = store;

  /* ---------- 이용권 ---------- */
  // 운영자(원철프로그램연구소)가 발급하는 고정 코드
  const FIXED_CODES = {
    'WADIZ-2027-VIP':    { tier: 'VIP',      label: '와디즈 VIP · 평생',   days: 0 },
    'WADIZ-2027-EARLY':  { tier: 'EARLY',    label: '와디즈 얼리버드 · 1년', days: 365 },
    'WADIZ-2027-STD':    { tier: 'STANDARD', label: '와디즈 스탠다드 · 1년', days: 365 },
    'WADIZ-2027-FAMILY': { tier: 'FAMILY',   label: '와디즈 패밀리 · 1년',   days: 365 },
    'WADIZ-2027-BETA':   { tier: 'BETA',     label: '베타 테스터 · 90일',    days: 90 },
    'WADIZ-2027-REVIEW': { tier: 'BETA',     label: '서포터 리뷰단 · 90일',  days: 90 }
  };

  // SB-XXXXXXXX-X 형식 코드의 체크 문자 검증 (Crockford Base32)
  const ALPHA = '0123456789ABCDEFGHJKMNPQRSTVWXYZ';
  function checksum(payload) {
    let sum = 0;
    for (let i = 0; i < payload.length; i++) {
      const v = ALPHA.indexOf(payload[i]);
      if (v < 0) return -1;
      sum += v * (i + 1);
    }
    return (sum + 7) % 32;
  }

  function normalizeCode(raw) {
    return String(raw || '').toUpperCase().replace(/\s+/g, '').replace(/[‐‑–—]/g, '-');
  }

  function validateCode(raw) {
    const code = normalizeCode(raw);
    if (!code) return { ok: false, msg: '코드를 입력해 주세요.' };
    if (FIXED_CODES[code]) {
      const f = FIXED_CODES[code];
      return { ok: true, code: code, tier: f.tier, label: f.label, days: f.days };
    }
    const m = code.match(/^SB-([0-9A-Z]{8})-([0-9A-Z])$/);
    if (m) {
      const want = checksum(m[1]);
      const got = ALPHA.indexOf(m[2]);
      if (want >= 0 && want === got) {
        return { ok: true, code: code, tier: 'SUPPORTER', label: '와디즈 서포터 · 1년', days: 365 };
      }
      return { ok: false, msg: '코드가 올바르지 않습니다. 한 글자씩 다시 확인해 주세요.' };
    }
    return { ok: false, msg: '등록되지 않은 코드입니다. WADIZ-2027-… 또는 SB-XXXXXXXX-X 형식을 확인해 주세요.' };
  }
  SB.validateCode = validateCode;

  const license = {
    get() {
      const lic = store.json(K.LICENSE, null);
      if (!lic || !lic.code) return null;
      if (lic.expiresAt && Date.now() > lic.expiresAt) {
        store.del(K.LICENSE);
        return { expired: true, code: lic.code };
      }
      return lic;
    },
    activate(v) {
      const now = Date.now();
      const obj = {
        code: v.code,
        tier: v.tier,
        label: v.label,
        activatedAt: now,
        expiresAt: v.days > 0 ? now + v.days * 86400000 : 0
      };
      store.setJson(K.LICENSE, obj);
      return obj;
    },
    clear() { store.del(K.LICENSE); }
  };
  SB.license = license;

  const trial = {
    left() {
      const v = parseInt(store.get(K.TRIAL, '1'), 10);
      return isNaN(v) ? 1 : Math.max(0, Math.min(1, v));
    },
    use() { store.set(K.TRIAL, '0'); }
  };

  const access = {
    isDemo() {
      if (store.get(K.DEMO, '0') === '1') return true;
      try { return new URLSearchParams(location.search).get('demo') === '1'; } catch (e) { return false; }
    },
    setDemo(on) {
      store.set(K.DEMO, on ? '1' : '0');
      document.body.classList.toggle('is-demo', !!on);
      this.renderChips();
    },
    // 현재 생성 가능한가?
    check() {
      if (license.get() && !license.get().expired) return { ok: true, mode: 'license' };
      if (access.isDemo()) return { ok: true, mode: 'demo' };
      if (trial.left() > 0) return { ok: true, mode: 'trial' };
      return { ok: false, mode: 'none' };
    },
    // 실제 생성 1회 차감
    consume() {
      const st = this.check();
      if (!st.ok) return false;
      if (st.mode === 'trial') { trial.use(); this.renderChips(); }
      return true;
    },
    renderChips() {
      const lic = license.get();
      const licChip = document.getElementById('chip-license');
      const licText = document.getElementById('chip-license-text');
      const keyChip = document.getElementById('chip-key');
      const keyText = document.getElementById('chip-key-text');
      if (!licChip || !licText) return;

      licChip.className = 'chip';
      if (lic && !lic.expired) {
        licChip.classList.add('on');
        const until = lic.expiresAt ? new Date(lic.expiresAt).toLocaleDateString('ko-KR') : '평생';
        licText.textContent = (lic.tier === 'VIP' ? 'VIP 이용권' : '이용권') + ' · ' + until;
      } else if (access.isDemo()) {
        licChip.classList.add('demo');
        licText.textContent = '데모 모드';
      } else if (trial.left() > 0) {
        licChip.classList.add('warn');
        licText.textContent = '무료 체험 1회';
      } else {
        licText.textContent = '이용권 필요';
      }

      if (keyChip && keyText) {
        const has = !!SB.api.getKey();
        keyChip.className = 'chip' + (has ? ' on' : ' warn');
        keyText.textContent = has ? 'API 연결됨' : 'API 키 미등록';
      }
      document.body.classList.toggle('is-demo', access.isDemo() && !(lic && !lic.expired));
    }
  };
  SB.access = access;

  /* ---------- API 키 저장 (난독화) ---------- */
  const api = {
    getKey() {
      const raw = store.get(K.KEY, '');
      if (!raw) return '';
      try {
        if (raw.indexOf('b64:') === 0) return atob(raw.slice(4));
        return raw;
      } catch (e) { return ''; }
    },
    setKey(key) {
      store.set(K.KEY, 'b64:' + btoa(key));
    },
    clearKey() { store.del(K.KEY); },
    getModel() { return store.get(K.MODEL, 'auto'); },
    setModel(m) { store.set(K.MODEL, m); }
  };
  SB.api = api;

  /* ---------- 유틸 ---------- */
  const util = {
    $(sel, root) { return (root || document).querySelector(sel); },
    $$(sel, root) { return Array.prototype.slice.call((root || document).querySelectorAll(sel)); },
    esc(s) {
      return String(s == null ? '' : s)
        .replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;')
        .replace(/"/g, '&quot;').replace(/'/g, '&#39;');
    },
    won(n) {
      const v = String(n == null ? '' : n).replace(/[^\d]/g, '');
      if (!v) return '';
      return Number(v).toLocaleString('ko-KR');
    },
    pct(a, b) { return b > 0 ? Math.max(0, Math.round((1 - a / b) * 100)) : 0; },
    clamp(v, a, b) { return Math.min(b, Math.max(a, v)); },
    sleep(ms) { return new Promise(r => setTimeout(r, ms)); },
    download(blob, filename) {
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url; a.download = filename;
      document.body.appendChild(a); a.click(); a.remove();
      setTimeout(() => URL.revokeObjectURL(url), 4000);
    },
    downloadDataUrl(dataUrl, filename) {
      const a = document.createElement('a');
      a.href = dataUrl; a.download = filename;
      document.body.appendChild(a); a.click(); a.remove();
    },
    async copy(text, okMsg) {
      try {
        await navigator.clipboard.writeText(text);
        toast(okMsg || '복사했습니다.', 'ok');
      } catch (e) {
        const ta = document.createElement('textarea');
        ta.value = text; ta.style.position = 'fixed'; ta.style.opacity = '0';
        document.body.appendChild(ta); ta.select();
        let done = false;
        try { done = document.execCommand('copy'); } catch (err) { done = false; }
        ta.remove();
        toast(done ? (okMsg || '복사했습니다.') : '복사가 막혔습니다. 길게 눌러 직접 복사해 주세요.', done ? 'ok' : 'err');
      }
    },
    // 파일 → 압축된 dataURL + HTMLImageElement
    readImages(files, max) {
      const list = Array.prototype.slice.call(files).filter(f => /^image\//.test(f.type)).slice(0, max);
      return Promise.all(list.map(f => new Promise((resolve, reject) => {
        const fr = new FileReader();
        fr.onload = () => {
          const img = new Image();
          img.onload = () => {
            // 너무 큰 사진은 1600px로 줄여 메모리 절약
            const MAX = 1600;
            let { width: w, height: h } = img;
            if (Math.max(w, h) > MAX) {
              const s = MAX / Math.max(w, h);
              w = Math.round(w * s); h = Math.round(h * s);
              const c = document.createElement('canvas');
              c.width = w; c.height = h;
              c.getContext('2d').drawImage(img, 0, 0, w, h);
              const small = c.toDataURL('image/jpeg', 0.9);
              const i2 = new Image();
              i2.onload = () => resolve({ name: f.name, dataUrl: small, img: i2 });
              i2.onerror = reject;
              i2.src = small;
              return;
            }
            resolve({ name: f.name, dataUrl: fr.result, img: img });
          };
          img.onerror = reject;
          img.src = fr.result;
        };
        fr.onerror = reject;
        fr.readAsDataURL(f);
      })));
    },
    async urlToImage(url) {
      return new Promise((resolve, reject) => {
        const img = new Image();
        img.onload = () => resolve(img);
        img.onerror = reject;
        img.src = url;
      });
    },
    // 화면에 쓰는 이미지를 dataURL로 (내보내기 파일이 자체 포함되도록)
    imgToDataUrl(img, max) {
      const MAX = max || 1600;
      let w = img.width, h = img.height;
      if (Math.max(w, h) > MAX) {
        const s = MAX / Math.max(w, h);
        w = Math.round(w * s); h = Math.round(h * s);
      }
      const c = document.createElement('canvas');
      c.width = w; c.height = h;
      c.getContext('2d').drawImage(img, 0, 0, w, h);
      return c.toDataURL('image/jpeg', 0.9);
    },
    safeName(s, fallback) {
      const v = String(s || '').replace(/[\\/:*?"<>|]+/g, ' ').replace(/\s+/g, ' ').trim().slice(0, 40);
      return v || fallback || 'sellerboost';
    },
    // MediaRecorder가 실제로 지원하는 코덱을 고른다 (오디오 유무에 따라 분기)
    pickMime(withAudio) {
      const list = withAudio === false
        ? ['video/webm;codecs=vp9', 'video/webm;codecs=vp8', 'video/webm', 'video/mp4']
        : [
          'video/webm;codecs=vp9,opus',
          'video/webm;codecs=vp8,opus',
          'video/webm',
          'video/mp4;codecs=avc1.42E01E,mp4a.40.2',
          'video/mp4'
        ];
      for (let i = 0; i < list.length; i++) {
        try {
          if (window.MediaRecorder && MediaRecorder.isTypeSupported && MediaRecorder.isTypeSupported(list[i])) return list[i];
        } catch (e) {}
      }
      return '';
    },
    fmtTime(ms) {
      const s = Math.max(0, Math.round(ms / 1000));
      return (Math.floor(s / 60) ? Math.floor(s / 60) + ':' : '') + String(s % 60).padStart(2, '0');
    }
  };
  SB.util = util;

  /* ---------- AI 오류 상세 표시 (상태코드 + 구글 원문 + 시도 경로 + 복사) ---------- */
  function errText(err) {
    const e = err || {};
    const lines = [];
    lines.push('[셀러부스트 AI v' + SB.version + ' 오류 보고]');
    lines.push('시각: ' + new Date().toLocaleString('ko-KR'));
    lines.push('HTTP 상태: ' + (e.status === 0 || e.status == null ? '(응답 없음)' : e.status));
    if (e.kind) lines.push('구분: ' + e.kind);
    if (e.model) lines.push('모델: ' + e.model);
    if (e.tried) lines.push('시도 경로: ' + e.tried);
    lines.push('메시지: ' + (e.message || String(e)));
    if (e.googleMessage) lines.push('구글 원문: ' + e.googleMessage);
    if (e.raw) lines.push('응답 본문: ' + e.raw);
    lines.push('브라우저: ' + (navigator.userAgent || ''));
    return lines.join('\n');
  }
  SB.errText = errText;

  function showAiError(boxId, err, title) {
    const box = document.getElementById(boxId);
    if (!box) return;
    const e = err || {};
    const statusTxt = (e.status === 0 || e.status == null) ? '응답 없음' : 'HTTP ' + e.status;
    const raw = e.googleMessage || e.detail || '';
    const rows = [];
    if (e.model) rows.push('<span><b>모델</b> ' + util.esc(e.model) + '</span>');
    if (e.tried) rows.push('<span><b>시도</b> ' + util.esc(e.tried) + '</span>');
    box.innerHTML =
      '<div class="err-head">⚠️ ' + util.esc(title || 'AI 오류') + ' · <code>' + util.esc(statusTxt) + '</code></div>' +
      '<div class="err-msg">' + util.esc(e.message || String(e)) + '</div>' +
      (rows.length ? '<div class="err-meta">' + rows.join('') + '</div>' : '') +
      (raw ? '<pre class="err-raw">' + util.esc(String(raw).slice(0, 700)) + '</pre>' : '') +
      '<div class="err-act"><button class="btn btn-soft btn-sm" type="button" data-copy-err="1">📋 오류 내용 복사</button>' +
      '<button class="btn btn-ghost btn-sm" type="button" data-close-err="1">닫기</button></div>';
    box.hidden = false;
    const copyBtn = box.querySelector('[data-copy-err]');
    if (copyBtn) copyBtn.addEventListener('click', function () { util.copy(errText(e), '오류 내용을 복사했습니다.'); });
    const closeBtn = box.querySelector('[data-close-err]');
    if (closeBtn) closeBtn.addEventListener('click', function () { box.hidden = true; });
  }
  SB.showAiError = showAiError;
  SB.hideAiError = function (boxId) {
    const box = document.getElementById(boxId);
    if (box) { box.hidden = true; box.innerHTML = ''; }
  };

  /* ---------- 토스트 ---------- */
  function toast(msg, kind, ms) {
    const wrap = document.getElementById('toasts');
    if (!wrap) return;
    const el = document.createElement('div');
    el.className = 'toast' + (kind ? ' ' + kind : '');
    el.textContent = msg;
    wrap.appendChild(el);
    // 너무 많이 쌓이지 않게 최근 3개만 남긴다
    while (wrap.children.length > 3) wrap.removeChild(wrap.firstElementChild);
    setTimeout(() => {
      el.style.transition = 'opacity .3s, transform .3s';
      el.style.opacity = '0'; el.style.transform = 'translateY(6px)';
      setTimeout(() => el.remove(), 320);
    }, ms || 3000);
  }
  SB.toast = toast;

  /* ---------- 모달 ---------- */
  const modal = {
    open(id) {
      const m = document.getElementById(id);
      if (!m) return;
      m.classList.add('open');
      m.setAttribute('aria-hidden', 'false');
      document.body.style.overflow = 'hidden';
      const f = m.querySelector('input, button.lic-opt, button.btn-primary');
      if (f) setTimeout(() => { try { f.focus({ preventScroll: true }); } catch (e) {} }, 60);
    },
    close(id) {
      const m = typeof id === 'string' ? document.getElementById(id) : id;
      if (!m) return;
      m.classList.remove('open');
      m.setAttribute('aria-hidden', 'true');
      if (!document.querySelector('.modal-root.open')) document.body.style.overflow = '';
    },
    closeAll() {
      util.$$('.modal-root.open').forEach(m => modal.close(m));
      document.body.style.overflow = '';
    }
  };
  SB.modal = modal;

  /* ---------- 탭 ---------- */
  function showTab(name) {
    const tabs = util.$$('.tab');
    const panels = util.$$('.panel');
    tabs.forEach(t => t.setAttribute('aria-selected', String(t.dataset.tab === name)));
    panels.forEach(p => p.classList.toggle('active', p.id === 'panel-' + name));
    /* 하단 생성·다운로드 도크는 쇼츠 탭에서만 보인다 (v1.5.1) */
    document.body.classList.toggle('tab-shorts', name === 'shorts');
    const el = document.getElementById('panel-' + name);
    if (el) {
      const y = el.getBoundingClientRect().top + window.scrollY - 122;
      window.scrollTo({ top: Math.max(0, y), behavior: 'smooth' });
    }
    if (name === 'detail' && SB.detail && SB.detail.onShow) SB.detail.onShow();
  }
  SB.showTab = showTab;

  /* ---------- 이용권 게이트 ---------- */
  SB.requireAccess = function () {
    const st = access.check();
    if (st.ok) return true;
    modal.open('m-license');
    return false;
  };

  /* ---------- 초기화 ---------- */
  function init() {
    const params = (function () { try { return new URLSearchParams(location.search); } catch (e) { return null; } })();
    if (params && params.get('demo') === '1') store.set(K.DEMO, '1');

    document.body.classList.toggle('is-demo', access.isDemo() && !(license.get() && !license.get().expired));

    // 탭
    util.$$('.tab').forEach(t => t.addEventListener('click', () => showTab(t.dataset.tab)));
    util.$$('[data-goto]').forEach(b => b.addEventListener('click', () => showTab(b.dataset.goto)));

    // 모달 열기/닫기
    util.$$('[data-open-license]').forEach(b => b.addEventListener('click', e => { e.preventDefault(); openLicense(); }));
    util.$$('[data-open-key]').forEach(b => b.addEventListener('click', e => { e.preventDefault(); openKey(); }));
    util.$$('[data-open-guide]').forEach(b => b.addEventListener('click', e => { e.preventDefault(); modal.closeAll(); modal.open('m-guide'); }));
    util.$$('[data-close-modal]').forEach(b => b.addEventListener('click', () => modal.closeAll()));
    document.addEventListener('keydown', e => { if (e.key === 'Escape') modal.closeAll(); });

    const chipLic = document.getElementById('chip-license');
    if (chipLic) chipLic.addEventListener('click', openLicense);
    const chipKey = document.getElementById('chip-key');
    if (chipKey) chipKey.addEventListener('click', openKey);

    util.$$('[data-copy-text]').forEach(b => b.addEventListener('click', () => util.copy(b.dataset.copyText)));

    bindLicenseModal();
    bindKeyModal();
    access.renderChips();

    // 첫 방문 안내 (딥링크 demo=1 이 아니면 잠시 뒤 살짝 안내 · 인트로 스플래시가 끝난 다음)
    if (!params || params.get('demo') !== '1') {
      const seen = store.get('sb.seen', '0') === '1';
      if (!seen) {
        store.set('sb.seen', '1');
        const askLicense = () => setTimeout(() => {
          if (!document.querySelector('.modal-root.open') && !license.get()) openLicense();
        }, 1300);
        if (window.SBIntro && typeof window.SBIntro.whenDone === 'function') window.SBIntro.whenDone(askLicense);
        else askLicense();
      }
    }
  }

  function openLicense() {
    const lic = license.get();
    if (lic && !lic.expired) {
      toast('이미 등록된 이용권이 있습니다: ' + lic.label, 'ok');
    }
    const msg = document.getElementById('lic-msg');
    if (msg) { msg.className = 'msg'; msg.textContent = ''; }
    const cw = document.getElementById('lic-code-wrap');
    if (cw) cw.hidden = true;
    const opts = document.getElementById('lic-options');
    if (opts) opts.hidden = false;
    const trialBtn = document.getElementById('lic-trial');
    if (trialBtn) {
      const left = trial.left();
      trialBtn.disabled = left <= 0 || !!(lic && !lic.expired);
      trialBtn.querySelector('span span:last-child').textContent =
        left > 0 ? '이 기기에서 1번, 워터마크 없이' : '이 기기의 체험이 이미 사용되었습니다';
    }
    modal.open('m-license');
  }
  SB.openLicense = openLicense;

  function openKey() {
    const input = document.getElementById('key-input');
    const modelSel = document.getElementById('key-model');
    if (input) input.value = api.getKey();
    if (modelSel) {
      // 이전 버전에서 저장한 모델명(예: gemini-3.8-flash)이 남아 있으면 목록에 없어 ''가 된다 → 자동 선택으로 정리
      const cur = api.getModel() || 'auto';
      if (cur !== 'auto') {
        const has = Array.prototype.some.call(modelSel.options, function (o) { return o.value === cur; });
        if (!has) {
          const opt = document.createElement('option');
          opt.value = cur;
          opt.textContent = cur + ' (저장됨)';
          modelSel.appendChild(opt);
        }
      }
      modelSel.value = cur;
    }
    const msg = document.getElementById('key-msg');
    if (msg) { msg.className = 'msg'; msg.textContent = ''; }
    modal.open('m-key');
  }
  SB.openKey = openKey;

  function bindLicenseModal() {
    const showCode = document.getElementById('lic-show-code');
    const wrap = document.getElementById('lic-code-wrap');
    const opts = document.getElementById('lic-options');
    const back = document.getElementById('lic-back');
    const msg = document.getElementById('lic-msg');
    const input = document.getElementById('lic-code');

    if (showCode) showCode.addEventListener('click', () => {
      if (wrap) wrap.hidden = false;
      if (opts) opts.hidden = true;
      if (input) setTimeout(() => input.focus(), 30);
    });
    if (back) back.addEventListener('click', () => {
      if (wrap) wrap.hidden = true;
      if (opts) opts.hidden = false;
    });

    const doActivate = () => {
      const v = validateCode(input ? input.value : '');
      if (!v.ok) {
        msg.className = 'msg err'; msg.textContent = v.msg;
        return;
      }
      license.activate(v);
      msg.className = 'msg ok';
      msg.textContent = v.label + ' 등록 완료! 이제 모든 기능을 쓰실 수 있습니다.';
      store.set(K.DEMO, '0');
      access.renderChips();
      toast('이용권이 등록되었습니다 · ' + v.label, 'ok', 4000);
      setTimeout(() => modal.closeAll(), 900);
    };
    const act = document.getElementById('lic-activate');
    if (act) act.addEventListener('click', doActivate);
    if (input) input.addEventListener('keydown', e => { if (e.key === 'Enter') doActivate(); });

    const trialBtn = document.getElementById('lic-trial');
    if (trialBtn) trialBtn.addEventListener('click', () => {
      if (trial.left() <= 0) { toast('이 기기의 무료 체험이 이미 사용되었습니다.', 'err'); return; }
      modal.closeAll();
      access.renderChips();
      toast('무료 체험 1회가 준비되었습니다. 아래에서 바로 만들어 보세요.', 'ok', 4000);
      showTab('shorts');
    });

    const demoBtn = document.getElementById('lic-demo');
    if (demoBtn) demoBtn.addEventListener('click', () => {
      access.setDemo(true);
      modal.closeAll();
      toast('데모 모드로 둘러봅니다. 샘플 데이터가 자동으로 채워집니다.', 'ok', 4000);
      if (SB.shorts && SB.shorts.fillSample) SB.shorts.fillSample(false);
    });
  }

  function bindKeyModal() {
    const save = document.getElementById('key-save');
    const test = document.getElementById('key-test');
    const clear = document.getElementById('key-clear');
    const input = document.getElementById('key-input');
    const modelSel = document.getElementById('key-model');
    const msg = document.getElementById('key-msg');

    if (save) save.addEventListener('click', () => {
      const v = (input.value || '').trim();
      if (!v) { msg.className = 'msg err'; msg.textContent = '키를 입력해 주세요.'; return; }
      if (!/^AIza[0-9A-Za-z_\-]{20,}$/.test(v) && v.length < 25) {
        msg.className = 'msg err'; msg.textContent = 'API 키 형식이 아닌 것 같습니다. AIza… 로 시작하는지 확인해 주세요.';
        return;
      }
      api.setKey(v);
      api.setModel(modelSel.value || 'auto');
      msg.className = 'msg ok'; msg.textContent = '저장했습니다. 이제 AI 생성이 내 키로 동작합니다.';
      access.renderChips();
      if (SB.shorts && SB.shorts.refreshKeyState) SB.shorts.refreshKeyState();
      toast('API 키를 저장했습니다.', 'ok');
      setTimeout(() => modal.closeAll(), 700);
    });

    if (test) test.addEventListener('click', async () => {
      const v = (input.value || '').trim();
      if (!v) { msg.className = 'msg err'; msg.textContent = '키를 입력해 주세요.'; return; }
      msg.className = 'msg'; msg.textContent = '';
      test.disabled = true;
      const old = test.textContent;
      test.innerHTML = '<span class="spin"></span> 확인 중';
      try {
        const r = await SB.ai.testKey(v, modelSel.value);
        msg.className = 'msg ok';
        msg.textContent = '연결 성공 · ' + r.model + ' 사용 가능';
        api.setKey(v); api.setModel(r.model);
        access.renderChips();
        if (SB.shorts && SB.shorts.refreshKeyState) SB.shorts.refreshKeyState();
      } catch (err) {
        msg.className = 'msg err';
        msg.textContent = '연결 실패: ' + (err.message || err);
      } finally {
        test.disabled = false;
        test.textContent = old;
      }
    });

    if (clear) clear.addEventListener('click', () => {
      api.clearKey();
      if (input) input.value = '';
      msg.className = 'msg ok'; msg.textContent = '키를 삭제했습니다. 이제 샘플 모드로 동작합니다.';
      access.renderChips();
      if (SB.shorts && SB.shorts.refreshKeyState) SB.shorts.refreshKeyState();
    });
  }

  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', init);
  else init();
})();
