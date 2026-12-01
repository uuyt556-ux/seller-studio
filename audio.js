/* =========================================================================
   셀러부스트 AI — audio.js  v1.4
   모듈 C : 배경음악 30곡 실시간 신디사이저 + 성우 목소리 10종 + 말하기 속도
   -------------------------------------------------------------------------
   v1.4에서 BGM 엔진을 통째로 다시 만들었다.
   · 게임음악처럼 들리던 원인(사각파 아르페지오 · 단음 멜로디 · 깡통 벨)을 없앴다.
   · 로즈 전기피아노(FM), 필터 패드, 카플러스-스트롱 현(기타/가야금), 808·딥하우스 킥,
     노이즈 버스트 스네어/하이햇/셰이커, 스테레오 컨볼루션 리버브, 핑퐁 딜레이,
     스윙·휴머나이즈·섹션 구성(인트로→벌스→훅→브레이크)으로 실제 상업 BGM처럼 만든다.
   · 곡은 16분음표 그리드 + 마디 단위 스케줄링. 렌더링 시 MediaStreamAudioDestinationNode로
     .webm에 오디오가 함께 녹음된다. 저작권·CORS·외부 URL 없음.
   ========================================================================= */
(function () {
  'use strict';
  const SB = window.SB = window.SB || {};

  /* =====================================================================
     0) 유틸
     ===================================================================== */
  function mulberry32(a) {
    return function () {
      a |= 0; a = a + 0x6D2B79F5 | 0;
      let t = Math.imul(a ^ a >>> 15, 1 | a);
      t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t;
      return ((t ^ t >>> 14) >>> 0) / 4294967296;
    };
  }
  function hashStr(s) {
    let h = 2166136261;
    for (let i = 0; i < String(s).length; i++) { h ^= String(s).charCodeAt(i); h = Math.imul(h, 16777619); }
    return h >>> 0;
  }
  function midi(n) { return 440 * Math.pow(2, (n - 69) / 12); }
  function clamp(v, a, b) { return Math.min(b, Math.max(a, v)); }

  /* =====================================================================
     1) 배경음악 30곡 — 5 카테고리 × 6곡
        style : 엔진이 쓰는 편곡 프리셋
        prog  : 마디별 코드(근음 기준 반음 오프셋). 7th·9th를 기본으로 쓴다.
     ===================================================================== */
  function mk(o) {
    const base = {
      bpm: 100, root: 57, minor: true, style: 'lofi', swing: 0.1, gain: 1,
      prog: [[0, 3, 7, 10], [5, 8, 12, 15], [8, 12, 15, 19], [3, 7, 10, 14]],
      sections: ['verse', 'hook', 'verse', 'break', 'hook', 'verse'],
      texture: 'none', keys: 'rhodes', lead: 'pluck', bass: 'sub',
      density: 1, tags: ''
    };
    for (const k in o) base[k] = o[k];
    return base;
  }

  const TRACKS = [
    /* ---------- 1. 릴스 훅 · 트렌디 (trap / pop hook) ---------- */
    mk({ id: 'm01', name: '트렌디 훅', cat: 'hook', tag: '릴스·쇼츠 대표', bpm: 142, root: 56, style: 'trap', texture: 'tape',
      prog: [[0, 3, 7, 10], [8, 12, 15, 19], [5, 8, 12, 15], [3, 7, 10, 14]], lead: 'bell', keys: 'rhodes' }),
    mk({ id: 'm02', name: '바이럴 드롭', cat: 'hook', tag: '드롭·임팩트', bpm: 150, root: 53, style: 'trap', texture: 'none',
      prog: [[0, 3, 7, 10], [10, 14, 17, 21], [8, 12, 15, 19], [5, 8, 12, 15]], lead: 'pluck', keys: 'pad' }),
    mk({ id: 'm03', name: '쇼츠 텐션', cat: 'hook', tag: '빠른 전개', bpm: 136, root: 58, style: 'trap', texture: 'tape',
      prog: [[0, 5, 9, 12], [3, 7, 10, 14], [5, 9, 12, 16], [0, 4, 7, 11]], minor: false, lead: 'bell' }),
    mk({ id: 'm04', name: '808 슬라이드', cat: 'hook', tag: '저음·묵직', bpm: 128, root: 51, style: 'trap', texture: 'none',
      prog: [[0, 3, 7, 10], [0, 3, 7, 10], [5, 8, 12, 15], [3, 7, 10, 13]], lead: 'pluck', keys: 'pad' }),
    mk({ id: 'm05', name: '팝 훅', cat: 'hook', tag: '밝은 후킹', bpm: 124, root: 60, style: 'trap', minor: false, texture: 'none',
      prog: [[0, 4, 7, 11], [9, 12, 16, 19], [5, 9, 12, 16], [7, 11, 14, 17]], lead: 'bell', keys: 'piano' }),
    mk({ id: 'm06', name: '빠른 컷', cat: 'hook', tag: '편집·전환', bpm: 156, root: 55, style: 'trap', texture: 'tape',
      prog: [[0, 3, 7, 10], [3, 6, 10, 13], [5, 8, 12, 15], [7, 10, 14, 17]], lead: 'pluck' }),

    /* ---------- 2. 로파이 · 감성 (lofi hiphop) ---------- */
    mk({ id: 'm07', name: '로파이 카페', cat: 'lofi', tag: '따뜻한 로즈', bpm: 84, root: 53, style: 'lofi', swing: 0.18, texture: 'vinyl',
      prog: [[0, 3, 7, 10], [8, 12, 15, 18], [5, 8, 12, 15], [3, 7, 10, 14]], keys: 'rhodes', lead: 'piano', sections: ['verse', 'hook', 'verse', 'break', 'hook', 'verse'] }),
    mk({ id: 'm08', name: '비 오는 오후', cat: 'lofi', tag: '로파이+비', bpm: 76, root: 55, style: 'lofi', swing: 0.2, texture: 'rain',
      prog: [[0, 4, 7, 11], [5, 9, 12, 16], [7, 11, 14, 18], [2, 5, 9, 14]], minor: false, keys: 'piano', lead: 'rhodes' }),
    mk({ id: 'm09', name: '빈티지 테이프', cat: 'lofi', tag: '테이프 질감', bpm: 88, root: 50, style: 'lofi', swing: 0.16, texture: 'tape',
      prog: [[0, 3, 7, 11], [5, 8, 12, 15], [3, 7, 10, 14], [0, 3, 7, 10]], keys: 'rhodes', lead: 'pluck' }),
    mk({ id: 'm10', name: '새벽 감성', cat: 'lofi', tag: '잔잔·새벽', bpm: 72, root: 57, style: 'lofi', swing: 0.14, texture: 'vinyl',
      prog: [[0, 4, 7, 11], [8, 12, 15, 19], [3, 7, 10, 14], [5, 9, 12, 16]], minor: false, keys: 'piano', lead: 'rhodes', density: 0.8 }),
    mk({ id: 'm11', name: '포근한 루프', cat: 'lofi', tag: '살림·요리', bpm: 92, root: 60, style: 'lofi', swing: 0.15, texture: 'vinyl',
      prog: [[0, 4, 7, 11], [5, 9, 12, 16], [2, 5, 9, 12], [7, 11, 14, 18]], minor: false, keys: 'rhodes', lead: 'pluck' }),
    mk({ id: 'm12', name: '잔잔한 피아노', cat: 'lofi', tag: '감정·여운', bpm: 68, root: 58, style: 'lofi', swing: 0.1, texture: 'none',
      prog: [[0, 4, 7, 11], [7, 11, 14, 18], [9, 12, 16, 19], [5, 9, 12, 16]], minor: false, keys: 'piano', lead: 'piano', density: 0.7 }),

    /* ---------- 3. 딥하우스 · 펑키 (house / disco) ---------- */
    mk({ id: 'm13', name: '딥하우스 그루브', cat: 'house', tag: '4온더플로어', bpm: 122, root: 53, style: 'house', swing: 0.04, texture: 'none',
      prog: [[0, 3, 7, 10], [5, 8, 12, 15], [8, 12, 15, 19], [3, 7, 10, 14]], keys: 'pad', lead: 'pluck' }),
    mk({ id: 'm14', name: '나이트 드라이브', cat: 'house', tag: '야간·몰입', bpm: 118, root: 50, style: 'house', swing: 0.03, texture: 'none',
      prog: [[0, 3, 7, 10], [10, 14, 17, 21], [8, 12, 15, 19], [5, 8, 12, 15]], keys: 'pad', lead: 'pluck' }),
    mk({ id: 'm15', name: '펑키 클럽', cat: 'house', tag: '펑키·신남', bpm: 114, root: 55, style: 'funk', swing: 0.1, texture: 'none',
      prog: [[0, 3, 7, 10], [0, 3, 7, 10], [5, 8, 12, 15], [3, 7, 10, 14]], keys: 'rhodes', lead: 'brass' }),
    mk({ id: 'm16', name: '디스코 루프', cat: 'house', tag: '디스코·경쾌', bpm: 120, root: 57, style: 'funk', swing: 0.06, texture: 'none',
      prog: [[0, 4, 7, 11], [5, 9, 12, 16], [7, 11, 14, 18], [2, 5, 9, 12]], minor: false, keys: 'rhodes', lead: 'brass' }),
    mk({ id: 'm17', name: '아프로 비트', cat: 'house', tag: '아프로·리듬', bpm: 108, root: 52, style: 'house', swing: 0.08, texture: 'none',
      prog: [[0, 5, 9, 12], [5, 8, 12, 15], [0, 5, 9, 12], [3, 7, 10, 14]], keys: 'pad', lead: 'pluck' }),
    mk({ id: 'm18', name: '업리프팅 하우스', cat: 'house', tag: '밝은 상승', bpm: 126, root: 59, style: 'house', minor: false, swing: 0.03, texture: 'none',
      prog: [[0, 4, 7, 11], [9, 12, 16, 19], [7, 11, 14, 18], [5, 9, 12, 16]], keys: 'pad', lead: 'pluck' }),

    /* ---------- 4. 시티팝 · 어쿠스틱 (city pop / acoustic) ---------- */
    mk({ id: 'm19', name: '시티팝 나이트', cat: 'city', tag: '시티팝', bpm: 106, root: 54, style: 'citypop', swing: 0.05, texture: 'none',
      prog: [[0, 4, 7, 11], [9, 12, 16, 19], [5, 9, 12, 16], [7, 11, 14, 18]], minor: false, keys: 'rhodes', lead: 'brass' }),
    mk({ id: 'm20', name: '선셋 드라이브', cat: 'city', tag: '노을·드라이브', bpm: 100, root: 52, style: 'citypop', swing: 0.05, texture: 'none',
      prog: [[0, 3, 7, 10], [8, 12, 15, 19], [5, 8, 12, 15], [3, 7, 10, 14]], keys: 'rhodes', lead: 'pluck' }),
    mk({ id: 'm21', name: '어쿠스틱 산책', cat: 'city', tag: '기타·맑은', bpm: 96, root: 55, style: 'acoustic', minor: false, swing: 0.06, texture: 'none',
      prog: [[0, 4, 7, 11], [7, 11, 14, 18], [9, 12, 16, 19], [5, 9, 12, 16]], keys: 'guitar', lead: 'guitar' }),
    mk({ id: 'm22', name: '우쿨렐레 햇살', cat: 'city', tag: '가볍·햇살', bpm: 104, root: 58, style: 'acoustic', minor: false, swing: 0.08, texture: 'none',
      prog: [[0, 4, 7, 11], [5, 9, 12, 16], [0, 4, 7, 11], [7, 11, 14, 18]], keys: 'guitar', lead: 'pluck' }),
    mk({ id: 'm23', name: '감성 피아노', cat: 'city', tag: '스토리·감동', bpm: 74, root: 53, style: 'acoustic', minor: false, swing: 0.04, texture: 'none',
      prog: [[0, 4, 7, 11], [5, 9, 12, 16], [3, 7, 10, 15], [0, 4, 7, 11]], keys: 'piano', lead: 'piano', density: 0.75 }),
    mk({ id: 'm24', name: '브랜드 필름', cat: 'city', tag: '고급·브랜드', bpm: 80, root: 50, style: 'cinematic', swing: 0, texture: 'none',
      prog: [[0, 7, 12, 15], [5, 8, 12, 17], [3, 7, 10, 15], [0, 7, 12, 19]], keys: 'pad', lead: 'strings' }),

    /* ---------- 5. 계절 · 푸드 ---------- */
    mk({ id: 'm25', name: '봄 산들바람', cat: 'season', tag: '봄·산뜻', bpm: 98, root: 60, style: 'acoustic', minor: false, swing: 0.09, texture: 'birds',
      prog: [[0, 4, 7, 11], [5, 9, 12, 16], [7, 11, 14, 18], [2, 5, 9, 12]], keys: 'guitar', lead: 'bell' }),
    mk({ id: 'm26', name: '여름 파도', cat: 'season', tag: '여름·청량', bpm: 112, root: 57, style: 'house', minor: false, swing: 0.05, texture: 'wave',
      prog: [[0, 4, 7, 11], [7, 11, 14, 18], [5, 9, 12, 16], [9, 12, 16, 19]], keys: 'pad', lead: 'pluck' }),
    mk({ id: 'm27', name: '가을 수확', cat: 'season', tag: '가을·풍요', bpm: 94, root: 55, style: 'acoustic', minor: false, swing: 0.08, texture: 'none',
      prog: [[0, 4, 7, 11], [5, 9, 12, 15], [7, 11, 14, 18], [0, 4, 7, 12]], keys: 'guitar', lead: 'rhodes' }),
    mk({ id: 'm28', name: '겨울 난롯가', cat: 'season', tag: '겨울·포근', bpm: 70, root: 53, style: 'lofi', minor: false, swing: 0.12, texture: 'vinyl',
      prog: [[0, 4, 7, 11], [8, 12, 15, 19], [5, 9, 12, 16], [3, 7, 10, 14]], keys: 'piano', lead: 'rhodes' }),
    mk({ id: 'm29', name: '명절 한마당', cat: 'season', tag: '명절·가야금', bpm: 116, root: 62, style: 'gugak', swing: 0.06, texture: 'none',
      prog: [[0, 5, 9, 12], [0, 5, 9, 12], [3, 7, 10, 15], [0, 5, 7, 12]], minor: false, keys: 'gayageum', lead: 'gayageum' }),
    mk({ id: 'm30', name: '제철 식탁', cat: 'season', tag: '요리·제철', bpm: 102, root: 59, style: 'acoustic', minor: false, swing: 0.1, texture: 'none',
      prog: [[0, 4, 7, 11], [2, 5, 9, 12], [5, 9, 12, 16], [7, 11, 14, 18]], keys: 'guitar', lead: 'pluck' })
  ];

  const CATS = [
    { id: 'all', label: '전체 30' },
    { id: 'hook', label: '🔥 릴스 훅' },
    { id: 'lofi', label: '☕ 로파이·감성' },
    { id: 'house', label: '⚡ 딥하우스·펑키' },
    { id: 'city', label: '🌆 시티팝·어쿠스틱' },
    { id: 'season', label: '🍊 계절·푸드' }
  ];

  function findTrack(id) {
    for (let i = 0; i < TRACKS.length; i++) if (TRACKS[i].id === id) return TRACKS[i];
    return TRACKS[0];
  }

  /* =====================================================================
     2) 오디오 그래프
     ===================================================================== */
  const A = {
    ctx: null, master: null, hp: null, air: null, glue: null, limit: null,
    drums: null, music: null, duck: null, revIn: null, rev: null, revOut: null,
    dlyIn: null, dlyOut: null, volume: 0.6, playing: null, recDest: null,
    noise: null, lastId: '', offline: false
  };

  function AC() { return window.AudioContext || window.webkitAudioContext; }

  function noiseBuffer(ctx) {
    if (A.noise && A.noise.sampleRate === ctx.sampleRate) return A.noise;
    const len = Math.floor(ctx.sampleRate * 2);
    const buf = ctx.createBuffer(2, len, ctx.sampleRate);
    for (let ch = 0; ch < 2; ch++) {
      const d = buf.getChannelData(ch);
      let last = 0;
      for (let i = 0; i < len; i++) {
        const w = Math.random() * 2 - 1;
        last = 0.86 * last + 0.14 * w;        // 살짝 부드러운 노이즈(거친 디지털 감 줄임)
        d[i] = last * 1.6;
      }
    }
    A.noise = buf;
    return buf;
  }

  function makeCurve(k) {
    const n = 1024, c = new Float32Array(n);
    for (let i = 0; i < n; i++) {
      const x = (i * 2) / (n - 1) - 1;
      c[i] = Math.tanh(k * x) / Math.tanh(k);
    }
    return c;
  }

  function buildIR(ctx) {
    const sec = 2.4, len = Math.floor(ctx.sampleRate * sec);
    const ir = ctx.createBuffer(2, len, ctx.sampleRate);
    for (let ch = 0; ch < 2; ch++) {
      const d = ir.getChannelData(ch);
      for (let i = 0; i < len; i++) {
        const t = i / len;
        // 앞부분은 살짝 비켜 두고(프리딜레이) 지수 감쇠 + 고역 감쇠
        const pre = i < ctx.sampleRate * 0.012 ? 0 : 1;
        const decay = Math.pow(1 - t, 2.6);
        d[i] = pre * (Math.random() * 2 - 1) * decay * (ch === 0 ? 1 : 0.94);
      }
    }
    return ir;
  }

  function buildGraph(ctx) {
    A.ctx = ctx;
    A.master = ctx.createGain(); A.master.gain.value = A.volume;

    A.hp = ctx.createBiquadFilter(); A.hp.type = 'highpass'; A.hp.frequency.value = 34; A.hp.Q.value = 0.6;
    A.air = ctx.createBiquadFilter(); A.air.type = 'highshelf'; A.air.frequency.value = 7600; A.air.gain.value = 2.2;
    A.glue = ctx.createDynamicsCompressor();
    A.glue.threshold.value = -20; A.glue.knee.value = 22; A.glue.ratio.value = 2.6;
    A.glue.attack.value = 0.008; A.glue.release.value = 0.24;
    A.limit = ctx.createDynamicsCompressor();
    A.limit.threshold.value = -2.5; A.limit.knee.value = 0; A.limit.ratio.value = 16;
    A.limit.attack.value = 0.0015; A.limit.release.value = 0.1;

    A.master.connect(A.hp); A.hp.connect(A.air); A.air.connect(A.glue);
    A.glue.connect(A.limit); A.limit.connect(ctx.destination);

    // 드럼 버스 (살짝 새츄레이션)
    A.drums = ctx.createGain(); A.drums.gain.value = 0.85;
    const shaper = ctx.createWaveShaper(); shaper.curve = makeCurve(1.35); shaper.oversample = '2x';
    A.drums.connect(shaper); shaper.connect(A.master);

    // 음악 버스 (패드·키는 사이드체인 덕킹을 거친다)
    A.duck = ctx.createGain(); A.duck.gain.value = 1;
    A.music = ctx.createGain(); A.music.gain.value = 0.9;
    A.music.connect(A.duck); A.duck.connect(A.master);

    // 스테레오 컨볼루션 리버브
    A.revIn = ctx.createGain(); A.revIn.gain.value = 1;
    A.rev = ctx.createConvolver(); A.rev.buffer = buildIR(ctx);
    const revHp = ctx.createBiquadFilter(); revHp.type = 'highpass'; revHp.frequency.value = 220;
    A.revOut = ctx.createGain(); A.revOut.gain.value = 0.62;
    A.revIn.connect(A.rev); A.rev.connect(revHp); revHp.connect(A.revOut); A.revOut.connect(A.master);

    // 핑퐁 딜레이
    A.dlyIn = ctx.createGain(); A.dlyIn.gain.value = 1;
    const dL = ctx.createDelay(2), dR = ctx.createDelay(2);
    dL.delayTime.value = 0.24; dR.delayTime.value = 0.16;
    const fbL = ctx.createGain(), fbR = ctx.createGain();
    fbL.gain.value = 0.3; fbR.gain.value = 0.3;
    const dlpHp = ctx.createBiquadFilter(); dlpHp.type = 'highpass'; dlpHp.frequency.value = 420;
    const panL = ctx.createStereoPanner(), panR = ctx.createStereoPanner();
    panL.pan.value = -0.55; panR.pan.value = 0.55;
    A.dlyOut = ctx.createGain(); A.dlyOut.gain.value = 0.28;
    A.dlyIn.connect(dlpHp); dlpHp.connect(dL); dL.connect(panL); dL.connect(fbL); fbL.connect(dR);
    dR.connect(panR); dR.connect(fbR); fbR.connect(dL);
    panL.connect(A.dlyOut); panR.connect(A.dlyOut); A.dlyOut.connect(A.master);
  }

  function ensureCtx() {
    if (A.offline) return A.ctx;
    const Ctor = AC();
    if (!Ctor) return null;
    if (!A.ctx) {
      try { A.ctx = new Ctor(); } catch (e) { return null; }
      buildGraph(A.ctx);
      if (A.ctx.state === 'suspended') { try { A.ctx.resume(); } catch (e) {} }
      const boot = A.ctx;
      if (!boot.__sbBooted) {
        boot.__sbBooted = true;
        boot.addEventListener && boot.addEventListener('statechange', function () {
          if (boot.state === 'suspended') { try { boot.resume(); } catch (e) {} }
        });
      }
      return A.ctx;
    }
    if (A.ctx.state === 'suspended') { try { A.ctx.resume(); } catch (e) {} }
    return A.ctx;
  }

  function send(node, revAmt, dlyAmt) {
    if (revAmt && A.revIn) { const g = A.ctx.createGain(); g.gain.value = revAmt; node.connect(g); g.connect(A.revIn); }
    if (dlyAmt && A.dlyIn) { const g = A.ctx.createGain(); g.gain.value = dlyAmt; node.connect(g); g.connect(A.dlyIn); }
  }

  /* ---------- 카플러스-스트롱 현 버퍼 (한 번 계산해 재사용) ---------- */
  const PLUCK = { cache: Object.create(null), order: [] };
  function pluckBuffer(freq, seconds, decay, bright) {
    const sr = 22050;
    const key = Math.round(freq * 8) + '|' + Math.round(seconds * 10) + '|' + Math.round(decay * 1000) + '|' + Math.round((bright || 3600) / 200);
    if (PLUCK.cache[key]) return PLUCK.cache[key];
    const len = Math.max(64, Math.floor(sr * seconds));
    const arr = new Float32Array(len);
    const N = Math.max(4, Math.round(sr / clamp(freq, 30, 4000)));
    const ring = new Float32Array(N);
    // 여기(자극): 부드러운 잡음 + 기타 줄 팅기는 느낌
    let prev = 0;
    for (let i = 0; i < N; i++) {
      const w = Math.random() * 2 - 1;
      prev = 0.55 * prev + 0.45 * w;
      ring[i] = prev;
    }
    // 고음역을 덜어내어 '깡통' 소리를 피한다
    let idx = 0, lpY = 0;
    const a = clamp((bright || 3600) / sr * 2.2, 0.05, 0.95);
    for (let i = 0; i < len; i++) {
      const cur = ring[idx];
      const nxt = ring[(idx + 1) % N];
      lpY = lpY + a * (cur - lpY);
      ring[idx] = 0.5 * (cur + nxt) * decay;     // 한 주기마다 감쇠 + 고역 손실
      const atk = i < 24 ? i / 24 : 1;
      arr[i] = cur * atk * (0.5 + 0.5 * lpY);
      idx = (idx + 1) % N;
    }
    // 꼬리 페이드
    const fade = Math.min(1200, Math.floor(len * 0.06));
    for (let i = 0; i < fade; i++) arr[len - 1 - i] *= i / fade;
    let refCtx = A.ctx;
    if (!refCtx) { try { refCtx = ensureCtx(); } catch (e) { refCtx = null; } }
    if (!refCtx) return null;
    const buf = refCtx.createBuffer(1, len, sr);
    buf.getChannelData(0).set(arr);
    PLUCK.cache[key] = buf;
    PLUCK.order.push(key);
    while (PLUCK.order.length > 80) delete PLUCK.cache[PLUCK.order.shift()];
    return buf;
  }

  /* =====================================================================
     3) 악기 (모두 절대 시간 t에 스케줄)
     ===================================================================== */
  const I = {
    /* 킥: 어쿠스틱(짧고 단단) / 808(길고 낮게) */
    kick(t, v, bus, opt) {
      const c = A.ctx, o = opt || {};
      const len = o.len || 0.34, from = o.from || 150, to = o.to || 48;
      const osc = c.createOscillator(), g = c.createGain();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(from, t);
      osc.frequency.exponentialRampToValueAtTime(to, t + (o.sweep || 0.075));
      g.gain.setValueAtTime(0.0001, t);
      g.gain.linearRampToValueAtTime(v, t + 0.004);
      g.gain.exponentialRampToValueAtTime(0.0001, t + len);
      // 클릭 트랜지언트
      const cl = c.createBufferSource(), cf = c.createBiquadFilter(), cg = c.createGain();
      cl.buffer = noiseBuffer(c);
      cf.type = 'bandpass'; cf.frequency.value = o.clickFreq || 2400; cf.Q.value = 0.7;
      cg.gain.setValueAtTime(v * 0.22, t);
      cg.gain.exponentialRampToValueAtTime(0.0001, t + 0.018);
      cl.connect(cf); cf.connect(cg); cg.connect(bus);
      cl.start(t); cl.stop(t + 0.03);
      osc.connect(g); g.connect(bus);
      osc.start(t); osc.stop(t + len + 0.02);
    },

    snare(t, v, bus, opt) {
      const c = A.ctx, o = opt || {};
      const src = c.createBufferSource(), bp = c.createBiquadFilter(), g = c.createGain(), tone = c.createOscillator(), tg = c.createGain();
      src.buffer = noiseBuffer(c);
      bp.type = 'bandpass'; bp.frequency.value = o.freq || 1850; bp.Q.value = 0.9;
      g.gain.setValueAtTime(0.0001, t);
      g.gain.linearRampToValueAtTime(v, t + 0.003);
      g.gain.exponentialRampToValueAtTime(0.0001, t + (o.len || 0.16));
      src.connect(bp); bp.connect(g); g.connect(bus);
      src.start(t); src.stop(t + (o.len || 0.16) + 0.02);
      tone.type = 'triangle'; tone.frequency.setValueAtTime(196, t); tone.frequency.exponentialRampToValueAtTime(150, t + 0.08);
      tg.gain.setValueAtTime(v * 0.5, t); tg.gain.exponentialRampToValueAtTime(0.0001, t + 0.11);
      tone.connect(tg); tg.connect(bus); tone.start(t); tone.stop(t + 0.13);
      send(g, 0.22);
    },

    clap(t, v, bus) {
      const c = A.ctx;
      [0, 0.011, 0.023, 0.036].forEach(function (off, i) {
        const src = c.createBufferSource(), bp = c.createBiquadFilter(), g = c.createGain();
        src.buffer = noiseBuffer(c);
        bp.type = 'bandpass'; bp.frequency.value = 1400; bp.Q.value = 1.6;
        g.gain.setValueAtTime(0.0001, t + off);
        g.gain.linearRampToValueAtTime(v * (i === 3 ? 0.8 : 0.55), t + off + 0.002);
        g.gain.exponentialRampToValueAtTime(0.0001, t + off + (i === 3 ? 0.13 : 0.028));
        src.connect(bp); bp.connect(g); g.connect(bus);
        src.start(t + off); src.stop(t + off + 0.16);
        if (i === 3) send(g, 0.3);
      });
    },

    hat(t, v, bus, open) {
      const c = A.ctx, src = c.createBufferSource(), hp = c.createBiquadFilter(), g = c.createGain();
      src.buffer = noiseBuffer(c);
      hp.type = 'highpass'; hp.frequency.value = 8600;
      const len = open ? 0.3 : 0.042;
      g.gain.setValueAtTime(0.0001, t);
      g.gain.linearRampToValueAtTime(v, t + 0.002);
      g.gain.exponentialRampToValueAtTime(0.0001, t + len);
      src.connect(hp); hp.connect(g); g.connect(bus);
      src.start(t); src.stop(t + len + 0.02);
      if (open) send(g, 0.12);
    },

    shaker(t, v, bus) {
      const c = A.ctx, src = c.createBufferSource(), bp = c.createBiquadFilter(), g = c.createGain();
      src.buffer = noiseBuffer(c);
      bp.type = 'bandpass'; bp.frequency.value = 6200; bp.Q.value = 2.2;
      g.gain.setValueAtTime(0.0001, t);
      g.gain.linearRampToValueAtTime(v, t + 0.008);
      g.gain.exponentialRampToValueAtTime(0.0001, t + 0.07);
      src.connect(bp); bp.connect(g); g.connect(bus);
      src.start(t); src.stop(t + 0.09);
    },

    rim(t, v, bus) {
      const c = A.ctx, o = c.createOscillator(), g = c.createGain(), src = c.createBufferSource(), hp = c.createBiquadFilter(), ng = c.createGain();
      o.type = 'triangle'; o.frequency.value = 480;
      g.gain.setValueAtTime(v * 0.7, t); g.gain.exponentialRampToValueAtTime(0.0001, t + 0.05);
      o.connect(g); g.connect(bus); o.start(t); o.stop(t + 0.06);
      src.buffer = noiseBuffer(c); hp.type = 'highpass'; hp.frequency.value = 3200;
      ng.gain.setValueAtTime(v * 0.5, t); ng.gain.exponentialRampToValueAtTime(0.0001, t + 0.032);
      src.connect(hp); hp.connect(ng); ng.connect(bus); src.start(t); src.stop(t + 0.05);
    },

    /* 서브/808 베이스 */
    bass(t, note, dur, v, bus, kind) {
      const c = A.ctx, f = midi(note);
      const o = c.createOscillator(), g = c.createGain(), lp = c.createBiquadFilter();
      o.type = kind === '808' ? 'sine' : 'triangle';
      o.frequency.setValueAtTime(f * (kind === '808' ? 1.02 : 1), t);
      if (kind === '808') {
        o.frequency.exponentialRampToValueAtTime(f, t + 0.06);
        const sub = c.createOscillator(), sg = c.createGain();
        sub.type = 'sine'; sub.frequency.value = f / 2; sg.gain.value = v * 0.5;
        sub.connect(sg); sg.connect(g); sub.start(t); sub.stop(t + dur + 0.1);
      }
      lp.type = 'lowpass'; lp.frequency.setValueAtTime(kind === '808' ? 240 : 620, t);
      lp.Q.value = 0.9;
      g.gain.setValueAtTime(0.0001, t);
      g.gain.linearRampToValueAtTime(v, t + 0.012);
      g.gain.setValueAtTime(v * 0.92, t + Math.max(0.05, dur * 0.6));
      g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
      o.connect(lp); lp.connect(g); g.connect(bus);
      o.start(t); o.stop(t + dur + 0.05);
    },

    /* 로즈 전기피아노 (FM) */
    rhodes(t, note, dur, v, bus, bright) {
      const c = A.ctx, f = midi(note);
      const car = c.createOscillator(); car.type = 'sine'; car.frequency.value = f;
      const mod = c.createOscillator(); mod.type = 'sine'; mod.frequency.value = f * 2.01;
      const mg = c.createGain();
      mg.gain.setValueAtTime(f * 1.5, t);
      mg.gain.exponentialRampToValueAtTime(f * 0.06, t + 0.55);
      mod.connect(mg); mg.connect(car.frequency);
      const g = c.createGain();
      g.gain.setValueAtTime(0.0001, t);
      g.gain.linearRampToValueAtTime(v, t + 0.01);
      g.gain.exponentialRampToValueAtTime(v * 0.34, t + 0.4);
      g.gain.exponentialRampToValueAtTime(0.0001, t + Math.max(0.7, dur * 1.4));
      const lp = c.createBiquadFilter(); lp.type = 'lowpass'; lp.frequency.value = bright || 3800; lp.Q.value = 0.5;
      // 트레몰로(살짝)
      const lfo = c.createOscillator(), lg = c.createGain();
      lfo.frequency.value = 4.4; lg.gain.value = v * 0.09;
      lfo.connect(lg); lg.connect(g.gain);
      car.connect(g); g.connect(lp); lp.connect(bus);
      car.start(t); mod.start(t); lfo.start(t);
      car.stop(t + Math.max(0.8, dur * 1.5)); mod.stop(t + Math.max(0.8, dur * 1.5)); lfo.stop(t + Math.max(0.8, dur * 1.5));
      send(g, 0.24);
    },

    /* 어쿠스틱 피아노 (배음 + 해머 노이즈) */
    piano(t, note, dur, v, bus) {
      const c = A.ctx, f = midi(note), g = c.createGain();
      const parts = [[1, 1, 1], [2.002, 0.42, 0.7], [3.004, 0.2, 0.55], [4.01, 0.1, 0.45], [5.02, 0.05, 0.35]];
      g.gain.setValueAtTime(0.0001, t);
      g.gain.linearRampToValueAtTime(v, t + 0.008);
      g.gain.exponentialRampToValueAtTime(v * 0.5, t + 0.28);
      g.gain.exponentialRampToValueAtTime(0.0001, t + Math.max(0.9, dur * 2.1));
      parts.forEach(function (p) {
        const o = c.createOscillator(), og = c.createGain();
        o.type = 'sine'; o.frequency.value = f * p[0];
        og.gain.value = p[1];
        og.gain.setValueAtTime(p[1], t);
        og.gain.exponentialRampToValueAtTime(0.0001, t + Math.max(0.35, dur * 2.2 * p[2]));
        o.connect(og); og.connect(g);
        o.start(t); o.stop(t + Math.max(1, dur * 2.3));
      });
      // 해머 어택
      const src = c.createBufferSource(), bp = c.createBiquadFilter(), hg = c.createGain();
      src.buffer = noiseBuffer(c);
      bp.type = 'bandpass'; bp.frequency.value = Math.min(5200, f * 5); bp.Q.value = 0.8;
      hg.gain.setValueAtTime(v * 0.1, t); hg.gain.exponentialRampToValueAtTime(0.0001, t + 0.05);
      src.connect(bp); bp.connect(hg); hg.connect(g);
      src.start(t); src.stop(t + 0.06);
      const lp = c.createBiquadFilter(); lp.type = 'lowpass'; lp.frequency.value = 6800;
      g.connect(lp); lp.connect(bus);
      send(g, 0.3);
    },

    /* 패드 (디튠 톱 + 서브, 느린 어택, 스테레오) */
    pad(t, notes, dur, v, bus, cut) {
      const c = A.ctx, g = c.createGain(), lp = c.createBiquadFilter();
      lp.type = 'lowpass'; lp.frequency.value = cut || 1500; lp.Q.value = 0.7;
      const lfo = c.createOscillator(), lg = c.createGain();
      lfo.frequency.value = 0.09; lg.gain.value = (cut || 1500) * 0.35;
      lfo.connect(lg); lg.connect(lp.frequency);
      g.gain.setValueAtTime(0.0001, t);
      g.gain.linearRampToValueAtTime(v, t + Math.min(1.1, dur * 0.4));
      g.gain.setValueAtTime(v, t + dur * 0.75);
      g.gain.exponentialRampToValueAtTime(0.0001, t + dur + 0.6);
      const pan = c.createStereoPanner(); pan.pan.value = 0.06;
      notes.forEach(function (n, idx) {
        [-8, 8].forEach(function (cents, k) {
          const o = c.createOscillator(), og = c.createGain();
          o.type = k === 0 ? 'sawtooth' : 'triangle';
          o.frequency.value = midi(n);
          o.detune.value = cents;
          og.gain.value = (1 / (notes.length * 3)) * (k === 0 ? 0.8 : 0.6);
          o.connect(og); og.connect(lp);
          o.start(t); o.stop(t + dur + 0.8);
        });
      });
      lp.connect(g); g.connect(pan); pan.connect(bus);
      lfo.start(t); lfo.stop(t + dur + 0.9);
      send(g, 0.42);
    },

    strings(t, notes, dur, v, bus) {
      const c = A.ctx, g = c.createGain(), lp = c.createBiquadFilter();
      lp.type = 'lowpass'; lp.frequency.value = 2600; lp.Q.value = 0.4;
      g.gain.setValueAtTime(0.0001, t);
      g.gain.linearRampToValueAtTime(v, t + 0.55);
      g.gain.setValueAtTime(v * 0.9, t + dur * 0.8);
      g.gain.exponentialRampToValueAtTime(0.0001, t + dur + 0.5);
      notes.forEach(function (n) {
        [0, -7, 7].forEach(function (cents, k) {
          const o = c.createOscillator(), og = c.createGain();
          o.type = 'sawtooth'; o.frequency.value = midi(n); o.detune.value = cents;
          og.gain.value = 1 / (notes.length * 4);
          o.connect(og); og.connect(lp);
          const vib = c.createOscillator(), vg = c.createGain();
          vib.frequency.value = 5 + k * 0.4; vg.gain.value = midi(n) * 0.004;
          vib.connect(vg); vg.connect(o.frequency);
          vib.start(t + 0.2); vib.stop(t + dur + 0.4);
          o.start(t); o.stop(t + dur + 0.5);
        });
      });
      lp.connect(g); g.connect(bus);
      send(g, 0.48);
    },

    /* 현(카플러스-스트롱) — 피드백 루프는 발산 위험이 있어 미리 계산한 버퍼로 재생한다 */
    string(t, freq, dur, v, bus, opt) {
      const c = A.ctx, o = opt || {};
      const buf = pluckBuffer(freq, clamp(Math.max(0.45, dur), 0.45, 2.4), o.fb || 0.982, o.damp || 3600);
      if (!buf) return;
      const src = c.createBufferSource();
      src.buffer = buf;
      const lp = c.createBiquadFilter();
      lp.type = 'lowpass'; lp.frequency.value = o.damp || 3600; lp.Q.value = 0.4;
      const g = c.createGain();
      g.gain.setValueAtTime(v, t);
      g.gain.setValueAtTime(v, t + Math.max(0.2, dur * 0.55));
      g.gain.exponentialRampToValueAtTime(0.0001, t + Math.max(0.4, dur));
      const pan = c.createStereoPanner(); pan.pan.value = o.pan || 0;
      if (o.bend) {
        const target = clamp(o.bend, 0.5, 2);
        src.playbackRate.setValueAtTime(target, t);
        src.playbackRate.exponentialRampToValueAtTime(1, t + (o.bendMs || 110) / 1000);
      }
      if (o.vib) {
        const lfo = c.createOscillator(), lg = c.createGain();
        lfo.frequency.value = 5.2; lg.gain.value = 0.006;
        lfo.connect(lg); lg.connect(src.playbackRate);
        lfo.start(t + 0.06); lfo.stop(t + Math.max(0.4, dur));
      }
      src.connect(lp); lp.connect(g); g.connect(pan); pan.connect(bus);
      src.start(t); src.stop(t + Math.max(0.45, dur) + 0.1);
      send(g, o.rev == null ? 0.28 : o.rev);
    },

    guitar(t, note, dur, v, bus, strum) {
      const step = strum ? 0.032 : 0;
      I.string(t, midi(note), dur, v, bus, { damp: 4200, fb: 0.978, pan: 0.12, rev: 0.3 });
      if (strum) I.string(t + step, midi(note + strum), dur * 0.92, v * 0.72, bus, { damp: 3800, fb: 0.972, pan: -0.14, rev: 0.28 });
    },

    gayageum(t, note, dur, v, bus) {
      I.string(t, midi(note + 12), dur * 1.4, v, bus, { damp: 5200, fb: 0.985, bend: 0.94, bendMs: 120, vib: true, pan: -0.1, rev: 0.34 });
    },

    /* 플럭 신스 (필터 엔벨로프) */
    pluck(t, note, dur, v, bus, bright) {
      const c = A.ctx, f = midi(note);
      const o1 = c.createOscillator(), o2 = c.createOscillator(), lp = c.createBiquadFilter(), g = c.createGain();
      o1.type = 'sawtooth'; o1.frequency.value = f;
      o2.type = 'triangle'; o2.frequency.value = f * 2; o2.detune.value = 5;
      const b = bright || 3200;
      lp.type = 'lowpass'; lp.Q.value = 2.2;
      lp.frequency.setValueAtTime(Math.min(11000, b), t);
      lp.frequency.exponentialRampToValueAtTime(Math.max(420, b * 0.16), t + 0.22);
      g.gain.setValueAtTime(0.0001, t);
      g.gain.linearRampToValueAtTime(v, t + 0.005);
      g.gain.exponentialRampToValueAtTime(0.0001, t + Math.max(0.22, dur));
      const pan = c.createStereoPanner(); pan.pan.value = 0.16;
      o1.connect(lp); o2.connect(lp); lp.connect(g); g.connect(pan); pan.connect(bus);
      o1.start(t); o2.start(t); o1.stop(t + Math.max(0.3, dur) + 0.05); o2.stop(t + Math.max(0.3, dur) + 0.05);
      send(g, 0.22, 0.2);
    },

    bell(t, note, dur, v, bus) {
      const c = A.ctx, f = midi(note), g = c.createGain();
      g.gain.setValueAtTime(0.0001, t);
      g.gain.linearRampToValueAtTime(v, t + 0.004);
      g.gain.exponentialRampToValueAtTime(0.0001, t + Math.max(0.5, dur * 1.6));
      [[1, 1], [2.76, 0.22], [5.4, 0.06]].forEach(function (p) {
        const o = c.createOscillator(), og = c.createGain();
        o.type = 'sine'; o.frequency.value = f * p[0];
        og.gain.value = p[1];
        o.connect(og); og.connect(g);
        o.start(t); o.stop(t + Math.max(0.6, dur * 1.7));
      });
      g.connect(bus); send(g, 0.42, 0.24);
    },

    brass(t, notes, dur, v, bus) {
      const c = A.ctx, g = c.createGain(), lp = c.createBiquadFilter();
      lp.type = 'lowpass'; lp.Q.value = 1.4;
      lp.frequency.setValueAtTime(900, t);
      lp.frequency.linearRampToValueAtTime(3200, t + 0.06);
      lp.frequency.exponentialRampToValueAtTime(1200, t + 0.3);
      g.gain.setValueAtTime(0.0001, t);
      g.gain.linearRampToValueAtTime(v, t + 0.03);
      g.gain.exponentialRampToValueAtTime(0.0001, t + Math.max(0.3, dur));
      notes.forEach(function (n) {
        [-4, 4].forEach(function (cents) {
          const o = c.createOscillator(), og = c.createGain();
          o.type = 'sawtooth'; o.frequency.value = midi(n); o.detune.value = cents;
          og.gain.value = 1 / (notes.length * 3);
          o.connect(og); og.connect(lp);
          o.start(t); o.stop(t + Math.max(0.35, dur) + 0.05);
        });
      });
      lp.connect(g); g.connect(bus); send(g, 0.26, 0.14);
    },

    /* 공기/질감 */
    texture(t, dur, kind, v, bus) {
      if (!kind || kind === 'none') return null;
      const c = A.ctx, src = c.createBufferSource(), f = c.createBiquadFilter(), g = c.createGain();
      src.buffer = noiseBuffer(c); src.loop = true;
      if (kind === 'vinyl') { f.type = 'bandpass'; f.frequency.value = 2200; f.Q.value = 0.5; g.gain.value = 0.016; }
      else if (kind === 'tape') { f.type = 'lowpass'; f.frequency.value = 6200; g.gain.value = 0.02; }
      else if (kind === 'rain') { f.type = 'highpass'; f.frequency.value = 2600; g.gain.value = 0.02; }
      else if (kind === 'wave') { f.type = 'lowpass'; f.frequency.value = 620; g.gain.value = 0.055; }
      else if (kind === 'birds') { f.type = 'bandpass'; f.frequency.value = 3400; f.Q.value = 1.2; g.gain.value = 0.012; }
      src.connect(f); f.connect(g); g.connect(bus);
      const extra = [];
      if (kind === 'wave' || kind === 'birds' || kind === 'vinyl') {
        const lfo = c.createOscillator(), lg = c.createGain();
        lfo.frequency.value = kind === 'wave' ? 0.14 : 0.37;
        lg.gain.value = g.gain.value * 0.8;
        lfo.connect(lg); lg.connect(g.gain);
        lfo.start(t); lfo.stop(t + dur);
        extra.push(lfo);
      }
      src.start(t); src.stop(t + dur);
      return { src: src, extra: extra };
    },

    riser(t, dur, v, bus) {
      const c = A.ctx, src = c.createBufferSource(), bp = c.createBiquadFilter(), g = c.createGain();
      src.buffer = noiseBuffer(c); src.loop = true;
      bp.type = 'bandpass'; bp.Q.value = 1.6;
      bp.frequency.setValueAtTime(420, t);
      bp.frequency.exponentialRampToValueAtTime(7200, t + dur);
      g.gain.setValueAtTime(0.0001, t);
      g.gain.linearRampToValueAtTime(v, t + dur * 0.85);
      g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
      src.connect(bp); bp.connect(g); g.connect(bus);
      src.start(t); src.stop(t + dur + 0.02);
      send(g, 0.3);
    }
  };

  /* =====================================================================
     4) 편곡 — 섹션 · 마디 · 16분 그리드
     ===================================================================== */
  const ROLES = {
    intro: { drums: 0.5, bass: 0.55, keys: 1, pad: 1, lead: 0.25, mel: 0 },
    verse: { drums: 1, bass: 1, keys: 1, pad: 0.7, lead: 0.9, mel: 0 },
    hook: { drums: 1, bass: 1, keys: 1, pad: 1, lead: 1, mel: 1 },
    break: { drums: 0.3, bass: 0.75, keys: 1, pad: 1, lead: 0.35, mel: 0 },
    outro: { drums: 0.2, bass: 0, keys: 1, pad: 1, lead: 0, mel: 0 }
  };

  /* 스타일별 드럼 패턴 (16분 그리드) */
  const DRUMS = {
    lofi: {
      k: 'x......x..x.....', s: '....x.......x...', h: 'x.x.x.x.x.x.x.x.', ghost: '......x.........',
      hatOpen: '..............x.', shaker: '', kickOpt: { len: 0.42, from: 130, to: 46, sweep: 0.09 }
    },
    trap: {
      k: 'x.....x...x.....', s: '........x.......', h: 'xxxxxxxxxxxxxxxx', ghost: '',
      hatOpen: '......x.........', shaker: '', kickOpt: { len: 0.5, from: 150, to: 42, sweep: 0.1 }
    },
    house: {
      k: 'x...x...x...x...', s: '', h: '..x...x...x...x.', ghost: '', clap: '....x.......x...',
      hatOpen: '..x...x...x...x.', shaker: 'x.x.x.x.x.x.x.x.', kickOpt: { len: 0.3, from: 165, to: 52, sweep: 0.06 }
    },
    funk: {
      k: 'x..x..x.x..x..x.', s: '....x.......x...', h: 'xxxxxxxxxxxxxxxx', ghost: '..x.......x.....',
      hatOpen: '......x.......x.', shaker: 'x.x.x.x.x.x.x.x.', kickOpt: { len: 0.3, from: 170, to: 50, sweep: 0.06 }
    },
    citypop: {
      k: 'x..x....x..x....', s: '....x.......x...', h: 'x.xxx.x.x.xxx.x.', ghost: '',
      hatOpen: '..............x.', shaker: 'x.x.x.x.x.x.x.x.', kickOpt: { len: 0.3, from: 160, to: 50, sweep: 0.065 }
    },
    acoustic: {
      k: 'x.......x.......', s: '....x.......x...', h: '..x...x...x...x.', ghost: '',
      hatOpen: '', shaker: '..x...x...x...x.', kickOpt: { len: 0.26, from: 140, to: 55, sweep: 0.07 }
    },
    gugak: {
      k: 'x...x...x...x...', s: '....x.......x...', h: 'x.x.x.x.x.x.x.x.', ghost: '',
      hatOpen: '', shaker: 'x.x.x.x.x.x.x.x.', kickOpt: { len: 0.32, from: 150, to: 62, sweep: 0.07 }
    },
    cinematic: {
      k: 'x...............', s: '', h: '', ghost: '', hatOpen: '', shaker: '',
      kickOpt: { len: 0.9, from: 110, to: 38, sweep: 0.16 }
    }
  };

  /* 스타일별 베이스 · 리드 리듬 */
  const BASS = {
    lofi: { pat: 'x.....x...x.....', kind: 'sub', oct: -12 },
    trap: { pat: 'x.....x...x.....', kind: '808', oct: -12 },
    house: { pat: 'x..x..x...x..x..', kind: 'sub', oct: -12 },
    funk: { pat: 'x..x.x....x..x.x', kind: 'sub', oct: -12 },
    citypop: { pat: 'x..x..x...x..x..', kind: 'sub', oct: -12 },
    acoustic: { pat: 'x.......x.......', kind: 'sub', oct: -12 },
    gugak: { pat: 'x...x...x...x...', kind: 'sub', oct: -12 },
    cinematic: { pat: 'x...............', kind: 'sub', oct: -12 }
  };

  const LEAD_RHYTHM = {
    lofi: [0, 3, 7, 10, 14],
    trap: [0, 3, 6, 10, 12],
    house: [2, 6, 10, 14],
    funk: [0, 2, 4, 7, 10, 12, 14],
    citypop: [0, 3, 6, 8, 11, 14],
    acoustic: [0, 2, 4, 6, 8, 10, 12, 14],
    gugak: [0, 4, 8, 12],
    cinematic: [0, 8]
  };

  function roleAt(T, bar) {
    const secs = T.sections && T.sections.length ? T.sections : ['intro', 'verse', 'hook', 'verse'];
    return ROLES[secs[Math.floor(bar / 4) % secs.length]] || ROLES.verse;
  }

  function swingTime(t, step, swing, stepDur) {
    return t + step * stepDur + ((step % 2 === 1) ? swing * stepDur * 0.5 : 0);
  }

  /* 한 마디(16스텝) 스케줄 */
  function scheduleBar(st, bar, t0) {
    const T = st.T, c = A.ctx;
    const stepDur = (60 / T.bpm) / 4;
    const barDur = stepDur * 16;
    const role = roleAt(T, bar);
    const chord = T.prog[bar % T.prog.length];
    const rnd = st.rnd;
    const D = DRUMS[T.style] || DRUMS.lofi;

    const groove = clamp(role.drums, 0, 1) * T.gain;
    const isFill = (bar % 4 === 3);
    const hum = function (v) { return v * (0.9 + rnd() * 0.2); };
    const jit = function () { return (rnd() - 0.5) * 0.006; };

    /* --- 드럼 --- */
    if (groove > 0.05) {
      for (let s = 0; s < 16; s++) {
        const t = swingTime(t0, s, T.swing, stepDur) + jit();
        if (D.k && D.k[s] === 'x' && rnd() < 0.97) {
          I.kick(t, 0.62 * groove * (s === 0 ? 1 : 0.9), A.drums, D.kickOpt);
          if (T.style === 'house' || T.style === 'funk') {
            // 사이드체인 느낌
            try {
              A.duck.gain.setTargetAtTime(0.62, t, 0.012);
              A.duck.gain.setTargetAtTime(1, t + 0.06, 0.09);
            } catch (e) {}
          }
        }
        if (D.s && D.s[s] === 'x') I.snare(t, hum(0.34 * groove), A.drums, { len: 0.17 });
        if (D.clap && D.clap[s] === 'x') I.clap(t, 0.2 * groove, A.drums);
        if (D.h && D.h[s] === 'x') I.hat(t, hum((s % 4 === 0 ? 0.11 : 0.07) * groove), A.drums, false);
        if (D.hatOpen && D.hatOpen[s] === 'x' && s % 8 === 6) I.hat(t, 0.08 * groove, A.drums, true);
        if (D.shaker && D.shaker[s] === 'x') I.shaker(t, hum(0.055 * groove), A.drums);
        if (D.ghost && D.ghost[s] === 'x') I.snare(t, 0.1 * groove, A.drums, { len: 0.08, freq: 2400 });
      }
      // 필인
      if (isFill && T.style !== 'cinematic') {
        const base = swingTime(t0, 12, T.swing, stepDur);
        I.snare(base, 0.16 * groove, A.drums, { len: 0.1 });
        I.snare(base + stepDur * 1.5, 0.2 * groove, A.drums, { len: 0.1 });
        I.snare(base + stepDur * 2.5, 0.26 * groove, A.drums, { len: 0.12 });
      }
    }

    /* --- 베이스 --- */
    const bp = (BASS[T.style] || BASS.lofi);
    if (role.bass > 0.05) {
      const rootNote = T.root + bp.oct + (bar % 4 === 3 ? 7 : 0);
      for (let s = 0; s < 16; s++) {
        if (bp.pat[s] !== 'x') continue;
        const t = swingTime(t0, s, T.swing, stepDur) + jit();
        const note = rootNote + (s === 10 ? 7 : 0);
        const dur = Math.min(barDur - s * stepDur, stepDur * (T.style === 'trap' ? 3.2 : 2.2));
        I.bass(t, note, dur, 0.55 * role.bass * T.gain, A.music, bp.kind);
      }
    }

    /* --- 키보드 --- */
    const voicing = chord.map(function (n) { return T.root + 12 + n; });
    if (role.keys > 0.5) {
      if (T.keys === 'pad') {
        I.pad(t0, voicing.slice(0, 4), barDur * 0.98, 0.42 * role.pad * T.gain, A.music, 1500 + T.root * 14);
      } else if (T.keys === 'piano') {
        I.piano(t0, voicing[0], barDur * 0.9, 0.3 * T.gain, A.music);
        I.piano(t0 + stepDur * 0.5, voicing[2], barDur * 0.7, 0.22 * T.gain, A.music);
        if (role.pad > 0.5) I.piano(t0 + stepDur * 8, voicing[1], barDur * 0.45, 0.24 * T.gain, A.music);
      } else if (T.keys === 'guitar') {
        for (let k = 0; k < voicing.length; k++) {
          I.guitar(t0 + k * 0.018, voicing[k], stepDur * 5, 0.26 * T.gain, A.music, k % 2 === 0 ? 12 : 0);
        }
        // 두 번째 스트로크
        if (role.pad > 0.5) {
          I.guitar(t0 + stepDur * 10, voicing[1], stepDur * 3, 0.2 * T.gain, A.music, 7);
        }
      } else if (T.keys === 'gayageum') {
        for (let k = 0; k < voicing.length; k++) I.gayageum(t0 + k * 0.06, voicing[k] - 12, stepDur * 4, 0.24 * T.gain, A.music);
      } else { // rhodes
        I.rhodes(t0, voicing[0], barDur * 0.55, 0.3 * T.gain, A.music, 3800);
        I.rhodes(t0, voicing[2], barDur * 0.55, 0.22 * T.gain, A.music, 3600);
        if (role.pad > 0.5) I.rhodes(t0 + stepDur * 6.5, voicing[1], stepDur * 5, 0.22 * T.gain, A.music, 3400);
      }
    }
    if (role.pad > 0.6 && T.keys !== 'pad') {
      I.pad(t0, [voicing[0] - 12, voicing[2]], barDur, 0.26 * role.pad * T.gain, A.music, 1300);
    }

    /* --- 리드 / 아르페지오 / 멜로디 --- */
    const leadRhythm = LEAD_RHYTHM[T.style] || LEAD_RHYTHM.lofi;
    if (role.lead > 0.5) {
      const scaleDeg = T.minor ? [0, 2, 3, 5, 7, 8, 10] : [0, 2, 4, 5, 7, 9, 11];
      const base = T.root + 24;
      const seedNote = Math.floor(rnd() * chord.length);
      for (let k = 0; k < leadRhythm.length; k++) {
        const s = leadRhythm[k];
        if (rnd() > 0.86) continue;                       // 숨 쉬는 구간
        let deg;
        if (role.mel > 0.5) {
          // 훅: 코드톤 중심 + 스케일 경과음
          if (k % 3 === 0) deg = chord[(seedNote + k) % chord.length];
          else deg = scaleDeg[(k * 3 + bar) % scaleDeg.length];
          if (deg >= 12) deg -= 12;
        } else {
          deg = chord[k % chord.length];
        }
        const note = base + deg + (k === leadRhythm.length - 1 && bar % 4 === 3 ? 12 : 0);
        const t = swingTime(t0, s, T.swing, stepDur) + jit();
        const dur = stepDur * (T.lead === 'piano' ? 3.4 : 1.9);
        const v = (role.mel > 0.5 ? 0.22 : 0.16) * T.gain * (k === 0 ? 1.15 : 1);
        if (T.lead === 'bell') I.bell(t, note, dur, v, A.music);
        else if (T.lead === 'piano') I.piano(t, note, dur, v, A.music);
        else if (T.lead === 'rhodes') I.rhodes(t, note, dur, v, A.music, 3400);
        else if (T.lead === 'brass') I.brass(t, [note, note + 7], dur, v * 0.8, A.music);
        else if (T.lead === 'strings') I.strings(t, [note, note + 7], dur * 1.2, v * 0.8, A.music);
        else if (T.lead === 'guitar') I.guitar(t, note, dur * 1.6, v, A.music, 0);
        else if (T.lead === 'gayageum') I.gayageum(t, note - 12, dur * 1.4, v, A.music);
        else I.pluck(t, note, dur, v, A.music, 3000);
      }
    }

    /* --- 브레이크 끝 상승 효과 --- */
    if (role.drums < 0.5 && bar % 4 === 3 && bar % 8 === 7) {
      I.riser(t0 + barDur * 0.25, barDur * 0.75, 0.1, A.music);
    }
  }

  /* =====================================================================
     5) 재생 엔진
     ===================================================================== */
  function schedule(st) {
    if (!A.ctx || st !== A.playing) return;
    const stepDur = (60 / st.T.bpm) / 4;
    const barDur = stepDur * 16;
    const horizon = A.ctx.currentTime + 0.45;
    let guard = 0;
    while (st.barTime < horizon && guard++ < 8) {
      scheduleBar(st, st.bar, st.barTime);
      st.bar++;
      st.barTime += barDur;
    }
  }

  function startTrack(id) {
    const ctx = ensureCtx();
    if (!ctx) return false;
    stop();
    const T = findTrack(id);
    const st = {
      T: T, bar: 0, barTime: ctx.currentTime + 0.12, timer: 0,
      rnd: mulberry32(hashStr(T.id)), texture: null, extra: []
    };
    A.playing = st;
    A.lastId = T.id;
    if (T.texture && T.texture !== 'none') {
      try {
        const tex = I.texture(st.barTime, 3600, T.texture, 1, A.music);
        if (tex) { st.texture = tex.src; st.extra = tex.extra; }
      } catch (e) {}
    }
    st.timer = setInterval(function () { schedule(st); }, 25);
    schedule(st);
    return true;
  }

  function stop() {
    if (A.playing) {
      clearInterval(A.playing.timer);
      try { if (A.playing.texture) A.playing.texture.stop(); } catch (e) {}
      (A.playing.extra || []).forEach(function (n) { try { n.stop(); } catch (e) {} });
      A.playing = null;
    }
  }

  function setVolume(v) {
    A.volume = clamp(Number(v) || 0, 0, 1);
    if (A.master && A.ctx) {
      try { A.master.gain.setTargetAtTime(A.volume, A.ctx.currentTime, 0.05); }
      catch (e) { A.master.gain.value = A.volume; }
    }
  }

  function beginRecording() {
    const ctx = ensureCtx();
    if (!ctx || !ctx.createMediaStreamDestination) return null;
    try {
      A.recDest = ctx.createMediaStreamDestination();
      A.limit.connect(A.recDest);
      return A.recDest;
    } catch (e) { A.recDest = null; return null; }
  }

  function endRecording() {
    if (A.recDest) { try { A.limit.disconnect(A.recDest); } catch (e) {} A.recDest = null; }
  }

  function playBuffer(buffer, when, rate) {
    const ctx = ensureCtx();
    if (!ctx || !buffer) return null;
    const src = ctx.createBufferSource();
    src.buffer = buffer;
    if (rate && rate > 0) { try { src.playbackRate.value = rate; } catch (e) {} }
    src.connect(A.master);
    const t = when || ctx.currentTime + 0.05;
    src.start(t);
    return src;
  }

  /* ---------- 말하기 속도: 피치를 유지하는 시간 늘이기/줄이기 (WSOLA) ---------- */
  function timeStretch(buffer, rate) {
    if (!buffer || !(rate > 0) || Math.abs(rate - 1) < 0.02) return buffer;
    const ctx = ensureCtx();
    if (!ctx) return buffer;
    const sr = buffer.sampleRate;
    const ch = buffer.numberOfChannels;
    const inLen = buffer.length;
    const outLen = Math.max(1, Math.round(inLen / rate));
    const N = Math.max(512, Math.round(sr * 0.046 / 2) * 2);   // 약 46ms 프레임
    const Ha = Math.floor(N / 2);
    const Hs = Math.max(1, Math.round(Ha / rate));
    const win = new Float32Array(N);
    for (let n = 0; n < N; n++) win[n] = 0.5 - 0.5 * Math.cos((2 * Math.PI * n) / N);
    const out = ctx.createBuffer(ch, outLen, sr);
    const src = [], acc = [];
    for (let c2 = 0; c2 < ch; c2++) { src.push(buffer.getChannelData(c2)); acc.push(new Float32Array(outLen)); }
    const wsum = new Float32Array(outLen);
    const half = Math.floor(N / 2);
    const search = Math.min(half, 256);            // 위상 정렬 탐색 범위(샘플)
    const mono = src[0];
    let pos = 0, ia = 0;
    while (pos + N <= outLen && ia + N + search < inLen) {
      // 이전 프레임과 자연스럽게 이어지도록 ±search 안에서 가장 비슷한 위치를 찾는다
      let bestOff = 0, bestScore = -Infinity;
      if (pos > 0) {
        for (let off = -search; off <= search; off += 4) {
          const base = ia + off;
          if (base < 0 || base + half >= inLen) continue;
          let dot = 0, e1 = 0, e2 = 0;
          for (let n = 0; n < half; n += 2) {
            const a2 = mono[base + n];
            const b2 = acc[0][pos + n];
            dot += a2 * b2; e1 += a2 * a2; e2 += b2 * b2;
          }
          const score = dot / Math.sqrt(e1 * e2 + 1e-9);
          if (score > bestScore) { bestScore = score; bestOff = off; }
        }
      }
      const ip = Math.max(0, ia + bestOff);
      for (let c2 = 0; c2 < ch; c2++) {
        const s2 = src[c2], a2 = acc[c2];
        for (let n = 0; n < N; n++) a2[pos + n] += s2[ip + n] * win[n];
      }
      for (let n = 0; n < N; n++) wsum[pos + n] += win[n];
      ia += Ha; pos += Hs;
    }
    for (let c2 = 0; c2 < ch; c2++) {
      const a2 = acc[c2], d2 = out.getChannelData(c2);
      for (let k = 0; k < outLen; k++) d2[k] = wsum[k] > 0.05 ? clamp(a2[k] / wsum[k], -1, 1) : 0;
    }
    return out;
  }

  /* ---------- 오프라인 렌더 (검증·미리듣기 파일 만들기용) ---------- */
  function renderOffline(id, seconds, sampleRate) {
    const OCTX = window.OfflineAudioContext || window.webkitOfflineAudioContext;
    if (!OCTX) return Promise.resolve(null);
    const sr = sampleRate || 44100;
    const sec = Math.max(2, seconds || 12);
    const octx = new OCTX(2, Math.floor(sr * sec), sr);
    const KEYS = ['ctx', 'master', 'hp', 'air', 'glue', 'limit', 'drums', 'music', 'duck', 'revIn', 'rev', 'revOut', 'dlyIn', 'dlyOut', 'offline'];
    stop();
    const saved = { playing: null };
    KEYS.forEach(function (k) { saved[k] = A[k]; });
    const restore = function () {
      stop();
      KEYS.forEach(function (k) { A[k] = saved[k]; });
      A.playing = null;
      A.noise = null;
    };
    A.offline = true;
    A.noise = null;
    buildGraph(octx);
    const T = findTrack(id);
    const st = { T: T, bar: 0, barTime: 0.05, rnd: mulberry32(hashStr(T.id)), texture: null, extra: [] };
    const stepDur = (60 / T.bpm) / 4, barDur = stepDur * 16;
    const bars = Math.ceil((sec - 1) / barDur) + 1;
    for (let b = 0; b < bars; b++) scheduleBar(st, b, 0.05 + b * barDur);
    return octx.startRendering().then(function (buf) {
      restore();
      return buf;
    }).catch(function () {
      restore();
      return null;
    });
  }

  /* =====================================================================
     6) 성우 목소리 10종 (+ 말하기 속도)
     ===================================================================== */
  /* v1.5 — Gemini TTS 실제 보이스 10종을 1:1로 중복 없이 배정
     (Kore·Puck·Charon·Fenrir·Orus·Aoede·Leda·Iapetus·Algenib·Achernar)
     style  : Gemini TTS에 그대로 전달하는 연기 지시문 (성우마다 완전히 다른 지시)
     sample : API 키가 없을 때 쓰는 오프라인 미리듣기 (사전 생성 mp3)
     pitch/rate : 기기 음성(speechSynthesis)밖에 못 쓰는 환경의 최후 수단 */
  const VOICES = [
    { id: 'v01', name: '활기찬 청년 남성', badge: '남 · 20대', tone: '쇼호스트', desc: '빠르고 힘 있게, 세일즈 톤', pitch: 1.14, rate: 1.16, g: 'male', gemini: 'Fenrir',
      style: 'Speak as a young Korean male home-shopping host in his 20s: very energetic, punchy and excited, fast-paced sales delivery, big emphasis on numbers and prices. Native Korean pronunciation.',
      demo: '이거, 오늘만 이 가격입니다. 지금 안 보면 후회하실 거예요!' },
    { id: 'v02', name: '차분한 나레이터 남성', badge: '남 · 30대', tone: '나레이션', desc: '정돈된 발음, 신뢰감', pitch: 0.94, rate: 0.94, g: 'male', gemini: 'Charon',
      style: 'Speak as a calm Korean male narrator in his 30s: even pace, clean articulation, warm and trustworthy documentary tone, no exaggeration. Native Korean pronunciation.',
      demo: '제주 노지에서 자란 감귤을, 수확한 날 그대로 보내드립니다.' },
    { id: 'v03', name: '신뢰감 있는 중년 남성', badge: '남 · 40~50대', tone: '전문가', desc: '낮고 묵직한 설명 톤', pitch: 0.80, rate: 0.88, g: 'male', gemini: 'Orus',
      style: 'Speak as a Korean male expert in his late 40s: low, solid, authoritative voice, slow and deliberate, like explaining a product on a home-shopping channel. Native Korean pronunciation.',
      demo: '좋은 상품은 결국, 고르는 사람의 눈이 만듭니다.' },
    { id: 'v04', name: '발랄한 20대 여성', badge: '여 · 20대', tone: '숏폼', desc: '밝고 통통 튀는 톤', pitch: 1.28, rate: 1.14, g: 'female', gemini: 'Aoede',
      style: 'Speak as a cheerful Korean woman in her 20s: bright, breezy and playful, smiling voice, short-burst energy like a TikTok creator. Native Korean pronunciation.',
      demo: '이거 진짜 대박이에요. 한 번 먹으면 또 사게 되는 맛!' },
    { id: 'v05', name: '따뜻한 중년 여성', badge: '여 · 40~50대', tone: '살림·요리', desc: '포근하고 정다운 말투', pitch: 0.92, rate: 0.90, g: 'female', gemini: 'Achernar',
      style: 'Speak as a warm Korean mother in her 40s: soft, gentle, caring tone as if talking to a neighbour about cooking for her kids. Slightly slower. Native Korean pronunciation.',
      demo: '우리 아이 간식으로는 이만한 게 없어요. 하나씩 챙겨 드세요.' },
    { id: 'v06', name: '똑부러진 아나운서 여성', badge: '여 · 30대', tone: '아나운서', desc: '정확한 발음, 깔끔한 전달', pitch: 1.04, rate: 1.00, g: 'female', gemini: 'Kore',
      style: 'Speak as a Korean female news anchor in her 30s: firm, crisp, professional, precise pronunciation and clear sentence endings. Native Korean pronunciation.',
      demo: '구매 전에 확인해야 할 세 가지를 정리했습니다.' },
    { id: 'v07', name: '귀여운 어린이 (남)', badge: '아이 · 남', tone: '어린이', desc: '맑고 높은 목소리', pitch: 1.55, rate: 1.08, g: 'child', gemini: 'Puck',
      style: 'Speak as a playful Korean boy around 7 years old: high, light, giggly voice, curious and excited, short sentences. Native Korean pronunciation.',
      demo: '와! 이거 진짜 맛있어요. 하나만 먹어볼래요?' },
    { id: 'v08', name: '명랑한 어린이 (여)', badge: '아이 · 여', tone: '어린이', desc: '밝고 귀여운 톤', pitch: 1.70, rate: 1.10, g: 'child', gemini: 'Leda',
      style: 'Speak as a cheerful Korean girl around 7 years old: very high, bright, sing-song voice, laughing and adorable. Native Korean pronunciation.',
      demo: '엄마, 이거 또 사줘! 정말 달콤해요.' },
    { id: 'v09', name: '텐션 높은 유튜버', badge: '남 · 20대', tone: '유튜버', desc: '빠른 템포, 강한 강조', pitch: 1.20, rate: 1.28, g: 'male', gemini: 'Iapetus',
      style: 'Speak as a high-energy Korean YouTube creator in his 20s: fast tempo, strong stress on key words, hook-style delivery that keeps viewers watching. Native Korean pronunciation.',
      demo: '자, 지금부터 이 상품의 진짜 가치를 보여드릴게요!' },
    { id: 'v10', name: '진중한 다큐 성우', badge: '남 · 40대', tone: '다큐', desc: '느리고 깊은 저음', pitch: 0.72, rate: 0.82, g: 'male', gemini: 'Algenib',
      style: 'Speak as a Korean documentary voice actor in his 40s: deep gravelly low voice, very slow and weighty, each sentence landing with gravity. Native Korean pronunciation.',
      demo: '수확에서 식탁까지, 사흘이면 충분합니다.' }
  ].map(function (v) { v.sample = 'v' + v.id.slice(1) + '.mp3'; return v; });

  const FEMALE_HINT = ['female', '여성', 'yuna', 'heami', 'seoyeon', 'sunhi', 'jiyun', 'nari', 'sora', 'eunji', 'kyuri', '하나', '유나', '서연'];
  const MALE_HINT = ['male', '남성', 'minsu', 'jinho', 'hyun', '준', '민수'];

  let sysVoices = [];
  function refreshVoices() {
    try { sysVoices = window.speechSynthesis ? window.speechSynthesis.getVoices() : []; } catch (e) { sysVoices = []; }
  }
  if (window.speechSynthesis) {
    refreshVoices();
    try { window.speechSynthesis.addEventListener('voiceschanged', refreshVoices); } catch (e) {}
  }

  function pickVoice(gender) {
    const ko = sysVoices.filter(function (v) { return /^ko(-|_|$)/i.test(v.lang) || /Korean|한국/i.test(v.name); });
    if (!ko.length) return null;
    const female = ko.filter(function (v) { const n = (v.name || '').toLowerCase(); return FEMALE_HINT.some(function (h) { return n.indexOf(h) >= 0; }); });
    const male = ko.filter(function (v) { const n = (v.name || '').toLowerCase(); return MALE_HINT.some(function (h) { return n.indexOf(h) >= 0; }); });
    if (gender === 'female' && female.length) return female[0];
    if ((gender === 'male' || gender === 'child') && male.length) return male[0];
    if (female.length && !male.length) return female[0];
    if (male.length && !female.length) return male[0];
    return ko[0];
  }

  function findVoice(id) {
    for (let i = 0; i < VOICES.length; i++) if (VOICES[i].id === id) return VOICES[i];
    return VOICES[0];
  }

  let speaking = false;

  /* ---------- 오프라인 미리듣기 샘플 재생 (API 키 없이도 10종이 서로 다르게) ---------- */
  let sampleEl = null;
  let sampleId = '';

  function sampleUrl(id) {
    const v = findVoice(id);
    if (!v.sample) return '';
    const base = (SB.assetBase || '');
    return base + v.sample;
  }

  function stopSample() {
    if (!sampleEl) return;
    try { sampleEl.pause(); sampleEl.currentTime = 0; } catch (e) {}
    sampleEl.onended = null;
    sampleEl.onerror = null;
    sampleEl = null;
    sampleId = '';
  }

  function playSample(id, speed, onEnd) {
    return new Promise(function (resolve) {
      const url = sampleUrl(id);
      if (!url) return resolve(false);
      stopSample();
      try { window.speechSynthesis && window.speechSynthesis.cancel(); } catch (e) {}
      const a = new Audio(url);
      a.preload = 'auto';
      // playbackRate는 피치를 유지한 채 속도만 바꾼다(영상 나레이션과 같은 방식)
      a.playbackRate = clamp(Number(speed) || 1, 0.5, 2);
      a.preservesPitch = true;
      a.onended = function () { sampleEl = null; sampleId = ''; if (onEnd) onEnd(); };
      a.onerror = function () { sampleEl = null; sampleId = ''; resolve(false); };
      sampleEl = a;
      sampleId = findVoice(id).id;
      a.play().then(function () { resolve(true); }).catch(function () {
        sampleEl = null; sampleId = ''; resolve(false);
      });
    });
  }

  function stopAll() {
    stopSample();
    stopSpeak();
  }

  /* speed: 0.75 ~ 1.5 (성우 고유 톤에 곱해진다) */
  function speak(text, id, onEnd, speed) {
    if (!window.speechSynthesis) return false;
    const v = findVoice(id);
    const mul = clamp(Number(speed) || 1, 0.5, 2);
    try { window.speechSynthesis.cancel(); } catch (e) {}
    const u = new SpeechSynthesisUtterance(String(text || '').slice(0, 400));
    u.lang = 'ko-KR';
    u.pitch = clamp(v.pitch, 0.5, 2);
    u.rate = clamp(v.rate * mul, 0.5, 2);
    u.volume = 1;
    const sv = pickVoice(v.g);
    if (sv) u.voice = sv;
    u.onend = function () { speaking = false; if (onEnd) onEnd(); };
    u.onerror = function () { speaking = false; if (onEnd) onEnd(); };
    speaking = true;
    window.speechSynthesis.speak(u);
    return true;
  }

  function stopSpeak() {
    speaking = false;
    try { window.speechSynthesis && window.speechSynthesis.cancel(); } catch (e) {}
  }

  /* =====================================================================
     7) 공개 API (기존 호출부와 호환)
     ===================================================================== */
  SB.audio = {
    tracks: TRACKS,
    cats: CATS,
    findTrack: findTrack,
    play: startTrack,
    stop: stop,
    current: function () { return A.playing ? A.playing.T.id : ''; },
    last: function () { return A.lastId; },
    setVolume: setVolume,
    volume: function () { return A.volume; },
    beginRecording: beginRecording,
    endRecording: endRecording,
    ensure: ensureCtx,
    playBuffer: playBuffer,
    stretch: timeStretch,
    renderOffline: renderOffline,
    _diag: { I: I, A: A, buildGraph: buildGraph, scheduleBar: scheduleBar, findTrack: findTrack },
    ctx: function () { return A.ctx; },
    resume: function () { if (A.ctx && A.ctx.state === 'suspended') { try { A.ctx.resume(); } catch (e) {} } }
  };

  SB.voice = {
    list: VOICES,
    find: findVoice,
    speak: speak,
    stop: stopAll,
    playSample: playSample,
    stopSample: stopSample,
    sampleUrl: sampleUrl,
    playingSample: function () { return sampleId; },
    isSpeaking: function () { return speaking || !!sampleEl; },
    systemVoices: function () { return sysVoices.slice(); }
  };
})();
