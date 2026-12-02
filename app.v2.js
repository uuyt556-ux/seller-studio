/* ==========================================================================
   셀러부스트 AI v2.0 — app.v2.js
   DropCut 스타일 셸: 탭 · 단계형 전개 · 화면 비율/그래픽 설정 · 내 프로젝트(IndexedDB)
   PC 설치형(Electron) 감지 시 실제 디스크 용량 · 로컬 폴더 저장 · FFmpeg 변환
   ========================================================================== */
(function () {
  'use strict';
  const SB = window.SB = window.SB || {};
  const $ = function (s, r) { return (r || document).querySelector(s); };
  const $$ = function (s, r) { return Array.prototype.slice.call((r || document).querySelectorAll(s)); };

  const APP = {
    tab: 'shorts',
    desktop: !!(window.electronAPI && window.electronAPI.isDesktop),
    projects: [],
    idb: null,
    idbOk: false
  };
  SB.app = APP;

  /* ================= 탭 ================= */
  function showTab(name, opts) {
    if (['shorts', 'detail', 'cut'].indexOf(name) < 0) name = 'shorts';
    APP.tab = name;
    $$('.v2-tab').forEach(function (t) { t.setAttribute('aria-selected', String(t.dataset.tab === name)); });
    $$('.v2-panel').forEach(function (p) { p.classList.toggle('active', p.id === 'panel-' + name); });
    document.body.classList.toggle('tab-shorts', name === 'shorts');
    try { localStorage.setItem('sb.tab', name); } catch (e) {}
    if (name === 'detail' && SB.detail && SB.detail.onShow) setTimeout(function () { SB.detail.onShow(); }, 50);
    if (name === 'cut' && SB.cut && SB.cut.onShow) SB.cut.onShow();
    if (!opts || !opts.keepScroll) window.scrollTo({ top: 0, behavior: 'smooth' });
  }
  SB.showTab = showTab;

  /* ================= IndexedDB ================= */
  const DB_NAME = 'sellerboost-v2';
  const STORE = 'projects';

  function openDB() {
    return new Promise(function (resolve, reject) {
      if (!window.indexedDB) { reject(new Error('IndexedDB 없음')); return; }
      let req;
      try { req = indexedDB.open(DB_NAME, 1); } catch (e) { reject(e); return; }
      req.onupgradeneeded = function () {
        const db = req.result;
        if (!db.objectStoreNames.contains(STORE)) {
          const os = db.createObjectStore(STORE, { keyPath: 'id' });
          os.createIndex('createdAt', 'createdAt');
        }
      };
      req.onsuccess = function () { resolve(req.result); };
      req.onerror = function () { reject(req.error || new Error('DB 열기 실패')); };
      req.onblocked = function () { reject(new Error('DB 사용 중')); };
    });
  }

  function idbRun(mode, fn) {
    return openDB().then(function (db) {
      return new Promise(function (resolve, reject) {
        const tx = db.transaction(STORE, mode);
        const store = tx.objectStore(STORE);
        const out = fn(store);
        tx.oncomplete = function () { resolve(out && out.result !== undefined ? out.result : out); };
        tx.onerror = function () { reject(tx.error || new Error('DB 오류')); };
        tx.onabort = function () { reject(tx.error || new Error('DB 중단')); };
      });
    });
  }

  function idbGetAll() { return idbRun('readonly', function (s) { return s.getAll(); }); }
  function idbPut(rec) { return idbRun('readwrite', function (s) { return s.put(rec); }); }
  function idbDelete(id) { return idbRun('readwrite', function (s) { return s.delete(id); }); }
  function idbClearAll() { return idbRun('readwrite', function (s) { return s.clear(); }); }

  /* ================= 프로젝트 ================= */
  const KIND = {
    auto: { label: '✦ 자동 제작', cls: 'kind-auto' },
    detail: { label: '▤ 상세페이지', cls: 'kind-detail' },
    cut: { label: '✂️ 컷·자막', cls: 'kind-cut' }
  };

  function fmtDate(ms) {
    const d = new Date(ms);
    const h = d.getHours();
    const ap = h < 12 ? '오전' : '오후';
    const hh = h % 12 === 0 ? 12 : h % 12;
    return (d.getMonth() + 1) + '월 ' + d.getDate() + '일 ' + ap + ' ' + String(hh).padStart(2, '0') + ':' + String(d.getMinutes()).padStart(2, '0');
  }

  async function addProject(p) {
    const rec = {
      id: 'p_' + Date.now() + '_' + Math.random().toString(36).slice(2, 7),
      createdAt: Date.now(),
      trashed: false,
      trashedAt: 0,
      kind: p.kind || 'auto',
      title: p.title || '제목 없음',
      duration: p.duration || 0,
      ratio: p.ratio || '9:16',
      thumb: p.thumb || '',
      video: p.video || null,
      image: p.image || null,
      state: p.state || null,
      media: p.media || null,
      size: p.size || 0
    };
    try {
      await idbPut(rec);
      APP.idbOk = true;
    } catch (e) {
      APP.projects.unshift(rec); // 메모리 폴백
    }
    await loadProjects();
    SB.toast('내 프로젝트에 저장했습니다.', 'ok', 2200);
    return rec;
  }
  APP.addProject = addProject;

  async function loadProjects() {
    try {
      const list = await idbGetAll();
      APP.idbOk = true;
      APP.projects = (list || []).sort(function (a, b) { return b.createdAt - a.createdAt; });
    } catch (e) {
      APP.idbOk = false;
    }
    renderProjects();
    updateStorage();
  }

  function renderProjects() {
    const grid = $('#proj-grid');
    const empty = $('#proj-empty');
    if (!grid) return;
    const live = (APP.projects || []).filter(function (p) { return !p.trashed; });
    const trash = (APP.projects || []).filter(function (p) { return p.trashed; });
    const btn = $('#proj-empty-trash');
    if (btn) {
      const bytes = trash.reduce(function (a, p) { return a + (p.size || 0); }, 0);
      btn.textContent = '휴지통 비우기 (' + trash.length + '개 · ' + fmtBytes(bytes) + ')';
      btn.disabled = trash.length === 0;
    }
    if (!live.length) {
      if (empty) { empty.hidden = false; empty.textContent = '아직 만든 프로젝트가 없어요. 위에서 영상·사진을 넣고 첫 쇼츠를 만들어 보세요.'; }
      grid.innerHTML = '';
      return;
    }
    if (empty) empty.hidden = true;
    grid.innerHTML = live.map(function (p) {
      const k = KIND[p.kind] || KIND.auto;
      const thumb = p.thumb
        ? '<img src="' + p.thumb.replace(/"/g, '&quot;') + '" alt="">'
        : '<div style="width:100%;height:100%;display:grid;place-items:center;color:#4b5563;font-size:22px">' + (p.kind === 'detail' ? '▤' : p.kind === 'cut' ? '✂️' : '✦') + '</div>';
      const dur = p.duration ? SB.util.fmtTime(p.duration * 1000) : '';
      return '<button class="v2-proj" type="button" data-proj="' + p.id + '">' +
        '<span class="v2-proj-thumb">' + thumb +
        '<span class="v2-proj-badges"><span class="v2-pb done">완성</span><span class="v2-pb ' + k.cls + '">' + k.label + '</span></span>' +
        '</span>' +
        '<span class="v2-proj-body"><b>' + SB.util.esc(p.title) + '</b>' +
        '<span>' + fmtDate(p.createdAt) + (dur ? ' · ' + dur : '') + '</span></span>' +
        '</button>';
    }).join('');
    $$('#proj-grid [data-proj]').forEach(function (b) {
      b.addEventListener('click', function () { openSheet(b.dataset.proj); });
    });
  }

  function fmtBytes(b) {
    if (!b) return '0MB';
    if (b > 1073741824) return (b / 1073741824).toFixed(1) + 'GB';
    return Math.max(1, Math.round(b / 1048576)) + 'MB';
  }

  async function updateStorage() {
    const el = $('#proj-storage');
    if (!el) return;
    let txt = '남은 저장 공간 계산 중…';
    if (APP.desktop && window.electronAPI.getDiskSpace) {
      try {
        const d = await window.electronAPI.getDiskSpace();
        if (d && typeof d.free === 'number') txt = 'PC 남은 공간 ' + fmtBytes(d.free);
      } catch (e) {}
    } else if (navigator.storage && navigator.storage.estimate) {
      try {
        const e = await navigator.storage.estimate();
        const free = Math.max(0, (e.quota || 0) - (e.usage || 0));
        txt = '남은 저장 공간 ' + fmtBytes(free);
      } catch (e) {}
    }
    el.textContent = txt;
  }
  APP.updateStorage = updateStorage;

  /* ---------- 프로젝트 시트 ---------- */
  function openSheet(id) {
    const p = (APP.projects || []).filter(function (x) { return x.id === id; })[0];
    if (!p) return;
    const sheet = $('#proj-sheet');
    if (!sheet) return;
    sheet.dataset.id = id;
    const k = KIND[p.kind] || KIND.auto;
    $('#ps-title').textContent = p.title;
    $('#ps-meta').textContent = k.label.replace(/[✦▤✂️]/g, '').trim() + ' · ' + fmtDate(p.createdAt) + (p.duration ? ' · ' + SB.util.fmtTime(p.duration * 1000) : '') + (p.size ? ' · ' + fmtBytes(p.size) : '');
    sheet.classList.add('open');
  }

  function closeSheet() {
    const sheet = $('#proj-sheet');
    if (sheet) { sheet.classList.remove('open'); sheet.dataset.id = ''; }
  }

  async function sheetOpenProject() {
    const id = $('#proj-sheet').dataset.id;
    const p = (APP.projects || []).filter(function (x) { return x.id === id; })[0];
    if (!p) return;
    closeSheet();
    if (p.kind === 'detail' && SB.detail && SB.detail.loadProject) {
      showTab('detail');
      setTimeout(function () { SB.detail.loadProject(p); }, 60);
      return;
    }
    if (p.kind === 'cut' && SB.cut && SB.cut.loadProject) {
      showTab('cut');
      setTimeout(function () { SB.cut.loadProject(p); }, 60);
      return;
    }
    if (SB.shorts && SB.shorts.loadProject) {
      showTab('shorts');
      setTimeout(function () { SB.shorts.loadProject(p); }, 60);
    }
  }

  function sheetDownload() {
    const id = $('#proj-sheet').dataset.id;
    const p = (APP.projects || []).filter(function (x) { return x.id === id; })[0];
    if (!p) return;
    const base = SB.util.safeName(p.title, 'sellerboost');
    if (p.kind === 'detail') {
      const done = function () { if (SB.detail && SB.detail.downloadPng) SB.detail.downloadPng(); };
      if (SB.detail && SB.detail.loadProject) { SB.detail.loadProject(p); setTimeout(done, 500); }
      return;
    }
    if (p.video) {
      const ext = (p.video.type || '').indexOf('mp4') >= 0 ? 'mp4' : 'webm';
      SB.util.download(p.video, base + '.' + ext);
    } else if (p.image) {
      const a = document.createElement('a');
      a.href = p.image; a.download = base + '.png';
      document.body.appendChild(a); a.click(); a.remove();
    } else {
      SB.toast('이 프로젝트에는 내려받을 파일이 없습니다. 다시 열어 생성해 주세요.', 'err');
    }
  }

  async function sheetTrash() {
    const id = $('#proj-sheet').dataset.id;
    const p = (APP.projects || []).filter(function (x) { return x.id === id; })[0];
    if (!p) return;
    p.trashed = true; p.trashedAt = Date.now();
    try { await idbPut(p); } catch (e) {}
    closeSheet();
    renderProjects();
    updateStorage();
    SB.toast('휴지통으로 옮겼습니다.', 'ok');
  }

  async function emptyTrash() {
    const trash = (APP.projects || []).filter(function (p) { return p.trashed; });
    if (!trash.length) return;
    for (const p of trash) {
      try { await idbDelete(p.id); } catch (e) {}
      APP.projects = APP.projects.filter(function (x) { return x.id !== p.id; });
    }
    renderProjects();
    updateStorage();
    SB.toast('휴지통을 비웠습니다 · ' + trash.length + '개', 'ok');
  }

  /* ================= 단계형 전개 ================= */
  function revealSteps(scroll) {
    const steps = $('#s-steps');
    const prev = $('#s-preview-wrap');
    const work = $('#s-work');
    if (steps && steps.hidden) {
      steps.hidden = false;
      if (work) work.classList.add('two');
    }
    if (prev && prev.hidden) prev.hidden = false;
    if (scroll) {
      const target = steps;
      if (target) {
        const y = target.getBoundingClientRect().top + window.scrollY - 78;
        window.scrollTo({ top: Math.max(0, y), behavior: 'smooth' });
      }
    }
  }
  APP.revealSteps = revealSteps;

  document.addEventListener('sb:media', function (e) {
    const n = (e.detail && e.detail.count) || 0;
    if (n > 0) revealSteps(e.detail && e.detail.scroll !== false);
  });

  /* ================= 화면 비율 · 그래픽 ================= */
  function bindRatio() {
    const box = $('#s-ratio');
    if (!box) return;
    const cur = (function () { try { return localStorage.getItem('sb.ratio') || '9:16'; } catch (e) { return '9:16'; } })();
    $$('button', box).forEach(function (b) {
      b.classList.toggle('on', b.dataset.ratio === cur);
      b.addEventListener('click', function () {
        $$('button', box).forEach(function (x) { x.classList.toggle('on', x === b); });
        if (SB.shorts && SB.shorts.setRatio) SB.shorts.setRatio(b.dataset.ratio);
        SB.toast('화면 비율 ' + b.dataset.ratio, 'ok', 1500);
      });
    });
    if (SB.shorts && SB.shorts.setRatio) SB.shorts.setRatio(cur, true);
  }

  function bindCaptionStyle() {
    const box = $('#s-captionstyle');
    if (!box) return;
    const cur = (function () { try { return localStorage.getItem('sb.captionStyle') || 'pro'; } catch (e) { return 'pro'; } })();
    $$('button', box).forEach(function (b) {
      b.classList.toggle('on', b.dataset.style === cur);
      b.addEventListener('click', function () {
        $$('button', box).forEach(function (x) { x.classList.toggle('on', x === b); });
        if (SB.shorts && SB.shorts.setCaptionStyle) SB.shorts.setCaptionStyle(b.dataset.style);
      });
    });
    if (SB.shorts && SB.shorts.setCaptionStyle) SB.shorts.setCaptionStyle(cur, true);
  }

  /* ================= 헤더 · 모달 ================= */
  function bindHeader() {
    $$('.v2-tab').forEach(function (t) {
      t.addEventListener('click', function () { showTab(t.dataset.tab); });
    });
    const pb = $('#btn-promptbook');
    if (pb) pb.addEventListener('click', function () {
      SB.modal.open('m-promptbook');
      if (SB.promptbook && SB.promptbook.renderMissions) {
        try { SB.promptbook.renderMissions(); } catch (e) {}
      }
    });
    const set = $('#btn-settings');
    if (set) set.addEventListener('click', function () { openSettings(); });
    const guide = $('#btn-guide');
    if (guide) guide.addEventListener('click', function () { SB.modal.open('m-guide'); });

    // 설정 모달 안의 이용권 / 설치형 안내
    const lic = $('#set-license');
    if (lic) lic.addEventListener('click', function () { SB.openLicense(); });
    const pf = $('#set-open-folder');
    if (pf) pf.addEventListener('click', function () {
      if (window.electronAPI && window.electronAPI.openProjectsFolder) {
        window.electronAPI.openProjectsFolder();
        SB.toast('PC의 Documents/SellerBoostAI/Projects 폴더를 열었습니다.', 'ok', 3000);
      } else {
        SB.toast('PC 설치형에서만 폴더를 열 수 있습니다. 웹에서는 내 프로젝트에 저장됩니다.', 'err', 4000);
      }
    });
    /* 상세페이지 → 쇼츠 연동 : 상품 정보를 쇼츠 원고 칸으로 넘긴다 */
    const dts = $('#d-to-shorts');
    if (dts) dts.addEventListener('click', function () {
      const name = ($('#d-name') || {}).value || '';
      if (!name) { SB.toast('상세페이지 상품명을 먼저 입력해 주세요.', 'err'); return; }
      const feats = ($('#d-features') || {}).value || '';
      const price = String(($('#d-price') || {}).value || '').replace(/[^\d]/g, '');
      const origin = String(($('#d-origin') || {}).value || '').replace(/[^\d]/g, '');
      const brandEl = $('#d-brand');
      const pts = [];
      feats.split(/\n|\/|·/).forEach(function (x) { const t = x.trim(); if (t) pts.push(t); });
      if (price) pts.push((origin ? '정가 ' + Number(origin).toLocaleString('ko-KR') + '원 → ' : '') + '판매가 ' + Number(price).toLocaleString('ko-KR') + '원');
      const sn = $('#s-name'); const sp = $('#s-points'); const sb = $('#s-brand');
      if (sn) sn.value = name;
      if (sp) sp.value = pts.join('\n');
      if (sb && brandEl && brandEl.value) sb.value = brandEl.value;
      showTab('shorts');
      SB.toast('상세페이지 내용을 쇼츠 원고 칸에 넣었습니다. 사진·영상을 넣고 [AI 원고 3안]을 눌러 주세요.', 'ok', 5000);
    });

    const dc = $('#set-download-app');
    if (dc) dc.addEventListener('click', function () {
      SB.toast('윈도우 설치형은 GitHub Releases에서 내려받을 수 있습니다.', 'ok', 4000);
    });
  }

  function openSettings() {
    if (SB.openKey) SB.openKey();
    // 설정 모달의 저장 공간 표시 갱신
    const box = $('#set-storage');
    if (!box) return;
    box.textContent = '계산 중…';
    (async function () {
      let used = 0, quota = 0;
      if (navigator.storage && navigator.storage.estimate) {
        try { const e = await navigator.storage.estimate(); used = e.usage || 0; quota = e.quota || 0; } catch (e) {}
      }
      let line = '내 프로젝트 ' + (APP.projects || []).filter(function (p) { return !p.trashed; }).length + '개 · ';
      if (APP.desktop && window.electronAPI.getDiskSpace) {
        try {
          const d = await window.electronAPI.getDiskSpace();
          line += 'PC 저장 공간 ' + fmtBytes(d.free) + ' 남음';
          box.textContent = line;
          return;
        } catch (e) {}
      }
      line += (APP.idbOk ? '브라우저 저장소 ' : '임시 저장 ') + fmtBytes(used) + ' 사용 / ' + fmtBytes(quota) + ' 가능';
      box.textContent = line;
    })();
  }
  APP.openSettings = openSettings;

  /* ================= 렌더 완료 → 프로젝트 저장 ================= */
  document.addEventListener('sb:render-done', async function (e) {
    const d = e.detail || {};
    if (!d.blob) return;
    let media = null;
    try { media = (SB.shorts && SB.shorts.snapshot) ? await SB.shorts.snapshot() : null; } catch (err) { media = null; }
    const rec = await addProject({
      kind: 'auto',
      title: d.title || '쇼츠',
      duration: d.duration || 0,
      ratio: d.ratio || '9:16',
      thumb: d.thumb || '',
      video: d.blob,
      state: d.state || null,
      media: media,
      size: d.blob.size || 0
    });
    if (APP.desktop && window.electronAPI && window.electronAPI.saveProjectFile) {
      try {
        const buf = await d.blob.arrayBuffer();
        const ext = (d.blob.type || '').indexOf('mp4') >= 0 ? 'mp4' : 'webm';
        const r = await window.electronAPI.saveProjectFile({
          name: SB.util.safeName(d.title, 'shorts') + '_' + (d.ratio || '9x16').replace(':', 'x'),
          ext: ext,
          data: buf
        });
        if (r && r.ok) SB.toast('PC 폴더에도 저장했습니다 · ' + r.path, 'ok', 4200);
        if (r && r.ok && window.electronAPI.convertToMp4 && ext === 'webm') {
          const mp4 = await window.electronAPI.convertToMp4({ src: r.path });
          if (mp4 && mp4.ok) SB.toast('FFmpeg로 MP4 변환 완료 · ' + mp4.path, 'ok', 4600);
        }
      } catch (err) {}
    }
    if (APP.desktop && window.electronAPI && window.electronAPI.saveProjectRecord) {
      try { window.electronAPI.saveProjectRecord({ id: rec.id, title: rec.title, kind: rec.kind, createdAt: rec.createdAt, duration: rec.duration }); } catch (e) {}
    }
  });

  document.addEventListener('sb:detail-done', async function (e) {
    const d = e.detail || {};
    await addProject({
      kind: 'detail',
      title: d.title || '상세페이지',
      thumb: d.thumb || '',
      image: d.image || null,
      state: d.state || null,
      size: d.size || 0
    });
  });

  document.addEventListener('sb:cut-done', async function (e) {
    const d = e.detail || {};
    if (!d.blob) return;
    const rec = await addProject({
      kind: 'cut',
      title: d.title || '컷 편집',
      duration: d.duration || 0,
      ratio: d.ratio || '9:16',
      thumb: d.thumb || '',
      video: d.blob,
      state: d.state || null,
      size: d.blob.size || 0
    });
    if (APP.desktop && window.electronAPI && window.electronAPI.saveProjectFile) {
      try {
        const buf = await d.blob.arrayBuffer();
        const ext = (d.blob.type || '').indexOf('mp4') >= 0 ? 'mp4' : 'webm';
        await window.electronAPI.saveProjectFile({ name: SB.util.safeName(d.title, 'cut') + '_컷편집', ext: ext, data: buf });
      } catch (err) {}
    }
  });

  /* ================= 초기화 ================= */
  function init() {
    bindHeader();
    bindRatio();
    bindCaptionStyle();

    const btns = { open: $('#ps-open'), dl: $('#ps-download'), trash: $('#ps-trash') };
    if (btns.open) btns.open.addEventListener('click', sheetOpenProject);
    if (btns.dl) btns.dl.addEventListener('click', sheetDownload);
    if (btns.trash) btns.trash.addEventListener('click', sheetTrash);
    const bd = $('#ps-close');
    if (bd) bd.addEventListener('click', closeSheet);
    const et = $('#proj-empty-trash');
    if (et) et.addEventListener('click', emptyTrash);

    if (APP.desktop) {
      document.body.classList.add('is-desktop');
      const b = $('#set-desktop-badge');
      if (b) { b.hidden = false; }
    }

    loadProjects();

    const last = (function () { try { return localStorage.getItem('sb.tab'); } catch (e) { return 'shorts'; } })();
    showTab(last === 'detail' || last === 'cut' ? last : 'shorts', { keepScroll: true });

    // 첫 진입: 이용권이 없으면 헤더 배지에 무료 체험 안내만 (모달 자동 표시 없음)
    if (SB.access) SB.access.renderChips();

    // 헤더 배지 클릭 → 이용권
    const badge = $('#chip-license');
    if (badge) badge.addEventListener('click', function () { SB.openLicense(); });
  }

  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', init);
  else init();
})();
