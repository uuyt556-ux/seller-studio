/* =========================================================================
   셀러부스트 AI — sample.js
   API 키가 없을 때 쓰는 내장 샘플 생성기 (한국어 카피 템플릿)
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
      .filter(s => !/^[\d.,]+$/.test(s))                      // 숫자만
      .filter(s => !/^[\d.,]+\s*(kg|g|ml|l|개|입|매|팩|박스|세트|호|미|cm)$/i.test(s)) // 중량·수량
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

  /* ---------------- 쇼츠 대본 ---------------- */
  sample.shortsScript = function (input) {
    const name = (input.name || '').trim() || '제주 노지 햇감귤 10kg';
    const kw = mainKeyword(name);
    const tone = input.tone || 'deal';
    const points = lines(input.points);
    const p = priceOf(input.points);
    const brand = (input.brand || '솔찬이네농수산').trim();
    const seed = hash(name + tone);

    const priceLine = p.price
      ? (p.origin ? '정가 ' + SB.util.won(p.origin) + '원 → ' : '') + '지금 ' + SB.util.won(p.price) + '원'
      : (points.find(l => /원|가격/.test(l)) || '오늘만 이 가격');
    const feats = points.filter(l => !/\d[\d,]{3,}\s*원/.test(l));
    const pointA = feats[0] || '산지에서 바로 보내는 신선함';
    const pointB = feats[1] || '아이 간식으로 딱 좋은 사이즈';
    const pointC = feats[2] || '새벽 수확 후 당일 발송';

    const hooks = {
      deal: [
        '이 ' + kw + ', 이 가격에 사면 진짜 손해입니다',
        '아직도 ' + kw + ' 비싸게 사세요? 오늘만 이 가격입니다',
        '이번 주 ' + kw + ' 최저가, 지금 안 보면 후회합니다'
      ],
      vlog: [
        '새벽 5시, ' + kw + ' 수확 현장에 다녀왔습니다',
        '아이 간식으로 ' + kw + ', 산지에서 직접 보내드립니다',
        '이 ' + kw + '를 고른 이유는 딱 하나였습니다'
      ],
      review: [
        kw + ', 사기 전에 이 3가지만 확인하세요',
        '리뷰 2,000개 읽고 정리한 ' + kw + ' 고르는 법',
        kw + ' 고를 때 사람들이 가장 많이 실수하는 것'
      ]
    };

    const hook = pick(hooks[tone] || hooks.deal, seed);

    let cutTexts;
    if (tone === 'deal') {
      cutTexts = [
        { caption: pointA, sub: '오늘 수확한 것만 보냅니다' },
        { caption: pointB, sub: '한 번 먹으면 다시 찾는 맛' },
        { caption: priceLine, sub: '이 가격은 오늘까지' },
        { caption: input.cta || '지금 주문하면 내일 도착', sub: brand + ' · 산지 직송' }
      ];
    } else if (tone === 'vlog') {
      cutTexts = [
        { caption: pointA, sub: '아침 5시, 산지의 하루' },
        { caption: pointB, sub: '고르고 또 고른 것만' },
        { caption: pointC, sub: '포장까지 손으로' },
        { caption: priceLine, sub: '가격보다 정성을 봐 주세요' },
        { caption: input.cta || '우리 아이 간식으로', sub: brand }
      ];
    } else {
      cutTexts = [
        { caption: '① 원산지와 수확 시기', sub: pointA },
        { caption: '② 크기와 당도', sub: pointB },
        { caption: '③ 보관과 배송', sub: pointC },
        { caption: priceLine, sub: '같은 스펙 최저가 비교' },
        { caption: input.cta || '아래 링크에서 확인하세요', sub: brand }
      ];
    }
    // 길이에 맞춰 컷 수 조절 (15초 4컷 / 20초 5컷 / 30초 6컷)
    const dur = Number(input.duration) || 15;
    const want = dur >= 30 ? 6 : dur >= 20 ? 5 : 4;
    while (cutTexts.length < want) {
      cutTexts.splice(cutTexts.length - 1, 0, { caption: pick([
        '한 알만 까도 향이 다릅니다',
        '아이가 먼저 집어 먹는 맛',
        '사진 그대로 보내드립니다',
        '재구매가 가장 많은 이유'
      ], seed + cutTexts.length), sub: brand });
    }
    cutTexts = cutTexts.slice(0, want);

    const tagBase = tokens(name).slice(0, 3).map(t => '#' + t.replace(/\s/g, ''));
    const hashtags = [
      ...tagBase,
      '#' + (input.tone === 'vlog' ? '산지직송' : input.tone === 'review' ? '내돈내산' : '특가'),
      '#쇼핑쇼츠', '#릴스', '#스마트스토어', '#쿠팡', '#오늘의추천'
    ].slice(0, 8);

    return {
      title: '[' + (tone === 'deal' ? '특가' : tone === 'vlog' ? '브이로그' : '리뷰') + '] ' + name + ' | ' + brand,
      hook: hook,
      cuts: cutTexts,
      priceLine: priceLine,
      cta: input.cta || '지금 주문하기',
      hashtags: hashtags,
      source: 'sample'
    };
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
      if (!v) return;
      if (specs.some(s => s.label === label)) return;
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
    const fallbackSpecs = [
      { label: '원산지', value: name.indexOf('제주') >= 0 ? '제주 서귀포 (산지 직송)' : '국내산' },
      { label: '중량 · 구성', value: (name.match(/\d+\s*(kg|g|ml|L|개|입)/i) || ['상품 상세 참조'])[0] },
      { label: '보관 방법', value: '수령 후 냉장 보관, 2주 이내 섭취 권장' },
      { label: '배송', value: '평일 오후 2시 이전 주문 시 당일 출고' },
      { label: '브랜드', value: brand },
      { label: '구성', value: '본품 + 안전 포장' }
    ];
    fallbackSpecs.forEach(f => {
      if (!specs.some(s => s.label === f.label)) specs.push(f);
    });

    const strengthPool = [
      { title: '수확한 날 바로 보냅니다', desc: '수확 → 선별 → 포장 → 출고를 하루 안에 끝냅니다. 마트 진열대를 거치지 않은 신선함을 그대로 받아 보세요.' },
      { title: '직접 골라낸 것만 담았습니다', desc: '크기와 색을 한 알씩 확인하고, 흠집이 있는 것은 과감히 뺐습니다. 사진과 다른 상품이 오면 바로 교환해 드립니다.' },
      { title: '아이 간식으로 안심', desc: '잔류농약 검사를 통과한 산지에서 재배했습니다. 껍질째 깨끗이 씻어 급여해도 좋습니다.' },
      { title: f_title(kw), desc: kw + '을 고를 때 가장 중요한 건 결국 ‘먹었을 때의 만족’입니다. 향과 과즙을 그대로 살려 보내드립니다.' }
    ];
    const strengths = strengthPool.slice(0, 3);

    return {
      seoNames: seoNames,
      tags: [kw, tokens(name).slice(0, 2).join(''), '산지직송', '당일발송', '선물세트', '아이간식', '제철과일', '가정용', '실속포장', '정기구독']
        .map(t => String(t || '').replace(/\s+/g, ''))
        .filter((v, i, a) => v && a.indexOf(v) === i).slice(0, 10),
      hook: {
        headline: pick([
          '아이 간식, 이번엔 제대로 사 주세요',
          '마트에서 사지 마세요 — 이 가격이면 산지가 낫습니다',
          '한 번 먹으면 다음 주문부터가 고민입니다'
        ], seed),
        sub: pointLine(feats, 0) + ' · ' + (price ? '지금 ' + SB.util.won(price) + '원' : '한정 수량') + ' · ' + brand
      },
      empathy: {
        title: '이런 경험 있으시죠?',
        body: '사진은 그럴듯한데 받아 보면 크기가 제각각이고, 며칠 지나면 물러지는 ' + kw + '. ' +
          josa(target, '이라면', '라면') + ' 한 번 사는 것도 꼼꼼하게 따져 보게 됩니다. 그래서 저희는 ' + pointLine(feats, 0) + '을 가장 먼저 확인합니다.'
      },
      strengths: strengths,
      spec: specs.slice(0, 6),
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

  function f_title(kw) { return kw + '의 향과 과즙을 그대로'; }
  function pointLine(feats, i) { return feats[i] || '수확한 날 바로 보내는 신선함'; }

  // 받침 유무에 따라 조사를 고른다
  function josa(word, withBatchim, without) {
    const s = String(word || '').trim();
    if (!s) return without;
    const c = s.charCodeAt(s.length - 1);
    if (c < 0xAC00 || c > 0xD7A3) return s + without;
    const has = (c - 0xAC00) % 28 !== 0;
    return s + (has ? withBatchim : without);
  }

  SB.sample = sample;
})();
