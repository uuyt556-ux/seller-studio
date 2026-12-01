/* =========================================================================
   셀러부스트 AI — fonts.js
   한국어 웹폰트 20종 · 선택 · 캔버스 로딩 보장
   ========================================================================= */
(function () {
  'use strict';
  const SB = window.SB = window.SB || {};

  /* weight: 캔버스에서 쓸 기본 굵기 (단일 굵기 폰트는 400) */
  const LIST = [
    { id: 'pretendard', name: '프리텐다드', sub: '깔끔한 기본 고딕', family: '"Pretendard"', w: 800, cat: 'gothic' },
    { id: 'notosans', name: '노토 산스', sub: '가독성 최고', family: '"Noto Sans KR"', w: 800, cat: 'gothic' },
    { id: 'gothic', name: '고딕 A1', sub: '부드러운 고딕', family: '"Gothic A1"', w: 800, cat: 'gothic' },
    { id: 'ibmplex', name: 'IBM 플렉스', sub: '정돈된 모던', family: '"IBM Plex Sans KR"', w: 700, cat: 'gothic' },
    { id: 'gowundodum', name: '고운돋움', sub: '따뜻한 본문', family: '"Gowun Dodum"', w: 400, cat: 'gothic' },
    { id: 'nanumgothic', name: '나눔고딕', sub: '익숙한 고딕', family: '"Nanum Gothic"', w: 800, cat: 'gothic' },
    { id: 'dongle', name: '동글', sub: '동글동글 귀여움', family: '"Dongle"', w: 400, cat: 'gothic' },

    { id: 'nanummyeongjo', name: '나눔명조', sub: '차분한 명조', family: '"Nanum Myeongjo"', w: 800, cat: 'serif' },
    { id: 'notoserif', name: '노토 세리프', sub: '고급스러운 명조', family: '"Noto Serif KR"', w: 700, cat: 'serif' },
    { id: 'gowunbatang', name: '고운바탕', sub: '정갈한 바탕', family: '"Gowun Batang"', w: 700, cat: 'serif' },
    { id: 'songmyung', name: '송명', sub: '전통적 명조', family: '"Song Myung"', w: 400, cat: 'serif' },

    { id: 'blackhan', name: '검은고딕', sub: '초강력 임팩트', family: '"Black Han Sans"', w: 400, cat: 'display' },
    { id: 'dohyeon', name: '도현', sub: '굵은 손맛 제목', family: '"Do Hyeon"', w: 400, cat: 'display' },
    { id: 'jua', name: '주아', sub: '귀여운 제목', family: '"Jua"', w: 400, cat: 'display' },
    { id: 'bagel', name: '베이글팻', sub: '통통 튀는 제목', family: '"Bagel Fat One"', w: 400, cat: 'display' },
    { id: 'gasoek', name: '가석', sub: '개성 있는 제목', family: '"Gasoek One"', w: 400, cat: 'display' },

    { id: 'nanumpen', name: '나눔손글씨 펜', sub: '손글씨 메모', family: '"Nanum Pen Script"', w: 400, cat: 'hand' },
    { id: 'nanumbrush', name: '나눔손글씨 붓', sub: '붓글씨 감성', family: '"Nanum Brush Script"', w: 400, cat: 'hand' },
    { id: 'gamja', name: '감자꽃', sub: '아기자기 손글씨', family: '"Gamja Flower"', w: 400, cat: 'hand' },
    { id: 'himelody', name: '하이멜로디', sub: '리듬감 있는 손글씨', family: '"Hi Melody"', w: 400, cat: 'hand' }
  ];

  const CAT = [
    { id: 'all', label: '전체' },
    { id: 'gothic', label: '고딕 · 본문' },
    { id: 'serif', label: '명조 · 고급' },
    { id: 'display', label: '제목 · 임팩트' },
    { id: 'hand', label: '손글씨 · 감성' }
  ];

  const FALLBACK = '"Pretendard","Noto Sans KR","Apple SD Gothic Neo","Malgun Gothic",sans-serif';
  const KEY = 'sb.font';
  let current = 'pretendard';

  function find(id) {
    for (let i = 0; i < LIST.length; i++) if (LIST[i].id === id) return LIST[i];
    return LIST[0];
  }

  function stack(id) {
    const f = find(id || current);
    if (f.id === 'pretendard') return FALLBACK;
    return f.family + ',' + FALLBACK;
  }

  function weight(id) { return find(id || current).w || 800; }

  // 폰트가 실제로 준비될 때까지 기다린다 (캔버스는 준비 전에 그리면 대체 폰트로 굳는다)
  function load(id) {
    const f = find(id);
    if (!document.fonts || !document.fonts.load) return Promise.resolve();
    const sample = '가나다라마바사ABC0123';
    const tries = [
      document.fonts.load((f.w || 400) + ' 64px ' + f.family, sample),
      document.fonts.load('900 64px ' + f.family, sample),
      document.fonts.load('400 64px ' + f.family, sample)
    ];
    return Promise.all(tries.map(function (p) { return p.catch(function () {}); }))
      .then(function () { return document.fonts.ready; })
      .catch(function () {})
      .then(function () { return true; });
  }

  function set(id) {
    current = find(id).id;
    try { localStorage.setItem(KEY, current); } catch (e) {}
    apply();
    return current;
  }

  function apply() {
    const f = find(current);
    const root = document.documentElement;
    if (root) {
      root.style.setProperty('--sb-title-font', stack(current));
      root.style.setProperty('--sb-title-weight', String(f.w || 800));
    }
  }

  function init() {
    let saved = '';
    try { saved = localStorage.getItem(KEY) || ''; } catch (e) {}
    current = find(saved || 'pretendard').id;
    apply();
  }

  SB.fonts = {
    list: LIST,
    cats: CAT,
    find: find,
    stack: stack,
    weight: weight,
    load: load,
    set: set,
    get: function () { return current; },
    init: init
  };

  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', init);
  else init();
})();
