/* =========================================================================
   셀러부스트 AI — fonts.js  v1.5
   한국어 웹폰트 20종 · 전부 서로 다른 개성(제목/붓/손글씨/명조/모던)
   · Google Fonts에서 실제 제공되고 CORS가 허용되는 폰트만 사용
   · document.fonts.load() 로 캔버스에 그리기 전에 실제 로딩을 보장
   · 로딩 성공 여부를 verify()로 확인 (대체 폰트로 뭉개지는 것 방지)
   ========================================================================= */
(function () {
  'use strict';
  const SB = window.SB = window.SB || {};

  /* ---------------------------------------------------------------
     20종 — 한눈에 봐도 확연히 다르게 보이는 조합
     display(제목·임팩트 5) / hand(붓·손글씨 8) / serif(명조 4) / gothic(모던 3)
     ※ 'Dokdo'와 'East Sea Dokdo'는 같은 서체(이름만 다름)라 중복을 피하고
        'Nanum Gothic Coding'(모노 타자기)을 넣어 픽셀 차이를 확실히 했다.
     --------------------------------------------------------------- */
  const LIST = [
    /* --- 제목 · 임팩트 --- */
    { id: 'blackhan',  name: '검은고딕',    sub: '초굵은 임팩트',     family: '"Black Han Sans"',      w: 400, cat: 'display' },
    { id: 'gasoek',    name: '가석',        sub: '각진 블록 제목',    family: '"Gasoek One"',          w: 400, cat: 'display' },
    { id: 'bagel',     name: '베이글팻',    sub: '통통 둥근 제목',    family: '"Bagel Fat One"',       w: 400, cat: 'display' },
    { id: 'dohyeon',   name: '도현',        sub: '좁고 굵은 제목',    family: '"Do Hyeon"',            w: 400, cat: 'display' },
    { id: 'jua',       name: '주아',        sub: '동글동글 제목',     family: '"Jua"',                 w: 400, cat: 'display' },

    /* --- 붓글씨 · 손글씨 --- */
    { id: 'nanumbrush',name: '나눔 붓',     sub: '힘 있는 붓글씨',    family: '"Nanum Brush Script"',  w: 400, cat: 'hand' },
    { id: 'nanumpen',  name: '나눔 펜',     sub: '가느다란 펜글씨',   family: '"Nanum Pen Script"',    w: 400, cat: 'hand' },
    { id: 'dokdo',     name: '독도',        sub: '거친 마커 붓',      family: '"East Sea Dokdo"',      w: 400, cat: 'hand' },
    { id: 'yeonsung',  name: '연성',        sub: '흘려 쓴 캘리',      family: '"Yeon Sung"',           w: 400, cat: 'hand' },
    { id: 'himelody',  name: '하이멜로디',  sub: '리듬 타는 손글씨',  family: '"Hi Melody"',           w: 400, cat: 'hand' },
    { id: 'gaegu',     name: '개구',        sub: '삐뚤빼뚤 연필',     family: '"Gaegu"',               w: 700, cat: 'hand' },
    { id: 'gamja',     name: '감자꽃',      sub: '아기자기 낙서',     family: '"Gamja Flower"',        w: 400, cat: 'hand' },
    { id: 'cute',      name: '큐트',        sub: '엉성한 크레파스',   family: '"Cute Font"',           w: 400, cat: 'hand' },

    /* --- 명조 · 세리프 --- */
    { id: 'notoserif', name: '노토 세리프', sub: '정제된 명조',       family: '"Noto Serif KR"',       w: 700, cat: 'serif' },
    { id: 'songmyung', name: '송명',        sub: '전통 신문 명조',    family: '"Song Myung"',          w: 400, cat: 'serif' },
    { id: 'gowunbatang',name:'고운바탕',    sub: '부드러운 바탕',     family: '"Gowun Batang"',        w: 700, cat: 'serif' },
    { id: 'hahmlet',   name: '함렛',        sub: '현대적 세리프',     family: '"Hahmlet"',             w: 700, cat: 'serif' },

    /* --- 모던 · 둥근 · 모노 --- */
    { id: 'gowundodum',name: '고운돋움',    sub: '가벼운 둥근 고딕',  family: '"Gowun Dodum"',         w: 400, cat: 'gothic' },
    { id: 'ibmplex',   name: 'IBM 플렉스',  sub: '각 잡힌 모던',      family: '"IBM Plex Sans KR"',    w: 700, cat: 'gothic' },
    { id: 'nanumcoding',name:'나눔 코딩',   sub: '타자기 모노',       family: '"Nanum Gothic Coding"', w: 700, cat: 'gothic' }
  ];

  const CAT = [
    { id: 'all', label: '전체 20' },
    { id: 'display', label: '제목 · 임팩트' },
    { id: 'hand', label: '붓 · 손글씨' },
    { id: 'serif', label: '명조 · 세리프' },
    { id: 'gothic', label: '모던 · 둥근' }
  ];

  const FALLBACK = '"Pretendard","Noto Sans KR","Apple SD Gothic Neo","Malgun Gothic",sans-serif';
  const DEFAULT = 'blackhan';
  const KEY = 'sb.font';
  const SAMPLE = '가나다 12,900원';
  let current = DEFAULT;

  function find(id) {
    for (let i = 0; i < LIST.length; i++) if (LIST[i].id === id) return LIST[i];
    return null;
  }

  function pick(id) { return find(id) || find(DEFAULT) || LIST[0]; }

  function stack(id) {
    const f = find(id || current);
    if (!f) return FALLBACK;
    return f.family + ',' + FALLBACK;
  }

  function weight(id) { return pick(id || current).w || 400; }

  /* 폰트가 실제로 로드될 때까지 기다린다 (캔버스는 준비 전에 그리면 대체 폰트로 굳는다) */
  function load(id) {
    const f = pick(id);
    if (!document.fonts || !document.fonts.load) return Promise.resolve(false);
    const sizes = [f.w || 400, 400, 700, 900];
    const jobs = sizes.map(function (wt) {
      return document.fonts.load(wt + ' 64px ' + f.family, SAMPLE).catch(function () { return null; });
    });
    return Promise.all(jobs).then(function () {
      return document.fonts.ready.catch(function () {});
    }).then(function () {
      try { return document.fonts.check((f.w || 400) + ' 64px ' + f.family, SAMPLE); }
      catch (e) { return false; }
    }).catch(function () { return false; });
  }

  /* 실제 로딩 여부 검사 — 대체 폰트로 렌더링되는 폰트를 찾아낸다 */
  function isLoaded(id) {
    const f = pick(id);
    if (!document.fonts || !document.fonts.check) return true;
    try { return document.fonts.check((f.w || 400) + ' 64px ' + f.family, SAMPLE); }
    catch (e) { return false; }
  }

  function status() {
    return LIST.map(function (f) { return { id: f.id, name: f.name, loaded: isLoaded(f.id) }; });
  }

  /* 20종을 순서대로 미리 받아 둔다 (그리드 미리보기가 진짜 글꼴로 보이도록) */
  let allPromise = null;
  function loadAll(onEach) {
    if (allPromise) return allPromise;
    allPromise = (async function () {
      const result = [];
      for (let i = 0; i < LIST.length; i++) {
        const ok = await load(LIST[i].id);
        result.push({ id: LIST[i].id, loaded: ok });
        if (onEach) { try { onEach(LIST[i], ok, i + 1, LIST.length); } catch (e) {} }
      }
      return result;
    })();
    return allPromise;
  }

  function set(id) {
    current = pick(id).id;
    try { localStorage.setItem(KEY, current); } catch (e) {}
    apply();
    return current;
  }

  function apply() {
    const f = pick(current);
    const root = document.documentElement;
    if (root) {
      root.style.setProperty('--sb-title-font', stack(current));
      root.style.setProperty('--sb-title-weight', String(f.w || 400));
    }
  }

  function init() {
    let saved = '';
    try { saved = localStorage.getItem(KEY) || ''; } catch (e) {}
    current = find(saved) ? saved : DEFAULT;
    apply();
  }

  SB.fonts = {
    list: LIST,
    cats: CAT,
    defaultId: DEFAULT,
    find: find,
    stack: stack,
    weight: weight,
    load: load,
    loadAll: loadAll,
    isLoaded: isLoaded,
    status: status,
    set: set,
    get: function () { return current; },
    init: init
  };

  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', init);
  else init();
})();
