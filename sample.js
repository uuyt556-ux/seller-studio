/* =========================================================================
   셀러부스트 AI — sample.js
   API 키가 없을 때 쓰는 내장 샘플 생성기 (한국어 카피 템플릿 · 프로 톤)
   ========================================================================= */
(function () {
  'use strict';
  const SB = window.SB = window.SB || {};
  const sample = {};

  sample.photos = ['photo1.jpg', 'photo2.jpg', 'photo3.jpg'];

  const STOP = ['상품', '판매', '무료배송', '정품', '국내', '당일', '특가', '할인', '세트', '박스'];

  function tokens(name) {
    return String(name || '')
      .replace(/[()\[\]{}]/g, ' ')
      .split(/[\s,·/|+]+/)
      .map(s => s.trim())
      .filter(s => s.length >= 2)
      .filter(s => !/^[\d.,]+$/.test(s))
      .filter(s => !/^[\d.,]+\s*(kg|g|ml|l|개|입|매|팩|박스|세트|호|미|cm)$/i.test(s))
      .filter(s => STOP.indexOf(s) < 0);
  }

  function mainKeyword(name) {
    const t = tokens(name).filter(s => /[\uAC00-\uD7A3]/.test(s));
    const pool = t.length ? t : tokens(name);
    if (!pool.length) return '이 상품';
    const sorted = pool.slice().sort((a, b) => b.length - a.length);
    return sorted[0];
  }

  function normalizeKg(s) { return String(s || '').replace(/\s*kg\s*/i, 'kg').trim(); }

  function priceOf(text) {
    const nums = String(text || '').match(/\d[\d,]{3,}/g);
    if (!nums || !nums.length) return { price: '', origin: '' };
    return { price: nums[0].replace(/,/g, ''), origin: nums[1] ? nums[1].replace(/,/g, '') : '' };
  }

  function lines(text) {
    return String(text || '').split(/\n|·|\//).map(s => s.trim()).filter(Boolean);
  }

  function pick(arr, seed) { return arr[Math.abs(seed) % arr.length]; }
  function hash(s) { let h = 0; for (let i = 0; i < String(s).length; i++) h = (h * 31 + String(s).charCodeAt(i)) | 0; return h; }

  function josa(word, withBatchim, without) {
    const s = String(word || '').trim();
    if (!s) return without;
    const c = s.charCodeAt(s.length - 1);
    if (c < 0xAC00 || c > 0xD7A3) return s + without;
    return s + ((c - 0xAC00) % 28 !== 0 ? withBatchim : without);
  }

  /* ---------------- 쇼츠 대본 ---------------- */
  const VAR_META = [
    { key: 'hook', short: '①', label: '후킹·호기심형', desc: '첫 3초에 궁금증·손해로 붙잡기' },
    { key: 'empathy', short: '②', label: '공감·리뷰형', desc: '실사용 후기처럼 담백하게' },
    { key: 'deal', short: '③', label: '특가·긴급구매형', desc: '가격·수량으로 바로 결제하게' }
  ];

  function shortsContext(input) {
    const name = (input.name || '').trim() || '제주 노지 햇감귤 10kg';
    const kw = mainKeyword(name);
    const points = lines(input.points);
    const p = priceOf(input.points);
    const brand = (input.brand || '솔찬이네농수산').trim();
    const dur = Number(input.duration) || 15;
    const want = dur >= 30 ? 6 : dur >= 20 ? 5 : 4;
    const priceLine = p.price
      ? (p.origin ? '정가 ' + SB.util.won(p.origin) + '원 → ' : '') + '지금 ' + SB.util.won(p.price) + '원'
      : (points.find(l => /원|가격/.test(l)) || '오늘만 이 가격');
    const feats = points.filter(l => !/\d[\d,]{3,}\s*원/.test(l));
    return {
      name: name, kw: kw, points: points, price: p, brand: brand,
      dur: dur, want: want, priceLine: priceLine,
      pointA: feats[0] || '산지에서 바로 보내는 신선함',
      pointB: feats[1] || '아이 간식으로 딱 좋은 사이즈',
      pointC: feats[2] || '새벽 수확 후 당일 발송',
      cta: input.cta || '지금 주문하기',
      seed: hash(name + (input.tone || 'deal'))
    };
  }

  function fitCuts(list, want, ctx) {
    let out = list.slice();
    while (out.length < want) {
      out.splice(out.length - 1, 0, {
        caption: pick(['사진 그대로 보내드려요', '재구매가 가장 많은 이유', '받자마자 향부터 다릅니다'], ctx.seed + out.length),
        sub: ctx.brand
      });
    }
    return out.slice(0, want);
  }

  function tagSet(ctx, extra) {
    const base = tokens(ctx.name).slice(0, 3).map(t => '#' + t.replace(/\s/g, ''));
    return [...base, extra, '#쇼핑쇼츠', '#릴스', '#스마트스토어', '#쿠팡', '#오늘의추천'].slice(0, 8);
  }

  sample.shortsVariants = function (input) {
    const c = shortsContext(input);
    const kw = c.kw, ctx = c;

    /* ① 후킹·호기심형 */
    const hookVar = {
      key: 'hook', short: '①', label: '후킹·호기심형', desc: '첫 3초에 궁금증·손해로 붙잡기',
      title: '[궁금증] ' + c.name + ' | ' + c.brand,
      hook: pick([
        '이 ' + kw + ', 이렇게 고르면 다릅니다',
        '아직도 ' + kw + ' 이렇게 사세요?',
        kw + ' 살 때 90%가 놓치는 것'
      ], c.seed),
      cuts: fitCuts([
        { caption: '받자마자 알 수 있어요', sub: c.pointA },
        { caption: '대부분 여기서 실수합니다', sub: c.pointB },
        { caption: '기준 하나만 바꿔 보세요', sub: c.pointC },
        { caption: '정답은 영상 끝에 있어요', sub: c.priceLine }
      ], c.want, ctx),
      priceLine: c.priceLine,
      cta: c.cta,
      hashtags: tagSet(ctx, '#꿀팁')
    };

    /* ② 공감·리뷰형 */
    const empVar = {
      key: 'empathy', short: '②', label: '공감·리뷰형', desc: '실사용 후기처럼 담백하게',
      title: '[내돈내산] ' + c.name + ' 먹어 본 솔직 후기',
      hook: pick([
        '아이 간식 때문에 ' + josa(kw, '을', '를') + ' 직접 골랐어요',
        '세 번 사고 나서야 ' + josa(kw, '을', '를') + ' 이해했어요',
        '이 ' + kw + ' 고른 이유는 하나였어요'
      ], c.seed + 3),
      cuts: fitCuts([
        { caption: '처음엔 반신반의했어요', sub: c.pointA },
        { caption: '한 알 까 먹고 생각이 바뀌었죠', sub: c.pointB },
        { caption: '포장까지 열어 보니', sub: c.pointC },
        { caption: '이 가격이면 다시 사요', sub: c.priceLine }
      ], c.want, ctx),
      priceLine: c.priceLine,
      cta: c.cta,
      hashtags: tagSet(ctx, '#내돈내산')
    };

    /* ③ 특가·긴급구매형 */
    const dealVar = {
      key: 'deal', short: '③', label: '특가·긴급구매형', desc: '가격·수량으로 바로 결제하게',
      title: '[오늘만] ' + c.name + ' | ' + c.brand,
      hook: pick([
        '이 ' + kw + ', 이 가격에 사면 이득입니다',
        '이번 주 ' + kw + ' 최저가, 오늘까지만',
        '정가 주고 사면 손해예요'
      ], c.seed + 7),
      cuts: fitCuts([
        { caption: '오늘 아침에 딴 것만 보냅니다', sub: c.pointA },
        { caption: '한 알만 까도 향이 달라요', sub: c.pointB },
        { caption: '이 가격은 오늘까지만', sub: c.priceLine },
        { caption: c.cta, sub: c.brand + ' · 산지 직송' }
      ], c.want, ctx),
      priceLine: c.priceLine,
      cta: c.cta,
      hashtags: tagSet(ctx, '#특가')
    };

    return [hookVar, empVar, dealVar];
  };

  /* 예전 호출부 호환 — 단일 대본이 필요할 때 */
  sample.shortsScript = function (input) {
    const list = sample.shortsVariants(input);
    const want = { deal: 2, vlog: 1, review: 1 }[input.tone] || 2;
    const s = list[want] || list[2];
    s.source = 'sample';
    return s;
  };

  /* ---------------- 상세페이지 ---------------- */
  sample.detailContent = function (input) {
    const name = (input.name || '').trim() || '제주 노지 햇감귤 10kg';
    const kw = mainKeyword(name);
    const channel = input.channel || '스마트스토어';
    const brand = (input.brand || '솔찬이네농수산').trim();
    const price = String(input.price || '').replace(/[^\d]/g, '');
    const origin = String(input.origin || '').replace(/[^\d]/g, '');
    const target = (input.target || '아이 간식을 챙기는 부모님').trim();
    const feats = lines(input.features);
    const seed = hash(name + channel);

    const seoNames = [
      name,
      '[오늘출발] ' + name + ' 산지직송',
      name + ' 특선 · 새벽수확 당일발송',
      name + ' (당도보장/선물포장)',
      '[' + channel + '추천] ' + name + ' 가정용 실속'
    ];

    const specs = [];
    const pushSpec = (label, value) => {
      const v = String(value || '').trim();
      if (!v || specs.some(s => s.label === label)) return;
      specs.push({ label: label, value: v });
    };
    feats.forEach(l => {
      const m = l.match(/^([^:=]{2,10})\s*[:=]\s*(.+)$/);
      if (m) { pushSpec(m[1].trim(), m[2].trim()); return; }
      if (/배송|발송|출고|도착/.test(l)) pushSpec('배송', l);
      else if (/당도|브릭스|brix/i.test(l)) pushSpec('당도', l);
      else if (/\d+\s*(kg|g|ml|l|개|입|매|팩|구)/i.test(l)) pushSpec('중량 · 구성', normalizeKg(l));
      else if (/원산지|제주|서귀포|국산|국내산/.test(l)) pushSpec('원산지', l);
      else if (/보관|냉장|냉동/.test(l)) pushSpec('보관 방법', l);
      else if (/수확|출하|재배|해풍/.test(l)) pushSpec('수확 · 재배', l);
      else if (/흠집|선별|등급|사이즈/.test(l)) pushSpec('선별 기준', l);
    });
    [
      { label: '원산지', value: name.indexOf('제주') >= 0 ? '제주 서귀포 (산지 직송)' : '국내산' },
      { label: '중량 · 구성', value: (name.match(/\d+\s*(kg|g|ml|L|개|입)/i) || ['상품 상세 참조'])[0] },
      { label: '보관 방법', value: '수령 후 냉장 보관, 2주 이내 섭취 권장' },
      { label: '배송', value: '평일 오후 2시 이전 주문 시 당일 출고' },
      { label: '브랜드', value: brand },
      { label: '구성', value: '본품 + 안전 포장' }
    ].forEach(f => { if (!specs.some(s => s.label === f.label)) specs.push(f); });

    const strengths = [
      { title: '딴 날 바로 보냅니다', desc: '수확하고 선별하고 포장해서 그날 출고합니다. 마트 진열대를 거치지 않은 ' + kw + '이라 향이 다릅니다.' },
      { title: '하나씩 손으로 골랐습니다', desc: '크기와 색을 한 알씩 확인하고 흠집이 있는 건 뺐습니다. 사진과 다르게 오면 바로 교환해 드립니다.' },
      { title: '아이 간식으로 안심', desc: '잔류농약 검사를 통과한 산지에서 재배했습니다. 껍질째 깨끗이 씻어 급여해도 괜찮습니다.' }
    ];

    return {
      seoNames: seoNames,
      tags: [kw, tokens(name).slice(0, 2).join(''), '산지직송', '당일발송', '선물세트', '아이간식', '제철과일', '가정용', '실속포장', '정기구독']
        .map(t => String(t || '').replace(/\s+/g, ''))
        .filter((v, i, a) => v && a.indexOf(v) === i).slice(0, 10),
      hook: {
        headline: pick([
          '아이 간식, 이번엔 제대로 사 주세요',
          '마트에서 사지 마세요, 이 가격이면 산지가 낫습니다',
          '한 번 먹으면 다음 주문부터가 고민입니다'
        ], seed),
        sub: pointLine(feats, 0) + ' · ' + (price ? '지금 ' + SB.util.won(price) + '원' : '한정 수량') + ' · ' + brand
      },
      empathy: {
        title: '이런 적 있으시죠',
        body: '사진은 그럴듯한데 받아 보면 크기가 제각각이고, 일주일만 지나도 물러지는 ' + kw + '. ' +
          josa(target, '이라면', '라면') + ' 한 번 사는 것도 꼼꼼히 따져 보게 됩니다. 그래서 저희는 ' + pointLine(feats, 0) + '을 가장 먼저 확인합니다.'
      },
      strengths: strengths,
      spec: specs.slice(0, 6),
      reviews: [
        { name: '김**', stars: 5, text: '매년 이맘때 여기서 시키는데, 올해는 유난히 달아서 아이가 먼저 집어 먹네요.' },
        { name: '이**', stars: 5, text: '한 상자 시켰다가 식구들이 다 먹어서 이틀 만에 다시 주문했어요. 포장도 깔끔했습니다.' },
        { name: '박**', stars: 4, text: '크기가 조금씩 달라서 선물용으로는 고민되지만, 집에서 먹기엔 가격 대비 만족합니다.' }
      ],
      checklist: [
        '수령 후 2주 안에 드세요',
        '선물용은 개별 포장 여부를 먼저 확인하세요',
        '냉장 보관 시 신문지로 감싸 주세요'
      ],
      care: {
        title: '받으신 후 이렇게 보관하세요',
        body: (feats.find(l => /보관|냉장|냉동/.test(l)) || '서늘한 곳에 두고 드시고, 오래 두실 때는 신문지에 싸서 냉장 보관하시면 2주까지 신선합니다.') +
          ' 껍질에 붙은 흰 가루는 농약이 아니라 과즙이 마른 자연스러운 흔적입니다.'
      },
      cta: {
        title: '오늘 주문하면 내일 아침 도착',
        sub: '수량이 한정되어 있어 조기 마감될 수 있습니다. ' + channel + '에서 바로 확인하세요.',
        button: '지금 주문하기'
      },
      channelTips: [
        channel + ': 첫 이미지에 상품명과 가격을 넣고, 3번째 이미지에 스펙 표를 두면 구매 전환이 좋아집니다.',
        '상품명 앞 15자에 핵심 키워드(' + kw + ')를 배치하면 검색 노출에 유리합니다.',
        '태그는 10개를 모두 채우고, 시즌 키워드(제철·연말 선물)를 1~2개 섞어 주세요.'
      ],
      source: 'sample'
    };
  };

  function pointLine(feats, i) { return feats[i] || '수확한 날 바로 보내는 신선함'; }

  SB.sample = sample;
})();
