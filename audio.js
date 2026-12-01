/* =========================================================================
   셀러부스트 AI — audio.js
   모듈 C : 배경음악 30곡 실시간 신디사이저 + 성우 목소리 10종
   - BGM은 Web Audio로 그 자리에서 합성 → 저작권·CORS·외부 URL 문제 없음
   - 렌더링 시 MediaStreamAudioDestinationNode로 연결해 .webm에 오디오가 함께 녹음됨
   ========================================================================= */
(function () {
  'use strict';
  const SB = window.SB = window.SB || {};

  /* =====================================================================
     1) 배경음악 30곡 — 카테고리 5 × 6곡
     ===================================================================== */
  function mk(o) {
    const base = {
      bpm: 112, root: 57, chords: [[0, 4, 7, 11], [5, 9, 12, 16], [7, 11, 14, 17], [0, 4, 7, 11]],
      lead: 'pluck', arp: 'x.x.x.x.x.x.x.x.', bass: 'x.....x...x.....',
      drums: { k: 'x.......x.......', s: '....x.......x...', h: 'x.x.x.x.x.x.x.x.' },
      texture: 'none', bright: 2600, rev: 0.22, pad: false, gain: 0.9, swing: 0
    };
    for (const k in o) base[k] = o[k];
    return base;
  }

  const TRACKS = [
    /* ---- 1. 신나는 커머스 · 특가 ---- */
    mk({ id: 'm01', name: '골드 러시', cat: 'commerce', tag: '특가·세일', bpm: 128, root: 60, lead: 'saw', bright: 3600, gain: 0.86,
      chords: [[0, 4, 7, 12], [7, 11, 14, 19], [9, 12, 16, 21], [5, 9, 12, 17]], arp: 'x.x.xxx.x.x.xxx.', drums: { k: 'x..x..x.x..x..x.', s: '....x.......x...', h: 'xxxxxxxxxxxxxxxx' } }),
    mk({ id: 'm02', name: '핫딜 펀치', cat: 'commerce', tag: '임팩트', bpm: 134, root: 62, lead: 'pluck', bright: 3200, pad: true, gain: 0.88,
      chords: [[0, 3, 7, 10], [8, 12, 15, 19], [5, 8, 12, 15], [3, 7, 10, 14]], arp: 'xx.xx.xxx.x.xxx.', drums: { k: 'x...x...x...x..x', s: '....x.......x...', h: 'x.x.x.x.x.x.x.xx' } }),
    mk({ id: 'm03', name: '쇼핑 타임', cat: 'commerce', tag: '밝은 팝', bpm: 120, root: 65, lead: 'bell', bright: 3000, gain: 0.9,
      chords: [[0, 4, 7, 12], [5, 9, 12, 16], [7, 11, 14, 19], [2, 5, 9, 14]], arp: '.x.x.x.x.x.x.x.x', drums: { k: 'x.....x.x.....x.', s: '....x.......x...', h: 'x.x.x.x.x.x.x.x.' } }),
    mk({ id: 'm04', name: '세일 브레이커', cat: 'commerce', tag: '강한 비트', bpm: 140, root: 58, lead: 'saw', bright: 4200, gain: 0.84,
      chords: [[0, 3, 7, 12], [5, 8, 12, 15], [10, 14, 17, 22], [7, 10, 14, 19]], arp: 'x.xx.x.xx.xx.x.x', drums: { k: 'x..xx...x..xx...', s: '....x.......x..x', h: 'xxxxxxxxxxxxxxxx' } }),
    mk({ id: 'm05', name: '원더 프라이스', cat: 'commerce', tag: '경쾌한 신스', bpm: 124, root: 63, lead: 'pluck', bright: 3400, gain: 0.9, pad: true,
      chords: [[0, 4, 7, 11], [9, 12, 16, 19], [5, 9, 12, 16], [7, 11, 14, 18]], arp: 'x.x.x.xxx.x.x.x.', drums: { k: 'x...x..xx...x...', s: '....x.......x...', h: 'x.x.x.x.x.x.x.x.' } }),
    mk({ id: 'm06', name: '스파크 세일', cat: 'commerce', tag: '짧고 강렬', bpm: 146, root: 61, lead: 'bell', bright: 3800, gain: 0.82,
      chords: [[0, 4, 7, 12], [7, 12, 16, 19], [5, 9, 12, 16], [3, 7, 10, 15]], arp: 'xxxx.xxx.xxx.xxx', drums: { k: 'x..x..x.x..x..x.', s: '....x.......x.xx', h: 'x.xxx.x.x.xxx.x.' } }),

    /* ---- 2. 감성 브이로그 · 일상 ---- */
    mk({ id: 'm07', name: '아침 안개', cat: 'vlog', tag: '잔잔한 피아노', bpm: 78, root: 60, lead: 'piano', bright: 2000, gain: 0.92, rev: 0.34, pad: true,
      chords: [[0, 4, 7, 11], [5, 9, 12, 16], [7, 11, 14, 18], [2, 5, 9, 14]], arp: 'x...x...x...x..x', bass: 'x.......x.......', drums: { k: 'x...............', s: '................', h: '................' } }),
    mk({ id: 'm08', name: '햇살 산책', cat: 'vlog', tag: '따뜻한 기타', bpm: 92, root: 62, lead: 'pluck', bright: 2400, gain: 0.92, rev: 0.3,
      chords: [[0, 4, 7, 12], [7, 11, 14, 19], [9, 12, 16, 21], [5, 9, 12, 16]], arp: 'x..x..x...x..x..', bass: 'x.......x.......', drums: { k: 'x.......x.......', s: '................', h: '..x...x...x...x.' } }),
    mk({ id: 'm09', name: '제주 바람', cat: 'vlog', tag: '산지·자연', bpm: 84, root: 59, lead: 'bell', bright: 2200, gain: 0.9, rev: 0.36, texture: 'wave',
      chords: [[0, 5, 7, 12], [3, 7, 10, 14], [5, 9, 12, 17], [0, 5, 9, 12]], arp: 'x...x.x...x...x.', bass: 'x.......x.......', drums: { k: 'x...............', s: '................', h: '....x.......x...' } }),
    mk({ id: 'm10', name: '느린 오후', cat: 'vlog', tag: '로파이 감성', bpm: 74, root: 58, lead: 'piano', bright: 1700, gain: 0.9, rev: 0.3, texture: 'vinyl',
      chords: [[0, 3, 7, 10], [5, 8, 12, 15], [8, 12, 15, 19], [3, 7, 10, 15]], arp: 'x..x...x..x...x.', bass: 'x.......x.......', drums: { k: 'x.......x.......', s: '....x.......x...', h: '..x...x...x...x.' } }),
    mk({ id: 'm11', name: '포근한 부엌', cat: 'vlog', tag: '요리·살림', bpm: 96, root: 64, lead: 'pluck', bright: 2300, gain: 0.92, rev: 0.26,
      chords: [[0, 5, 9, 12], [7, 11, 14, 19], [5, 9, 12, 16], [0, 4, 7, 12]], arp: 'x.x..x.x.x.x..x.', bass: 'x.....x...x.....', drums: { k: 'x.......x.......', s: '....x.......x...', h: 'x.x.x.x.x.x.x.x.' } }),
    mk({ id: 'm12', name: '노을 필름', cat: 'vlog', tag: '영화 같은', bpm: 70, root: 56, lead: 'piano', bright: 1900, gain: 0.95, rev: 0.42, pad: true,
      chords: [[0, 4, 7, 11], [8, 12, 15, 19], [5, 9, 12, 16], [3, 7, 10, 14]], arp: 'x......x..x.....', bass: 'x...............', drums: { k: 'x...............', s: '................', h: '................' } }),

    /* ---- 3. 트렌디 · 숏폼 ---- */
    mk({ id: 'm13', name: '시티 팝 루프', cat: 'trendy', tag: '시티팝', bpm: 116, root: 61, lead: 'saw', bright: 3000, gain: 0.86,
      chords: [[0, 4, 7, 11], [9, 12, 16, 19], [5, 9, 12, 17], [7, 11, 14, 18]], arp: 'x.xx.x.xx.xx.x.x', drums: { k: 'x...x...x...x...', s: '....x.......x...', h: 'x.xxx.x.x.xxx.x.' } }),
    mk({ id: 'm14', name: '네온 스텝', cat: 'trendy', tag: '일렉트로', bpm: 124, root: 57, lead: 'bell', bright: 3600, gain: 0.84, pad: true,
      chords: [[0, 3, 7, 10], [7, 10, 14, 17], [5, 8, 12, 15], [3, 7, 10, 13]], arp: 'xx.xx.xx.xx.xx.x', drums: { k: 'x..x..x.x..x..x.', s: '....x.......x...', h: 'xxxxxxxxxxxxxxxx' } }),
    mk({ id: 'm15', name: '로파이 키친', cat: 'trendy', tag: '로파이', bpm: 82, root: 55, lead: 'piano', bright: 1500, gain: 0.92, rev: 0.28, texture: 'vinyl',
      chords: [[0, 3, 7, 10], [8, 12, 15, 18], [5, 8, 12, 15], [3, 7, 10, 14]], arp: 'x..x..x.x..x..x.', bass: 'x.....x...x.....', drums: { k: 'x.....x...x.....', s: '....x.......x...', h: '..x...x...x...x.' } }),
    mk({ id: 'm16', name: '펑크 비트', cat: 'trendy', tag: '펑크·힙합', bpm: 100, root: 53, lead: 'saw', bright: 2400, gain: 0.86,
      chords: [[0, 3, 7, 10], [0, 3, 7, 10], [5, 8, 12, 15], [3, 7, 10, 14]], arp: 'x.....x.x.......', bass: 'x...x.....x...x.', drums: { k: 'x..x....x..x....', s: '....x.......x...', h: 'x.x.x.x.x.x.x.xx' } }),
    mk({ id: 'm17', name: '글리치 팝', cat: 'trendy', tag: '숏폼 트렌드', bpm: 130, root: 66, lead: 'pluck', bright: 3800, gain: 0.84,
      chords: [[0, 4, 7, 12], [2, 5, 9, 14], [5, 9, 12, 17], [7, 11, 14, 19]], arp: 'x.xx..x.x.xx..x.', drums: { k: 'x..x..x...x..x..', s: '....x.......x...', h: 'x.xxx.xxx.xxx.xx' } }),
    mk({ id: 'm18', name: '딥 하우스 컷', cat: 'trendy', tag: '하우스', bpm: 122, root: 56, lead: 'pad', bright: 2200, gain: 0.88, pad: true,
      chords: [[0, 3, 7, 10], [5, 7, 10, 14], [8, 12, 15, 19], [3, 7, 10, 14]], arp: 'x...x...x...x...', drums: { k: 'x...x...x...x...', s: '....x.......x...', h: '..x...x...x...x.' } }),

    /* ---- 4. 고급 · 다큐 · 브랜드 ---- */
    mk({ id: 'm19', name: '브랜드 스토리', cat: 'premium', tag: '브랜드 필름', bpm: 72, root: 60, lead: 'piano', bright: 2100, gain: 0.95, rev: 0.4, pad: true,
      chords: [[0, 4, 7, 11], [7, 11, 14, 18], [9, 12, 16, 19], [5, 9, 12, 16]], arp: 'x.......x..x....', bass: 'x...............', drums: { k: 'x...............', s: '................', h: '................' } }),
    mk({ id: 'm20', name: '다큐 어쿠스틱', cat: 'premium', tag: '다큐멘터리', bpm: 88, root: 57, lead: 'pluck', bright: 2200, gain: 0.93, rev: 0.3,
      chords: [[0, 5, 7, 12], [5, 9, 12, 16], [3, 7, 10, 15], [0, 5, 9, 12]], arp: 'x..x..x...x...x.', bass: 'x.......x.......', drums: { k: 'x...............', s: '................', h: '....x.......x...' } }),
    mk({ id: 'm21', name: '실크 피아노', cat: 'premium', tag: '우아한', bpm: 66, root: 63, lead: 'piano', bright: 2000, gain: 0.96, rev: 0.45, pad: true,
      chords: [[0, 4, 7, 11], [5, 9, 12, 16], [8, 12, 15, 19], [3, 7, 10, 14]], arp: 'x......x.....x..', bass: 'x...............', drums: { k: '................', s: '................', h: '................' } }),
    mk({ id: 'm22', name: '코퍼레이트', cat: 'premium', tag: '기업·신뢰', bpm: 100, root: 55, lead: 'bell', bright: 2500, gain: 0.92, rev: 0.26,
      chords: [[0, 7, 12, 16], [5, 9, 12, 17], [7, 11, 14, 19], [0, 7, 12, 16]], arp: 'x...x...x...x...', bass: 'x.......x.......', drums: { k: 'x.......x.......', s: '....x.......x...', h: 'x.x.x.x.x.x.x.x.' } }),
    mk({ id: 'm23', name: '갤러리', cat: 'premium', tag: '미니멀', bpm: 76, root: 64, lead: 'bell', bright: 2400, gain: 0.94, rev: 0.4,
      chords: [[0, 4, 7, 12], [2, 7, 11, 14], [5, 9, 12, 17], [0, 4, 9, 12]], arp: 'x.....x...x.....', bass: 'x...............', drums: { k: '................', s: '................', h: '................' } }),
    mk({ id: 'm24', name: '시네마 스트링', cat: 'premium', tag: '웅장한', bpm: 68, root: 52, lead: 'pad', bright: 1800, gain: 0.9, rev: 0.5, pad: true,
      chords: [[0, 7, 12, 15], [5, 8, 12, 17], [3, 7, 10, 15], [0, 7, 12, 19]], arp: 'x.......x.......', bass: 'x...............', drums: { k: 'x...............', s: '................', h: '................' } }),

    /* ---- 5. 계절 · 전통 · 푸드 ---- */
    mk({ id: 'm25', name: '설날 가락', cat: 'season', tag: '명절·전통', bpm: 118, root: 62, lead: 'gayageum', bright: 3000, gain: 0.86,
      chords: [[0, 5, 9, 12], [3, 7, 10, 15], [0, 5, 9, 12], [7, 10, 14, 17]], arp: 'x.xx.x.xx.x.xx.x', bass: 'x...x...x...x...', drums: { k: 'x...x...x...x...', s: '....x.......x...', h: '..x...x...x...x.' } }),
    mk({ id: 'm26', name: '가야금 산조', cat: 'season', tag: '한국적 감성', bpm: 84, root: 59, lead: 'gayageum', bright: 2600, gain: 0.9, rev: 0.36,
      chords: [[0, 5, 7, 12], [0, 5, 7, 12], [3, 8, 10, 15], [0, 5, 7, 12]], arp: 'x...x.x.x...x.x.', bass: 'x.......x.......', drums: { k: 'x...............', s: '................', h: '....x.......x...' } }),
    mk({ id: 'm27', name: '봄비', cat: 'season', tag: '봄·산뜻', bpm: 92, root: 65, lead: 'bell', bright: 2800, gain: 0.92, rev: 0.3, texture: 'rain',
      chords: [[0, 4, 7, 12], [5, 9, 12, 16], [2, 7, 11, 14], [7, 11, 14, 19]], arp: 'x.x...x.x.x...x.', bass: 'x.......x.......', drums: { k: '................', s: '................', h: '..x...x...x...x.' } }),
    mk({ id: 'm28', name: '여름 파도', cat: 'season', tag: '여름·청량', bpm: 108, root: 60, lead: 'pluck', bright: 2900, gain: 0.9, rev: 0.28, texture: 'wave',
      chords: [[0, 4, 7, 12], [7, 11, 14, 19], [5, 9, 12, 17], [2, 7, 9, 14]], arp: 'x.x.x.x.x.x.x.x.', bass: 'x.....x...x.....', drums: { k: 'x.......x.......', s: '....x.......x...', h: 'x.x.x.x.x.x.x.x.' } }),
    mk({ id: 'm29', name: '가을 수확', cat: 'season', tag: '가을·풍요', bpm: 96, root: 58, lead: 'pluck', bright: 2400, gain: 0.92, rev: 0.26,
      chords: [[0, 4, 7, 11], [5, 9, 12, 15], [7, 11, 14, 18], [0, 4, 7, 12]], arp: 'x..x.x..x..x.x..', bass: 'x.......x.......', drums: { k: 'x.......x.......', s: '....x.......x...', h: '..x...x...x...x.' } }),
    mk({ id: 'm30', name: '겨울 난롯가', cat: 'season', tag: '겨울·포근', bpm: 72, root: 56, lead: 'piano', bright: 1900, gain: 0.95, rev: 0.42, pad: true,
      chords: [[0, 4, 7, 11], [8, 12, 15, 19], [5, 8, 12, 16], [3, 7, 10, 15]], arp: 'x......x..x.....', bass: 'x...............', drums: { k: 'x...............', s: '................', h: '................' } })
  ];

  const CATS = [
    { id: 'all', label: '전체 30' },
    { id: 'commerce', label: '🔥 커머스·특가' },
    { id: 'vlog', label: '🌿 감성·브이로그' },
    { id: 'trendy', label: '⚡ 트렌디·숏폼' },
    { id: 'premium', label: '💎 고급·브랜드' },
    { id: 'season', label: '🍊 계절·푸드' }
  ];

  /* =====================================================================
     2) 오디오 엔진
     ===================================================================== */
  const A = {
    ctx: null, master: null, comp: null, rev: null, volume: 0.55,
    playing: null, timer: 0, recDest: null, noise: null, lastId: ''
  };

  function AC() { return window.AudioContext || window.webkitAudioContext; }

  function noiseBuffer(ctx) {
    if (A.noise && A.noise.sampleRate === ctx.sampleRate) return A.noise;
    const len = Math.floor(ctx.sampleRate * 2);
    const buf = ctx.createBuffer(1, len, ctx.sampleRate);
    const d = buf.getChannelData(0);
    for (let i = 0; i < len; i++) d[i] = Math.random() * 2 - 1;
    A.noise = buf;
    return buf;
  }

  function ensureCtx() {
    const Ctor = AC();
    if (!Ctor) return null;
    if (!A.ctx) {
      try { A.ctx = new Ctor(); } catch (e) { return null; }
      A.master = A.ctx.createGain();
      A.master.gain.value = A.volume;
      A.comp = A.ctx.createDynamicsCompressor();
      A.comp.threshold.value = -14; A.comp.knee.value = 26; A.comp.ratio.value = 3.2;
      A.comp.attack.value = 0.004; A.comp.release.value = 0.22;
      A.master.connect(A.comp);
      A.comp.connect(A.ctx.destination);
      // 리버브
      const len = Math.floor(A.ctx.sampleRate * 1.9);
      const ir = A.ctx.createBuffer(2, len, A.ctx.sampleRate);
      for (let ch = 0; ch < 2; ch++) {
        const d = ir.getChannelData(ch);
        for (let i = 0; i < len; i++) d[i] = (Math.random() * 2 - 1) * Math.pow(1 - i / len, 3.4);
      }
      const conv = A.ctx.createConvolver();
      conv.buffer = ir;
      const rg = A.ctx.createGain(); rg.gain.value = 0.5;
      conv.connect(rg); rg.connect(A.master);
      A.rev = conv;
    }
    if (A.ctx.state === 'suspended') { try { A.ctx.resume(); } catch (e) {} }
    return A.ctx;
  }

  function send(node, amount) {
    if (!A.rev || !amount) return;
    const g = A.ctx.createGain();
    g.gain.value = amount;
    node.connect(g); g.connect(A.rev);
  }

  function midi(n) { return 440 * Math.pow(2, (n - 69) / 12); }

  /* ---- 악기 ---- */
  const INST = {
    kick(t, v, bus) {
      const c = A.ctx, o = c.createOscillator(), g = c.createGain();
      o.type = 'sine';
      o.frequency.setValueAtTime(165, t);
      o.frequency.exponentialRampToValueAtTime(46, t + 0.14);
      g.gain.setValueAtTime(0.0001, t);
      g.gain.linearRampToValueAtTime(v, t + 0.006);
      g.gain.exponentialRampToValueAtTime(0.0001, t + 0.34);
      o.connect(g); g.connect(bus); o.start(t); o.stop(t + 0.38);
    },
    snare(t, v, bus) {
      const c = A.ctx, s = c.createBufferSource(), f = c.createBiquadFilter(), g = c.createGain();
      s.buffer = noiseBuffer(c);
      f.type = 'bandpass'; f.frequency.value = 1900; f.Q.value = 0.8;
      g.gain.setValueAtTime(0.0001, t);
      g.gain.linearRampToValueAtTime(v, t + 0.004);
      g.gain.exponentialRampToValueAtTime(0.0001, t + 0.19);
      s.connect(f); f.connect(g); g.connect(bus);
      s.start(t); s.stop(t + 0.22);
      send(g, 0.25);
    },
    hat(t, v, bus) {
      const c = A.ctx, s = c.createBufferSource(), f = c.createBiquadFilter(), g = c.createGain();
      s.buffer = noiseBuffer(c);
      f.type = 'highpass'; f.frequency.value = 8200;
      g.gain.setValueAtTime(0.0001, t);
      g.gain.linearRampToValueAtTime(v, t + 0.002);
      g.gain.exponentialRampToValueAtTime(0.0001, t + 0.05);
      s.connect(f); f.connect(g); g.connect(bus);
      s.start(t); s.stop(t + 0.07);
    },
    bass(t, note, dur, v, bus) {
      const c = A.ctx, o = c.createOscillator(), o2 = c.createOscillator(), f = c.createBiquadFilter(), g = c.createGain();
      o.type = 'triangle'; o.frequency.value = midi(note);
      o2.type = 'sine'; o2.frequency.value = midi(note - 12);
      f.type = 'lowpass'; f.frequency.value = 520;
      g.gain.setValueAtTime(0.0001, t);
      g.gain.linearRampToValueAtTime(v, t + 0.012);
      g.gain.exponentialRampToValueAtTime(0.0001, t + Math.max(0.16, dur * 0.92));
      o.connect(f); o2.connect(f); f.connect(g); g.connect(bus);
      o.start(t); o2.start(t); o.stop(t + dur + 0.05); o2.stop(t + dur + 0.05);
    },
    pluck(t, note, dur, v, bus, bright) {
      const c = A.ctx, o = c.createOscillator(), o2 = c.createOscillator(), f = c.createBiquadFilter(), g = c.createGain();
      o.type = 'triangle'; o.frequency.value = midi(note);
      o2.type = 'sine'; o2.frequency.value = midi(note) * 2;
      f.type = 'lowpass';
      f.frequency.setValueAtTime(Math.min(bright || 4000, 9000), t);
      f.frequency.exponentialRampToValueAtTime(900, t + 0.28);
      g.gain.setValueAtTime(0.0001, t);
      g.gain.linearRampToValueAtTime(v, t + 0.006);
      g.gain.exponentialRampToValueAtTime(0.0001, t + Math.min(1.2, Math.max(0.2, dur * 1.6)));
      o.connect(f); o2.connect(f); f.connect(g); g.connect(bus);
      o.start(t); o2.start(t); o.stop(t + 1.3); o2.stop(t + 1.3);
      send(g, 0.2);
    },
    bell(t, note, dur, v, bus) {
      const c = A.ctx, g = c.createGain();
      const parts = [[1, 1], [2.01, 0.42], [3.02, 0.16]];
      g.gain.setValueAtTime(0.0001, t);
      g.gain.linearRampToValueAtTime(v, t + 0.004);
      g.gain.exponentialRampToValueAtTime(0.0001, t + Math.max(0.4, dur * 2.2));
      parts.forEach(function (p) {
        const o = c.createOscillator();
        const og = c.createGain(); og.gain.value = p[1];
        o.type = 'sine'; o.frequency.value = midi(note) * p[0];
        o.connect(og); og.connect(g);
        o.start(t); o.stop(t + Math.max(0.5, dur * 2.3));
      });
      g.connect(bus); send(g, 0.3);
    },
    piano(t, note, dur, v, bus) {
      const c = A.ctx, g = c.createGain();
      g.gain.setValueAtTime(0.0001, t);
      g.gain.linearRampToValueAtTime(v, t + 0.012);
      g.gain.exponentialRampToValueAtTime(0.0001, t + Math.max(0.5, dur * 2.4));
      [[1, 1, 'sine'], [2, 0.34, 'sine'], [3, 0.12, 'triangle'], [4.01, 0.06, 'sine']].forEach(function (p) {
        const o = c.createOscillator(), og = c.createGain();
        og.gain.value = p[1];
        o.type = p[2]; o.frequency.value = midi(note) * p[0];
        o.connect(og); og.connect(g);
        o.start(t); o.stop(t + Math.max(0.6, dur * 2.5));
      });
      g.connect(bus); send(g, 0.34);
    },
    saw(t, note, dur, v, bus, bright) {
      const c = A.ctx, o = c.createOscillator(), f = c.createBiquadFilter(), g = c.createGain();
      o.type = 'sawtooth'; o.frequency.value = midi(note);
      f.type = 'lowpass';
      f.frequency.setValueAtTime(bright || 3200, t);
      f.frequency.exponentialRampToValueAtTime(1100, t + 0.3);
      g.gain.setValueAtTime(0.0001, t);
      g.gain.linearRampToValueAtTime(v, t + 0.005);
      g.gain.exponentialRampToValueAtTime(0.0001, t + Math.max(0.18, dur * 1.4));
      o.connect(f); f.connect(g); g.connect(bus);
      o.start(t); o.stop(t + Math.max(0.3, dur * 1.5));
      send(g, 0.16);
    },
    gayageum(t, note, dur, v, bus) {
      const c = A.ctx, o = c.createOscillator(), f = c.createBiquadFilter(), g = c.createGain(), lfo = c.createOscillator(), lg = c.createGain();
      o.type = 'sawtooth';
      const base = midi(note);
      o.frequency.setValueAtTime(base * 0.94, t);
      o.frequency.exponentialRampToValueAtTime(base, t + 0.09);
      f.type = 'lowpass'; f.frequency.value = 2600; f.Q.value = 4;
      lfo.frequency.value = 6.2; lg.gain.value = base * 0.012;
      lfo.connect(lg); lg.connect(o.frequency);
      g.gain.setValueAtTime(0.0001, t);
      g.gain.linearRampToValueAtTime(v, t + 0.005);
      g.gain.exponentialRampToValueAtTime(0.0001, t + Math.max(0.5, dur * 2.2));
      o.connect(f); f.connect(g); g.connect(bus);
      o.start(t); lfo.start(t); o.stop(t + Math.max(0.6, dur * 2.3)); lfo.stop(t + Math.max(0.6, dur * 2.3));
      send(g, 0.3);
    },
    pad(t, notes, dur, v, bus, bright) {
      const c = A.ctx, g = c.createGain(), f = c.createBiquadFilter();
      f.type = 'lowpass'; f.frequency.value = bright || 1800; f.Q.value = 0.6;
      g.gain.setValueAtTime(0.0001, t);
      g.gain.linearRampToValueAtTime(v, t + Math.min(1.2, dur * 0.35));
      g.gain.setValueAtTime(v, t + dur * 0.6);
      g.gain.exponentialRampToValueAtTime(0.0001, t + dur + 0.9);
      notes.forEach(function (n) {
        [-6, 6].forEach(function (cents) {
          const o = c.createOscillator(), og = c.createGain();
          o.type = 'sawtooth';
          o.frequency.value = midi(n);
          o.detune.value = cents;
          og.gain.value = 1 / (notes.length * 3);
          o.connect(og); og.connect(f);
          o.start(t); o.stop(t + dur + 1);
        });
      });
      f.connect(g); g.connect(bus); send(g, 0.4);
    }
  };

  function startTexture(st) {
    const c = A.ctx, kind = st.T.texture;
    if (!kind || kind === 'none') return;
    const src = c.createBufferSource();
    src.buffer = noiseBuffer(c); src.loop = true;
    const f = c.createBiquadFilter();
    const g = c.createGain();
    if (kind === 'vinyl') { f.type = 'bandpass'; f.frequency.value = 2400; f.Q.value = 0.4; g.gain.value = 0.012; }
    else if (kind === 'rain') { f.type = 'highpass'; f.frequency.value = 3200; g.gain.value = 0.016; }
    else if (kind === 'wave') { f.type = 'lowpass'; f.frequency.value = 520; g.gain.value = 0.05; }
    else { f.type = 'bandpass'; f.frequency.value = 900; g.gain.value = 0.01; }
    src.connect(f); f.connect(g); g.connect(A.master);
    if (kind === 'wave') {
      const lfo = c.createOscillator(), lg = c.createGain();
      lfo.frequency.value = 0.16; lg.gain.value = 0.03;
      lfo.connect(lg); lg.connect(g.gain);
      lfo.start();
      st.extra = [lfo];
    }
    src.start();
    st.texture = src;
  }

  function findTrack(id) {
    for (let i = 0; i < TRACKS.length; i++) if (TRACKS[i].id === id) return TRACKS[i];
    return TRACKS[0];
  }

  function playStep(st, step, t) {
    const T = st.T;
    const c = A.ctx;
    const bar = Math.floor(step / 16), s = step % 16;
    const chord = T.chords[bar % T.chords.length];
    const stepDur = 60 / T.bpm / 4;
    const bus = A.master;

    if (T.drums.k && T.drums.k[s] === 'x') INST.kick(t, 0.85 * T.gain, bus);
    if (T.drums.s && T.drums.s[s] === 'x') INST.snare(t, 0.32 * T.gain, bus);
    if (T.drums.h && T.drums.h[s] === 'x') INST.hat(t, (s % 4 === 0 ? 0.14 : 0.09) * T.gain, bus);

    if (T.bass && T.bass[s] === 'x') {
      INST.bass(t, T.root + chord[0] - 12, stepDur * 1.9, 0.3 * T.gain, bus);
    }

    if (s === 0 && T.pad) {
      const notes = chord.slice(0, 3).map(function (n) { return T.root + 12 + n; });
      INST.pad(t, notes, stepDur * 16 * 0.98, 0.075 * T.gain, bus, T.bright * 0.7);
    }

    const pat = T.arp || '';
    if (pat[s] === 'x') {
      const idx = st.arpIdx++ % chord.length;
      const oct = Math.floor((st.arpIdx / chord.length) % 2) * 12;
      const note = T.root + 12 + chord[idx] + (idx === 0 ? 0 : 0) + oct;
      const dur = stepDur * (T.lead === 'piano' ? 3 : 1.6);
      const v = 0.2 * T.gain;
      if (T.lead === 'bell') INST.bell(t, note, dur, v, bus);
      else if (T.lead === 'piano') INST.piano(t, note, dur, v, bus);
      else if (T.lead === 'saw') INST.saw(t, note, dur, v, bus, T.bright);
      else if (T.lead === 'gayageum') INST.gayageum(t, note, dur, v, bus);
      else if (T.lead === 'pad') INST.pad(t, [note], stepDur * 6, 0.06, bus, T.bright);
      else INST.pluck(t, note, dur, v, bus, T.bright);
    }
  }

  function schedule(st) {
    if (!A.ctx || st !== A.playing) return;
    const T = st.T;
    const stepDur = 60 / T.bpm / 4;
    const horizon = A.ctx.currentTime + 0.16;
    let guard = 0;
    while (st.nextTime < horizon && guard++ < 64) {
      playStep(st, st.step, st.nextTime);
      st.step++;
      st.nextTime += stepDur;
    }
  }

  function startTrack(id) {
    const ctx = ensureCtx();
    if (!ctx) return false;
    stop();
    const T = findTrack(id);
    const st = { T: T, step: 0, arpIdx: 0, nextTime: ctx.currentTime + 0.1, timer: 0, texture: null, extra: [] };
    A.playing = st;
    A.lastId = T.id;
    try { startTexture(st); } catch (e) {}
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
    A.volume = Math.max(0, Math.min(1, Number(v)));
    if (A.master) {
      try { A.master.gain.setTargetAtTime(A.volume, A.ctx.currentTime, 0.05); }
      catch (e) { A.master.gain.value = A.volume; }
    }
  }

  function beginRecording() {
    const ctx = ensureCtx();
    if (!ctx || !ctx.createMediaStreamDestination) return null;
    try {
      A.recDest = ctx.createMediaStreamDestination();
      A.comp.connect(A.recDest);
      return A.recDest;
    } catch (e) { A.recDest = null; return null; }
  }

  function endRecording() {
    if (A.recDest) { try { A.comp.disconnect(A.recDest); } catch (e) {} A.recDest = null; }
  }

  /* =====================================================================
     3) 성우 목소리 10종
     ===================================================================== */
  const VOICES = [
    { id: 'v01', name: '활기찬 청년 남성', badge: '남 · 20대', tone: '쇼호스트', desc: '빠르고 힘 있게, 세일즈 톤', pitch: 1.02, rate: 1.14, g: 'male', gemini: 'Puck',
      demo: '이거, 오늘만 이 가격입니다. 지금 안 보면 후회하실 거예요!' },
    { id: 'v02', name: '차분한 나레이터 남성', badge: '남 · 30대', tone: '나레이션', desc: '정돈된 발음, 신뢰감', pitch: 0.96, rate: 0.95, g: 'male', gemini: 'Charon',
      demo: '제주 노지에서 자란 감귤을, 수확한 날 그대로 보내드립니다.' },
    { id: 'v03', name: '신뢰감 있는 중년 남성', badge: '남 · 40~50대', tone: '전문가', desc: '낮고 묵직한 설명 톤', pitch: 0.84, rate: 0.9, g: 'male', gemini: 'Fenrir',
      demo: '좋은 상품은 결국, 고르는 사람의 눈이 만듭니다.' },
    { id: 'v04', name: '발랄한 20대 여성', badge: '여 · 20대', tone: '숏폼', desc: '밝고 통통 튀는 톤', pitch: 1.2, rate: 1.12, g: 'female', gemini: 'Aoede',
      demo: '이거 진짜 대박이에요. 한 번 먹으면 또 사게 되는 맛!' },
    { id: 'v05', name: '따뜻한 중년 여성', badge: '여 · 40~50대', tone: '살림·요리', desc: '포근하고 정다운 말투', pitch: 1.02, rate: 0.93, g: 'female', gemini: 'Kore',
      demo: '우리 아이 간식으로는 이만한 게 없어요. 하나씩 챙겨 드세요.' },
    { id: 'v06', name: '똑부러진 아나운서 여성', badge: '여 · 30대', tone: '아나운서', desc: '정확한 발음, 깔끔한 전달', pitch: 1.06, rate: 1.0, g: 'female', gemini: 'Leda',
      demo: '구매 전에 확인해야 할 세 가지를 정리했습니다.' },
    { id: 'v07', name: '귀여운 어린이 (남)', badge: '아이 · 남', tone: '어린이', desc: '맑고 높은 목소리', pitch: 1.42, rate: 1.06, g: 'child', gemini: 'Puck',
      demo: '와! 이거 진짜 맛있어요. 하나만 먹어볼래요?' },
    { id: 'v08', name: '명랑한 어린이 (여)', badge: '아이 · 여', tone: '어린이', desc: '밝고 귀여운 톤', pitch: 1.62, rate: 1.08, g: 'child', gemini: 'Aoede',
      demo: '엄마, 이거 또 사줘! 정말 달콤해요.' },
    { id: 'v09', name: '텐션 높은 유튜버', badge: '남 · 20대', tone: '유튜버', desc: '빠른 템포, 강한 강조', pitch: 1.16, rate: 1.26, g: 'male', gemini: 'Puck',
      demo: '자, 지금부터 이 상품의 진짜 가치를 보여드릴 게요!' },
    { id: 'v10', name: '진중한 다큐 성우', badge: '남 · 40대', tone: '다큐', desc: '느리고 깊은 저음', pitch: 0.8, rate: 0.85, g: 'male', gemini: 'Orus',
      demo: '수확에서 식탁까지, 사흘이면 충분합니다.' }
  ];

  const FEMALE_HINT = ['female', '여성', 'yuna', 'heami', 'seoyeon', 'sunhi', 'jiyun', 'nari', 'sora', 'eunji', 'kyuri', '하나', '유나', '서연'];
  const MALE_HINT = ['male', '남성', 'minsu', 'jinho', 'hyun', '준', '민수'];

  let sysVoices = [];
  function refreshVoices() {
    try { sysVoices = window.speechSynthesis ? window.speechSynthesis.getVoices() : []; } catch (e) { sysVoices = []; }
  }
  if (window.speechSynthesis) {
    refreshVoices();
    window.speechSynthesis.addEventListener('voiceschanged', refreshVoices);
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

  function speak(text, id, onEnd) {
    if (!window.speechSynthesis) return false;
    const v = findVoice(id);
    try { window.speechSynthesis.cancel(); } catch (e) {}
    const u = new SpeechSynthesisUtterance(String(text || '').slice(0, 400));
    u.lang = 'ko-KR';
    u.pitch = v.pitch;
    u.rate = v.rate;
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

  /* ---- Gemini TTS 오디오 재생 (렌더링용 나레이션) ---- */
  function playBuffer(buffer, when) {
    const ctx = ensureCtx();
    if (!ctx || !buffer) return null;
    const src = ctx.createBufferSource();
    src.buffer = buffer;
    src.connect(A.master);
    const t = when || ctx.currentTime + 0.05;
    src.start(t);
    return src;
  }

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
    ctx: function () { return A.ctx; },
    resume: function () { if (A.ctx && A.ctx.state === 'suspended') { try { A.ctx.resume(); } catch (e) {} } }
  };

  SB.voice = {
    list: VOICES,
    find: findVoice,
    speak: speak,
    stop: stopSpeak,
    isSpeaking: function () { return speaking; }
  };
})();
