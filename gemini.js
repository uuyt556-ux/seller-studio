/* =========================================================================
   셀러부스트 AI — gemini.js
   Gemini API 연동 (BYO API 키) · 모델 자동 폴백 · JSON 파싱
   ========================================================================= */
(function () {
  'use strict';
  const SB = window.SB = window.SB || {};

  const ENDPOINT = 'https://generativelanguage.googleapis.com/v1beta/models/';
  const FALLBACK = ['gemini-3.5-flash-lite', 'gemini-3.8-flash', 'gemini-3.6-flash', 'gemini-3.1-flash-lite', 'gemini-2.5-flash'];

  function errMsg(status, body) {
    let detail = '';
    try { detail = (body && body.error && body.error.message) || ''; } catch (e) {}
    if (status === 400 && /API key not valid|API_KEY_INVALID/i.test(detail)) return 'API 키가 올바르지 않습니다. Google AI Studio에서 키를 다시 확인해 주세요.';
    if (status === 403) return '이 키로는 호출 권한이 없습니다(403). AI Studio에서 API 사용 설정을 확인해 주세요.';
    if (status === 429) return '요청 한도를 넘었습니다(429). 1~2분 뒤 다시 시도해 주세요.';
    if (status === 404) return '모델을 찾을 수 없습니다(404). 다른 모델을 선택해 주세요.';
    if (status >= 500) return '구글 서버가 잠시 응답하지 않습니다(' + status + '). 잠시 후 다시 시도해 주세요.';
    return 'AI 호출 실패(' + status + ')' + (detail ? ' · ' + detail.slice(0, 160) : '');
  }

  async function callModel(model, key, prompt, opts) {
    const ctrl = new AbortController();
    const timer = setTimeout(() => ctrl.abort(), (opts && opts.timeout) || 60000);
    try {
      const res = await fetch(ENDPOINT + encodeURIComponent(model) + ':generateContent?key=' + encodeURIComponent(key), {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        signal: ctrl.signal,
        body: JSON.stringify({
          contents: [{ role: 'user', parts: [{ text: prompt }] }],
          generationConfig: {
            temperature: 0.95,
            topP: 0.95,
            maxOutputTokens: 4096,
            responseMimeType: 'application/json'
          },
          safetySettings: []
        })
      });
      const text = await res.text();
      let body = null;
      try { body = JSON.parse(text); } catch (e) { body = null; }
      if (!res.ok) {
        const err = new Error(errMsg(res.status, body));
        err.status = res.status;
        throw err;
      }
      const cand = body && body.candidates && body.candidates[0];
      const parts = (cand && cand.content && cand.content.parts) || [];
      const out = parts.map(p => p.text || '').join('').trim();
      if (!out) throw new Error('AI가 빈 응답을 보냈습니다. 다시 시도해 주세요.');
      return out;
    } finally {
      clearTimeout(timer);
    }
  }

  // 모델 폴백 체인으로 호출
  async function call(key, preferredModel, prompt) {
    const chain = [preferredModel].concat(FALLBACK).filter((m, i, a) => m && a.indexOf(m) === i);
    let lastErr = null;
    for (let i = 0; i < chain.length; i++) {
      try {
        const out = await callModel(chain[i], key, prompt);
        return { text: out, model: chain[i] };
      } catch (e) {
        lastErr = e;
        const retryable = e.status === 404 || e.status === 400 && /model|not found|unsupported/i.test(e.message);
        if (!retryable) throw e;
      }
    }
    throw lastErr || new Error('사용 가능한 모델이 없습니다.');
  }

  function parseJson(text) {
    let s = String(text || '').trim();
    s = s.replace(/^```(?:json)?/i, '').replace(/```$/, '').trim();
    const a = s.indexOf('{'), b = s.lastIndexOf('}');
    if (a >= 0 && b > a) s = s.slice(a, b + 1);
    return JSON.parse(s);
  }

  function arr(x, n) {
    if (!Array.isArray(x)) return [];
    return x.filter(Boolean).slice(0, n);
  }
  function str(x, fallback) { return (typeof x === 'string' && x.trim()) ? x.trim() : (fallback || ''); }

  /* ---------------- 연결 테스트 ---------------- */
  SB.ai = SB.ai || {};
  SB.ai.testKey = async function (key, model) {
    const prompt = '다음 JSON만 출력하세요: {"ok":true,"msg":"연결 성공"}';
    const r = await call(key, model, prompt);
    let ok = false;
    try { ok = !!parseJson(r.text).ok; } catch (e) { ok = r.text.indexOf('true') >= 0; }
    if (!ok) throw new Error('응답 형식이 예상과 다릅니다.');
    return { model: r.model };
  };

  /* ---------------- 쇼츠 대본 ---------------- */
  SB.ai.generateShorts = async function (input) {
    const key = SB.api.getKey();
    if (!key) {
      await SB.util.sleep(650);
      return SB.sample.shortsScript(input);
    }
    const toneMap = {
      deal: '후킹 특가 — 짧고 강한 세일즈, 손해·최저가·오늘만 같은 긴장감',
      vlog: '감성 브이로그 — 산지·일상 스토리, 따뜻하고 담백한 말투',
      review: '정보성 리뷰 — 스펙·비교·꿀팁, 신뢰감 있는 정보 전달'
    };
    const dur = Number(input.duration) || 15;
    const cutCount = dur >= 30 ? 6 : dur >= 20 ? 5 : 4;

    const prompt = [
      '너는 한국 이커머스 셀러를 돕는 15년차 숏폼 광고 카피라이터다.',
      '아래 상품으로 유튜브 쇼츠·인스타 릴스용 세로 영상(9:16) 대본을 만든다.',
      '조건:',
      '- 첫 3초 훅(hook)은 스크롤을 멈추게 하는 한 문장. 40자 이내. 과장·허위 표현 금지, 실제 소구점 기반.',
      '- 컷 자막(caption)은 정확히 ' + cutCount + '개. 각 26자 이내, 줄바꿈 없이 한 줄. sub는 22자 이내 보조 문구.',
      '- 마지막 컷은 가격과 주문 유도(CTA).',
      '- 해시태그는 정확히 8개, 각 #으로 시작, 띄어쓰기 없이.',
      '- 모든 문장은 한국어 반말·존댓말 중 자연스러운 광고 톤. 이모지는 쓰지 않는다.',
      '- 사실이 아닌 효능(치료·다이어트 보장 등)은 절대 쓰지 않는다.',
      input.prompt ? '- 아래 [프롬프트북 지시]를 반영한다. 단, 상품 정보와 충돌하면 상품 정보를 따른다.' : null,
      '',
      '[상품 정보]',
      '상품명: ' + (input.name || ''),
      '핵심 소구점/가격: ' + (input.points || ''),
      '톤앤매너: ' + (toneMap[input.tone] || toneMap.deal),
      '브랜드: ' + (input.brand || ''),
      '마지막 CTA 문구: ' + (input.cta || '지금 주문하기'),
      '영상 길이: ' + dur + '초',
      input.prompt ? '\n[프롬프트북 지시]\n' + input.prompt : null,
      '',
      '아래 JSON 스키마로만 출력하세요. 다른 설명은 쓰지 마세요.',
      '{"title":"영상 제목","hook":"첫 3초 훅 문장","cuts":[{"caption":"컷 자막","sub":"보조 문구"}],',
      '"priceLine":"가격 한 줄","cta":"마지막 주문 문구","hashtags":["#태그1","#태그2"]}'
    ].filter(function (x) { return x !== null; }).join('\n');

    const r = await call(key, SB.api.getModel(), prompt);
    let data;
    try { data = parseJson(r.text); }
    catch (e) { throw new Error('AI 응답을 해석하지 못했습니다. 다시 생성해 주세요.'); }

    const cuts = arr(data.cuts, 6).map(c => ({
      caption: str(c.caption, '').replace(/\s+/g, ' '),
      sub: str(c.sub, '').replace(/\s+/g, ' ')
    })).filter(c => c.caption);

    if (!cuts.length) throw new Error('AI가 컷 자막을 만들지 못했습니다. 다시 시도해 주세요.');

    let tags = arr(data.hashtags, 8).map(t => String(t).trim()).filter(Boolean)
      .map(t => t.charAt(0) === '#' ? t.replace(/\s+/g, '') : '#' + t.replace(/\s+/g, ''));
    while (tags.length < 8) tags.push('#' + ['추천', '쇼핑', '신상', '오늘의상품'][tags.length % 4]);

    return {
      title: str(data.title, input.name),
      hook: str(data.hook, '이 상품, 사기 전에 꼭 보세요'),
      cuts: cuts,
      priceLine: str(data.priceLine, ''),
      cta: str(data.cta, input.cta || '지금 주문하기'),
      hashtags: tags.slice(0, 8),
      source: 'gemini',
      model: r.model
    };
  };

  /* ---------------- 상세페이지 ---------------- */
  SB.ai.generateDetail = async function (input) {
    const key = SB.api.getKey();
    if (!key) {
      await SB.util.sleep(800);
      return SB.sample.detailContent(input);
    }
    const prompt = [
      '너는 한국 스마트스토어·쿠팡 상위 1% 셀러의 상세페이지 카피라이터 겸 SEO 전문가다.',
      '아래 상품의 상세페이지 카피와 검색 최적화 요소를 만든다.',
      '규칙:',
      '- 과장·허위·의학적 효능 표현 금지. 확인되지 않은 1위·최저가 주장 금지.',
      '- seoNames: 검색 노출을 노린 상품명 5안. 각 50자 이내, 채널 규칙(중복 키워드 최소)을 고려.',
      '- tags: 검색 태그 10개(각 15자 이내, # 없이).',
      '- hook.headline: 2줄 이내 강한 첫 문장(30자 이내), sub: 보조 한 줄.',
      '- empathy: 고객 고민 공감 2~3문장(120자 이내). 실제 구매 심리 기반.',
      '- strengths: 핵심 강점 정확히 3개. title 22자 이내, desc 60~90자.',
      '- spec: 스펙 표 4~6행. label 10자 이내, value 30자 이내. 입력에 있는 사실만 사용하고 추측은 "상품 상세 참조".',
      '- care: 보관·사용법 2문장.',
      '- cta: 구매 전환 문구(title 24자, sub 60자, button 10자).',
      '- channelTips: ' + (input.channel || '스마트스토어') + ' 채널에 맞는 실전 팁 3개(각 60자 이내).',
      '- 모든 텍스트는 한국어. 상품명에 포함된 사실(중량·원산지)은 그대로 유지.',
      input.prompt ? '- 아래 [프롬프트북 지시]를 따른다. 단, 확인되지 않은 사실을 추가하지 않는다.' : null,
      '',
      '[입력]',
      '상품명: ' + (input.name || ''),
      '판매가: ' + (input.price ? SB.util.won(input.price) + '원' : '미입력'),
      '정가: ' + (input.origin ? SB.util.won(input.origin) + '원' : '미입력'),
      '타깃 고객: ' + (input.target || '미입력'),
      '특징/스펙 메모: ' + (input.features || '미입력'),
      '카테고리: ' + (input.category || '미입력'),
      '판매 채널: ' + (input.channel || '스마트스토어'),
      '브랜드: ' + (input.brand || ''),
      input.prompt ? '\n[프롬프트북 지시]\n' + input.prompt : null,
      '',
      '아래 JSON 스키마로만 출력하세요.',
      '{"seoNames":["","","","",""],"tags":["","","","","","","","","",""],',
      '"hook":{"headline":"","sub":""},"empathy":{"title":"","body":""},',
      '"strengths":[{"title":"","desc":""}],"spec":[{"label":"","value":""}],',
      '"care":{"title":"","body":""},"cta":{"title":"","sub":"","button":""},"channelTips":["","",""]}'
    ].filter(function (x) { return x !== null; }).join('\n');

    const r = await call(key, SB.api.getModel(), prompt);
    let d;
    try { d = parseJson(r.text); }
    catch (e) { throw new Error('AI 응답을 해석하지 못했습니다. 다시 생성해 주세요.'); }

    const fb = SB.sample.detailContent(input);
    const names = arr(d.seoNames, 5).map(x => str(x, '')).filter(Boolean);
    while (names.length < 5) names.push(fb.seoNames[names.length] || input.name);

    const tags = arr(d.tags, 10).map(x => String(x).replace(/^#/, '').trim()).filter(Boolean);
    while (tags.length < 10) tags.push(fb.tags[tags.length] || '추천상품');

    const strengths = arr(d.strengths, 3).map(s => ({ title: str(s.title, ''), desc: str(s.desc, '') })).filter(s => s.title);
    while (strengths.length < 3) strengths.push(fb.strengths[strengths.length]);

    const spec = arr(d.spec, 6).map(s => ({ label: str(s.label, ''), value: str(s.value, '') })).filter(s => s.label && s.value);
    if (spec.length < 3) fb.spec.forEach(s => { if (spec.length < 5 && !spec.some(x => x.label === s.label)) spec.push(s); });

    return {
      seoNames: names.slice(0, 5),
      tags: tags.slice(0, 10),
      hook: { headline: str(d.hook && d.hook.headline, fb.hook.headline), sub: str(d.hook && d.hook.sub, fb.hook.sub) },
      empathy: { title: str(d.empathy && d.empathy.title, fb.empathy.title), body: str(d.empathy && d.empathy.body, fb.empathy.body) },
      strengths: strengths.slice(0, 3),
      spec: spec.slice(0, 6),
      care: { title: str(d.care && d.care.title, fb.care.title), body: str(d.care && d.care.body, fb.care.body) },
      cta: {
        title: str(d.cta && d.cta.title, fb.cta.title),
        sub: str(d.cta && d.cta.sub, fb.cta.sub),
        button: str(d.cta && d.cta.button, fb.cta.button)
      },
      channelTips: (arr(d.channelTips, 3).map(x => str(x, '')).filter(Boolean)).concat(fb.channelTips).slice(0, 3),
      source: 'gemini',
      model: r.model
    };
  };
})();
