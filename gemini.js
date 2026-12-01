/* =========================================================================
   셀러부스트 AI — gemini.js  v1.5
   Gemini API 연동 (BYO API 키) · 실제 존재하는 모델만 사용
   · 2.5 계열 '생각(thinking)' 토큰이 출력을 잡아먹는 문제 차단 (thinkingBudget:0, 실패 시 자동 제거)
   · 모델 자동 탐색 → 검증된 후보 목록 → 한도(429)·혼잡(503) 시 다음 모델로 자동 전환
   · 대본 3가지 버전(후킹/공감/특가) 동시 생성
   · 오류는 HTTP 상태코드 + 구글 원문 메시지 + 시도 경로까지 보존 (화면에 그대로 표시)
   · TTS(성우 나레이션) — 보이스 10종 1:1 매핑
   ========================================================================= */
(function () {
  'use strict';
  const SB = window.SB = window.SB || {};

  const BASE = 'https://generativelanguage.googleapis.com/v1beta';
  const CACHE_KEY = 'sb.models.v3';
  const CACHE_MS = 6 * 60 * 60 * 1000;

  /* 2026-12 기준 실제로 공개된 모델만 (앞쪽일수록 우선)
     - 1.5 계열은 종료(deprecated)되어 404만 돌려주므로 뺐다.
     - 3.x / 3.8 / 3.6 같은 이름은 존재하지 않는다. 여기에 넣으면 404만 돌아온다. */
  const KNOWN = [
    'gemini-2.5-flash',
    'gemini-2.5-flash-lite',
    'gemini-2.0-flash',
    'gemini-2.0-flash-lite',
    'gemini-2.5-pro'
  ];

  /* '생각' 기능이 있어 출력 토큰을 나눠 쓰는 모델 (2.5 flash 계열만) */
  function hasThinking(model) {
    return /^gemini-2\.5-(flash|flash-lite)/.test(String(model));
  }
  /* thinking을 꺼도 되는 모델 (2.5 flash/flash-lite만 · pro는 끌 수 없음, 2.0/1.5는 항목 자체가 없음) */
  function canDisableThinking(model) {
    return /^gemini-2\.5-(flash|flash-lite)/.test(String(model));
  }

  /* ---------------- 오류 메시지 ---------------- */
  function errMsg(status, body, raw) {
    let detail = '';
    try { detail = (body && body.error && body.error.message) || ''; } catch (e) {}
    if (!status && raw) return '네트워크 오류: ' + raw;
    if (status === 400 && /API key not valid|API_KEY_INVALID/i.test(detail)) return 'API 키가 올바르지 않습니다. Google AI Studio에서 키를 다시 확인해 주세요.';
    if (status === 403) {
      if (/permission|denied|not enabled|SERVICE_DISABLED/i.test(detail)) return '이 키로는 호출 권한이 없습니다(403). AI Studio에서 Generative Language API 사용 설정을 확인해 주세요.';
      return '이 키로는 호출 권한이 없습니다(403). 다른 키로 시도하거나 AI Studio에서 확인해 주세요.';
    }
    if (status === 429) return '요청 한도를 넘었습니다(429). 무료 등급은 분당·일일 요청 제한이 있습니다. 다른 모델로 자동 전환했거나, 1~2분 뒤 다시 시도해 주세요.';
    if (status === 404) return '모델을 찾을 수 없습니다(404). [🔑 내 API 키]에서 모델을 "자동 선택"으로 바꿔 보세요.';
    if (status === 503 || status === 500 || status === 502 || status === 504) return '구글 서버가 잠시 혼잡합니다(' + status + '). 잠시 후 다시 시도해 주세요.';
    if (status === 413) return '요청이 너무 큽니다. 소구점·특징을 조금 줄여 주세요.';
    return 'AI 호출 실패(' + status + ')' + (detail ? ' · ' + detail.slice(0, 160) : '');
  }

  function classify(e) {
    if (e && e.status) return e;
    const err = new Error(
      /Failed to fetch|NetworkError|Load failed/i.test(e && e.message || '')
        ? '네트워크에 연결하지 못했습니다. 인터넷 연결을 확인하거나 잠시 후 다시 시도해 주세요.'
        : (e && e.message) || '알 수 없는 오류'
    );
    if (e && e.status !== undefined) err.status = e.status;
    return err;
  }

  /* ---------------- 모델 탐색 ---------------- */
  function parseModels(json, includeAdvanced) {
    const list = (json && json.models) || [];
    return list
      .filter(function (m) {
        const methods = m.supportedGenerationMethods || [];
        if (methods.indexOf('generateContent') < 0) return false;
        const name = String(m.name || '');
        if (!includeAdvanced) return !/embedding|aqa|imagen|image|veo|tts|speech|audio|live|learnlm/i.test(name);
        return true;
      })
      .map(function (m) { return String(m.name || '').replace(/^models\//, ''); })
      .filter(Boolean);
  }

  function rankModel(name) {
    let score = 0;
    const v = parseFloat((name.match(/gemini-(\d+(?:\.\d+)?)/) || [])[1] || '0');
    score += Math.min(v, 9) * 14;
    if (/flash-lite/.test(name)) score += 20;      // 무료 등급 한도가 넉넉해 먼저 시도
    else if (/flash/.test(name)) score += 22;
    else if (/pro/.test(name)) score += 14;        // 느리고 무료 한도가 빡빡
    if (/-latest$/.test(name)) score += 8;
    if (/preview|experimental|-exp\b/.test(name)) score -= 30;
    if (/-\d{3,4}$|-\d{2}-\d{4}$/.test(name)) score -= 26;   // 날짜가 붙은 실험 버전
    if (/thinking|exp-/.test(name)) score -= 8;
    if (/-8b$/.test(name)) score -= 6;
    if (/gemma/.test(name)) score -= 40;
    return score;
  }

  function readCache() {
    try { return JSON.parse(localStorage.getItem(CACHE_KEY) || 'null'); } catch (e) { return null; }
  }

  async function listRequest(key, query) {
    const ctrl = new AbortController();
    const timer = setTimeout(function () { ctrl.abort(); }, 15000);
    try {
      const res = await fetch(BASE + '/models' + query + '&key=' + encodeURIComponent(key), { signal: ctrl.signal });
      const text = await res.text();
      let body = null;
      try { body = JSON.parse(text); } catch (e) {}
      return { ok: res.ok, status: res.status, body: body };
    } finally { clearTimeout(timer); }
  }

  async function fetchModels(key, force) {
    const cache = readCache();
    if (!force && cache && cache.list && cache.list.length && Date.now() - cache.at < CACHE_MS) return cache.list;

    // pageSize는 API 버전에 따라 거절될 수 있어 3단계로 시도한다
    const queries = ['?pageSize=1000', '?pageSize=200', ''];
    let lastStatus = 0, lastBody = null;
    for (let i = 0; i < queries.length; i++) {
      try {
        const r = await listRequest(key, queries[i]);
        if (!r.ok) {
          lastStatus = r.status; lastBody = r.body;
          const msg = (r.body && r.body.error && r.body.error.message) || '';
          if (/API key not valid|API_KEY_INVALID/i.test(msg)) break;      // 키 문제면 더 시도하지 않는다
          if (/pageSize/i.test(msg) && i < queries.length - 1) { i = queries.length - 2; continue; }
          continue;
        }
        const names = parseModels(r.body).sort(function (a, b) { return rankModel(b) - rankModel(a); });
        if (names.length) {
          try { localStorage.setItem(CACHE_KEY, JSON.stringify({ at: Date.now(), list: names })); } catch (e) {}
        }
        return names;
      } catch (e) {
        lastStatus = 0; lastBody = null;
      }
    }
    if (cache && cache.list && cache.list.length) return cache.list;
    if (lastStatus === 400 && /API key not valid|API_KEY_INVALID/i.test(((lastBody && lastBody.error && lastBody.error.message) || ''))) {
      throw Object.assign(new Error(errMsg(lastStatus, lastBody)), { status: lastStatus });
    }
    return [];   // 목록을 못 받아도 KNOWN 목록으로 계속 진행한다 (여기서 멈추면 생성이 통째로 막힌다)
  }

  SB.ai = SB.ai || {};
  SB.ai.listModels = fetchModels;
  SB.ai.knownModels = KNOWN.slice();

  /* 실제로 존재하는 계열(1.5 / 2.x)만 인정한다. 'gemini-3.8-flash' 같은 옛 저장값은 버린다. */
  function isKnownModel(name) {
    if (KNOWN.indexOf(name) >= 0) return true;
    return /^gemini-(1\.5|2\.\d)(-[a-z0-9.\-]+)?$/.test(String(name || ''));
  }

  async function resolveChain(key, preferred) {
    let discovered = [];
    try { discovered = await fetchModels(key, false); } catch (e) { discovered = []; }
    const chain = [];
    // 이전 버전에서 저장된 '존재하지 않는 모델명'은 무시한다
    if (preferred && preferred !== 'auto' && isKnownModel(preferred)) chain.push(preferred);
    chain.push.apply(chain, discovered);
    chain.push.apply(chain, KNOWN);
    return chain.filter(function (m, i, a) { return m && a.indexOf(m) === i; }).slice(0, 8);
  }

  /* ---------------- 호출 ---------------- */
  async function postOnce(model, key, payload, timeoutMs) {
    const ctrl = new AbortController();
    const timer = setTimeout(function () { ctrl.abort(); }, timeoutMs || 75000);
    try {
      const res = await fetch(BASE + '/models/' + encodeURIComponent(model) + ':generateContent?key=' + encodeURIComponent(key), {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        signal: ctrl.signal,
        body: JSON.stringify(payload)
      });
      const text = await res.text();
      let body = null;
      try { body = JSON.parse(text); } catch (e) { body = null; }
      if (!res.ok) {
        const err = new Error(errMsg(res.status, body));
        err.status = res.status;
        err.detail = (body && body.error && body.error.message) || '';
        err.googleMessage = err.detail;
        err.googleStatus = (body && body.error && body.error.status) || '';
        err.raw = String(text || '').slice(0, 4000);
        err.model = model;
        err.kind = 'http';
        throw err;
      }
      const fb = body && body.promptFeedback;
      if (fb && fb.blockReason) {
        const e = new Error('요청이 안전 정책으로 차단되었습니다(' + fb.blockReason + '). 표현을 조금 바꿔 다시 시도해 주세요.');
        e.status = 0;
        e.googleMessage = 'blockReason: ' + fb.blockReason;
        e.raw = String(text || '').slice(0, 2000);
        e.model = model;
        e.kind = 'blocked';
        throw e;
      }
      const cand = body && body.candidates && body.candidates[0];
      const parts = (cand && cand.content && cand.content.parts) || [];
      const out = parts.map(function (p) { return p.text || ''; }).join('').trim();
      if (!out) {
        const reason = (cand && cand.finishReason) || '';
        const e = new Error(reason === 'MAX_TOKENS'
          ? 'AI 응답이 길이 제한에 걸려 잘렸습니다. 다시 생성해 주세요.'
          : 'AI가 빈 응답을 보냈습니다' + (reason ? '(' + reason + ')' : '') + '. 다시 시도해 주세요.');
        e.status = 0;
        e.emptyResult = true;
        e.model = model;
        e.googleMessage = 'finishReason: ' + (reason || '(없음)') + (cand && cand.finishMessage ? ' · ' + cand.finishMessage : '');
        e.raw = String(text || '').slice(0, 2000);
        e.kind = 'empty';
        throw e;
      }
      return out;
    } catch (e) {
      if (e && e.name === 'AbortError') {
        const err = new Error('AI 응답이 너무 늦습니다(시간 초과). 잠시 후 다시 시도해 주세요.');
        err.status = 0;
        err.model = model;
        err.kind = 'timeout';
        err.googleMessage = '요청 시간 초과 ' + Math.round((timeoutMs || 75000) / 1000) + '초';
        throw err;
      }
      if (e && !e.model) e.model = model;
      throw classify(e);
    } finally {
      clearTimeout(timer);
    }
  }

  function buildConfig(o, model, withThinkingOff) {
    const cfg = { maxOutputTokens: o.maxTokens || 4096 };
    if (o.json !== false) cfg.responseMimeType = 'application/json';
    if (withThinkingOff && canDisableThinking(model)) {
      // 2.5 flash 계열은 '생각'이 출력 토큰을 먼저 먹어 빈 응답(MAX_TOKENS)이 되는 경우가 있다.
      cfg.thinkingConfig = { thinkingBudget: 0 };
    }
    return cfg;
  }

  async function callOnce(model, key, prompt, opts) {
    const o = opts || {};
    const contents = [{ role: 'user', parts: [{ text: prompt }] }];
    const variants = [
      { config: buildConfig(o, model, true) },                    // 1차: JSON 모드 + thinking 끄기
      { config: buildConfig(o, model, false) },                   // 2차: thinking 설정 없이
      { config: { maxOutputTokens: o.maxTokens || 4096 } }        // 3차: 최소 payload
    ];
    let lastErr = null;
    for (let i = 0; i < variants.length; i++) {
      try {
        return await postOnce(model, key, { contents: contents, generationConfig: variants[i].config }, o.timeout);
      } catch (e) {
        lastErr = e;
        // 설정 때문에 거절된 400만 다음 변형으로 넘어간다. (한도·404 등은 즉시 반환)
        const retryable = e.status === 400 &&
          /invalid|unsupported|unknown|not supported|cannot|temperature|top_?p|responseMimeType|thinking|thinkingConfig|thinkingBudget/i.test((e.detail || '') + ' ' + (e.message || ''));
        if (!retryable) throw e;
      }
    }
    throw lastErr;
  }

  /* 모델 사슬을 돌며 호출. 한도(429)·혼잡(5xx)·404·설정오류는 다음 모델로 넘어간다. */
  async function call(key, preferred, prompt, opts) {
    const chain = await resolveChain(key, preferred);
    let lastErr = null;
    const tried = [];
    let attempts = 0;
    const maxAttempts = 4;
    for (let i = 0; i < chain.length && attempts < maxAttempts; i++) {
      attempts++;
      try {
        const text = await callOnce(chain[i], key, prompt, opts);
        tried.push(chain[i] + ':성공');
        return { text: text, model: chain[i], tried: tried };
      } catch (e) {
        lastErr = e;
        tried.push(chain[i] + ':' + (e.status || 'err'));
        const nextModel = e.status === 429 || e.status === 503 || e.status === 500 || e.status === 502 || e.status === 504 || e.status === 404 ||
          (e.status === 400 && /model|not found|unsupported|invalid argument/i.test(e.detail || e.message || '')) ||
          (e.status === 0 && !e.emptyResult);
        if (!nextModel) break;
        if (e.status === 503 || e.status === 500) await new Promise(function (r) { setTimeout(r, 700); });
      }
    }
    if (lastErr && lastErr.status === 429) {
      const raw = { g: lastErr.googleMessage, r: lastErr.raw, m: lastErr.model, k: lastErr.kind };
      lastErr = new Error('무료 등급 요청 한도를 넘었습니다(429). 1~2분 뒤 다시 시도해 주세요. (시도: ' + tried.join(' → ') + ')');
      lastErr.status = 429;
      lastErr.googleMessage = raw.g || '';
      lastErr.raw = raw.r || '';
      lastErr.kind = raw.k || 'http';
      lastErr.model = raw.m || '';
    } else if (lastErr && tried.length) {
      try { lastErr.message += ' (시도: ' + tried.join(' → ') + ')'; } catch (e) {}
    }
    if (lastErr) {
      lastErr.tried = tried.join(' → ');
      SB.ai.lastError = lastErr;
    }
    throw lastErr || new Error('사용할 수 있는 Gemini 모델을 찾지 못했습니다. [🔑 내 API 키]에서 모델을 바꿔 보세요.');
  }

  /* ---------------- JSON 파서 ---------------- */
  function cutBalanced(s) {
    let depth = 0, inStr = false, esc = false;
    for (let i = 0; i < s.length; i++) {
      const ch = s[i];
      if (inStr) {
        if (esc) { esc = false; continue; }
        if (ch === '\\') { esc = true; continue; }
        if (ch === '"') inStr = false;
        continue;
      }
      if (ch === '"') { inStr = true; continue; }
      if (ch === '{' || ch === '[') depth++;
      else if (ch === '}' || ch === ']') {
        depth--;
        if (depth === 0) return s.slice(0, i + 1);
      }
    }
    return s;
  }

  function closeOpen(s) {
    let depthStack = [], inStr = false, esc = false;
    for (let i = 0; i < s.length; i++) {
      const ch = s[i];
      if (inStr) {
        if (esc) { esc = false; continue; }
        if (ch === '\\') { esc = true; continue; }
        if (ch === '"') inStr = false;
        continue;
      }
      if (ch === '"') { inStr = true; continue; }
      if (ch === '{') depthStack.push('}');
      else if (ch === '[') depthStack.push(']');
      else if (ch === '}' || ch === ']') depthStack.pop();
    }
    let out = s;
    if (inStr) out += '"';
    // 잘린 마지막 값 정리 (콤마·미완성 키 제거)
    out = out.replace(/,\s*$/, '').replace(/,\s*"[^"]*"\s*:\s*$/, '').replace(/,\s*$/, '');
    while (depthStack.length) out += depthStack.pop();
    return out;
  }

  function tryParse(s) {
    try { return JSON.parse(s); } catch (e) { return undefined; }
  }

  function parseJson(text) {
    let s = String(text == null ? '' : text).trim();
    if (!s) throw new Error('AI 응답이 비어 있습니다. 다시 생성해 주세요.');
    s = s.replace(/^\uFEFF/, '').replace(/```[a-zA-Z]*/g, '').replace(/```/g, '').trim();
    s = s.replace(/[\u201C\u201D\u2033]/g, '"').replace(/[\u2018\u2019]/g, "'");
    const start = s.search(/[\[{]/);
    if (start > 0) s = s.slice(start);
    let v = tryParse(s);
    if (v !== undefined) return v;
    let body = cutBalanced(s);
    v = tryParse(body);
    if (v !== undefined) return v;
    body = body.replace(/,\s*([}\]])/g, '$1');
    v = tryParse(body);
    if (v !== undefined) return v;
    let fixed = closeOpen(body).replace(/,\s*([}\]])/g, '$1');
    v = tryParse(fixed);
    if (v !== undefined) return v;
    // 마지막으로, 잘린 꼬리를 한 단계씩 덜어내며 시도
    for (let cut = fixed.length - 1; cut > 20; cut -= 12) {
      const frag = closeOpen(fixed.slice(0, cut)).replace(/,\s*([}\]])/g, '$1');
      v = tryParse(frag);
      if (v !== undefined) return v;
    }
    throw new Error('AI 응답을 해석하지 못했습니다. 다시 생성해 주세요.');
  }
  SB.parseJson = parseJson;

  function arr(x, n) { return Array.isArray(x) ? x.filter(Boolean).slice(0, n) : []; }
  function str(x, fb) { return (typeof x === 'string' && x.trim()) ? x.trim() : (fb || ''); }
  function num(x) { const v = parseFloat(x); return isFinite(v) ? v : 0; }

  /* ---------------- 연결 테스트 ---------------- */
  SB.ai.testKey = async function (key, model) {
    const models = await fetchModels(key, true).catch(function () { return []; });
    const prompt = '정확히 다음 JSON만 출력하세요: {"ok":true,"msg":"연결 성공"}';
    const r = await call(key, model, prompt, { json: true, maxTokens: 256, timeout: 45000 });
    let ok = false;
    try { ok = !!parseJson(r.text).ok; } catch (e) { ok = /true/.test(r.text); }
    if (!ok) throw new Error('응답 형식이 예상과 다릅니다. 다시 시도해 주세요.');
    return { model: r.model, total: models.length, best: models[0] || r.model };
  };

  /* ---------------- 쇼츠 대본 : 성격이 다른 3가지 버전 ---------------- */
  const VARIANTS = [
    {
      key: 'hook',
      short: '①',
      label: '후킹·호기심형',
      desc: '첫 3초에 궁금증·손해로 붙잡기',
      brief: '정보 격차로 궁금하게 만든다. 첫 문장은 "이거 모르고 사면~", "아직도 ~하세요?" 같은 손해·의문형. 중간에 반전이나 의외의 사실을 하나 심고, 끝까지 봐야 답이 나오게 구성한다. 말투는 친근한 해요체, 문장은 짧게.'
    },
    {
      key: 'empathy',
      short: '②',
      label: '공감·리뷰형',
      desc: '실사용 후기처럼 담백하게',
      brief: '실제로 사서 써 본 사람이 옆에서 말해 주는 톤. 구체적인 장면(아이 간식, 아침 식탁, 선물)과 겪었던 불편을 먼저 짚고, 이 상품이 그걸 어떻게 해결했는지 담담하게. 과장·느낌표 최소, "저는 ~했어요" 1인칭 경험담. 숫자는 입력에 있는 것만.'
    },
    {
      key: 'deal',
      short: '③',
      label: '특가·긴급구매형',
      desc: '가격·수량으로 바로 결제하게',
      brief: '가격 대비 이득을 가장 크게. 정가와 판매가를 대비시키고, 한정 수량·오늘까지·선착순 같은 긴장감을 만든다. 마지막 컷은 강한 주문 유도(CTA). 숫자는 입력값 그대로, 없는 수량·기한은 만들지 않는다.'
    }
  ];
  SB.ai.VARIANTS = VARIANTS;

  function toneLine(tone) {
    const toneMap = {
      deal: '후킹 특가 — 손해 보기 싫은 사람의 심리를 건드리는 짧고 강한 세일즈. 단, 과장·허위 금지',
      vlog: '감성 브이로그 — 산지·일상 스토리. 담담하게 말하듯 따뜻한 구어체',
      review: '정보성 리뷰 — 스펙·비교·꿀팁. 믿고 보는 전문가 톤'
    };
    return toneMap[tone] || toneMap.deal;
  }

  function shortsPrompt(input, cutCount) {
    const dur = Number(input.duration) || 15;
    return [
      '너는 유튜브 쇼츠·릴스로 한국 이커머스 매출을 만드는 숏폼 PD 겸 커머스 카피라이터다.',
      '아래 상품으로 9:16 세로 영상 대본을 서로 성격이 다른 3가지 버전으로 쓴다.',
      '세 버전은 첫 문장부터 구성까지 확실히 달라야 한다. 같은 문장을 돌려쓰지 마라.',
      '',
      '[문장 원칙]',
      '- 훅은 3초 안에 읽히는 한 문장. 26자 이내. 숫자·손해·궁금증 중 하나로 시작한다.',
      '- 컷 자막은 버전마다 정확히 ' + cutCount + '개. 각 20자 이내(공백 포함), 한 줄. 말하듯 쓴다.',
      '- 각 컷의 sub는 20자 이내 보조 문구. 자막과 같은 말을 반복하지 말고 근거·수치·상황을 덧붙인다.',
      '- 마지막 컷은 가격과 주문 유도. 가격은 입력값 그대로 쓴다(없으면 만들지 않는다).',
      '- 금지: 이모지, "최고", "완벽", "100%", 의학적 효능, 확인되지 않은 1위 주장.',
      '- 해시태그는 버전마다 정확히 8개. 각 #으로 시작, 띄어쓰기 없이.',
      '- 모든 문장은 한국어. 존댓말과 반말을 섞지 않는다(기본은 해요체).',
      input.prompt ? '- 아래 [프롬프트북 지시]를 반영한다. 상품 정보와 충돌하면 상품 정보를 따른다.' : null,
      '',
      '[세 가지 버전]',
      VARIANTS.map(function (v) {
        return v.short + ' key="' + v.key + '" (' + v.label + ') — ' + v.brief;
      }).join('\n'),
      '',
      '[상품 정보]',
      '상품명: ' + (input.name || ''),
      '핵심 소구점/가격: ' + (input.points || ''),
      '톤앤매너: ' + toneLine(input.tone),
      '브랜드: ' + (input.brand || ''),
      '마지막 CTA 문구: ' + (input.cta || '지금 주문하기'),
      '영상 길이: ' + dur + '초',
      input.prompt ? '\n[프롬프트북 지시]\n' + input.prompt : null,
      '',
      '아래 JSON 스키마로만 출력하세요. 설명·주석·코드펜스 금지.',
      '{"variants":[{"key":"hook","title":"영상 제목","hook":"첫 3초 훅",',
      '"cuts":[{"caption":"컷 자막","sub":"보조 문구"}],',
      '"priceLine":"가격 한 줄","cta":"마지막 주문 문구","hashtags":["#태그1","#태그2"]},',
      '{"key":"empathy", ... 같은 형식 ...},{"key":"deal", ... 같은 형식 ...}]}'
    ].filter(function (x) { return x !== null; }).join('\n');
  }

  function normTags(list) {
    const tags = arr(list, 8).map(function (t) { return String(t).trim(); }).filter(Boolean)
      .map(function (t) { return t.charAt(0) === '#' ? t.replace(/\s+/g, '') : '#' + t.replace(/\s+/g, ''); });
    while (tags.length < 8) tags.push('#' + ['추천', '쇼핑', '신상', '오늘의상품'][tags.length % 4]);
    return tags.slice(0, 8);
  }

  function normCuts(list) {
    return arr(list, 8).map(function (c) {
      return {
        caption: str(c && c.caption, '').replace(/\s+/g, ' '),
        sub: str(c && c.sub, '').replace(/\s+/g, ' ')
      };
    }).filter(function (c) { return c.caption; });
  }

  function scriptFrom(raw, meta, input) {
    const cuts = normCuts(raw && raw.cuts);
    if (!cuts.length) return null;
    return {
      key: meta.key,
      short: meta.short,
      label: meta.label,
      desc: meta.desc,
      title: str(raw.title, input.name),
      hook: str(raw.hook, '이 상품, 사기 전에 꼭 보세요'),
      cuts: cuts,
      priceLine: str(raw.priceLine, ''),
      cta: str(raw.cta, input.cta || '지금 주문하기'),
      hashtags: normTags(raw.hashtags)
    };
  }

  function pickRawList(data) {
    if (Array.isArray(data)) return data;
    if (data && Array.isArray(data.variants)) return data.variants;
    if (data && data.hook && Array.isArray(data.cuts)) return [data];   // 예전 형식 응답 호환
    return [];
  }

  SB.ai.generateShorts = async function (input) {
    const key = SB.api.getKey();
    if (!key) {
      await SB.util.sleep(700);
      return { variants: SB.sample.shortsVariants(input), source: 'sample' };
    }
    const dur = Number(input.duration) || 15;
    const cutCount = dur >= 30 ? 6 : dur >= 20 ? 5 : 4;
    const prompt = shortsPrompt(input, cutCount);

    const attempts = [
      { maxTokens: 4096, timeout: 90000 },
      { maxTokens: 8192, timeout: 90000 }
    ];
    let list = [];
    let used = null;
    let lastParseErr = null;
    let validCount = 0;

    for (let a = 0; a < attempts.length; a++) {
      const r = await call(key, SB.api.getModel(), prompt, attempts[a]);
      used = r;
      let data;
      try { data = parseJson(r.text); }
      catch (e) {
        lastParseErr = e;
        if (a === 0) continue;    // 한 번 더 큰 토큰으로 자동 재시도
        break;
      }
      list = pickRawList(data);
      // 컷 자막이 살아 있는 버전만 인정한다 (잘린 JSON이면 여기서 걸린다)
      validCount = list.filter(function (v) { return v && Array.isArray(v.cuts) && v.cuts.length; }).length;
      if (validCount) break;
      if (a < attempts.length - 1) { list = []; continue; }   // 자동 재시도
    }

    if (!validCount) {
      const err = new Error(lastParseErr
        ? 'AI 응답이 중간에 잘렸거나 형식이 깨졌습니다. 1회 더 큰 토큰으로 자동 재시도했지만 실패했습니다.'
        : 'AI가 컷 자막이 있는 대본을 만들지 못했습니다. 다시 시도해 주세요.');
      err.status = 0;
      err.kind = lastParseErr ? 'parse' : 'empty';
      err.model = used && used.model;
      err.googleMessage = (lastParseErr ? 'JSON 파싱 실패 · ' : 'cuts 없음 · ') + '응답 앞부분: ' + String(used && used.text || '').slice(0, 300);
      err.raw = String(used && used.text || '').slice(0, 4000);
      SB.ai.lastError = err;
      throw err;
    }

    // 키(hook/empathy/deal)를 기준으로 순서를 맞춘다
    const variants = [];
    const fb = SB.sample.shortsVariants(input);
    VARIANTS.forEach(function (meta, i) {
      let raw = null;
      for (let j = 0; j < list.length; j++) {
        if (list[j] && String(list[j].key || '') === meta.key) { raw = list[j]; break; }
      }
      if (!raw) raw = list[i];
      const s = scriptFrom(raw, meta, input);
      if (s) variants.push(s);
      else if (fb[i]) variants.push(fb[i]);
    });
    if (!variants.length) throw new Error('AI가 대본을 만들지 못했습니다. 다시 시도해 주세요.');

    return { variants: variants, source: 'gemini', model: used && used.model }
  };

  /* ---------------- 상세페이지 ---------------- */
  SB.ai.generateDetail = async function (input) {
    const key = SB.api.getKey();
    if (!key) {
      await SB.util.sleep(850);
      return SB.sample.detailContent(input);
    }
    const prompt = [
      '너는 와디즈·마켓컬리·브랜드 자사몰 상세페이지를 써 온 15년차 커머스 카피라이터다.',
      '아래 상품의 상세페이지 카피와 SEO 요소를 만든다. 실제로 매출이 나는 상세페이지처럼 쓴다.',
      '',
      '[글쓰기 원칙]',
      '- 기계적인 나열("~습니다. ~습니다.") 금지. 짧은 문장과 긴 문장을 섞고, 고객이 실제로 하는 말투로 쓴다.',
      '- 사실은 입력에 있는 것만. 없는 수치·인증·수상·1위는 만들지 않는다. 모르면 "상품 상세 참조".',
      '- 효능·치료·다이어트 보장 표현 금지.',
      '- 형용사 남발 대신 장면을 그린다. 예: "아침에 껍질을 벗기면 손끝에 향이 묻습니다"',
      '',
      '[항목별 조건]',
      '- seoNames: 검색용 상품명 5안. 각 50자 이내. 1안은 핵심 키워드 앞배치, 2안은 혜택(오늘출발·무료배송), 3안은 시즌/용도, 4안은 선물/세트, 5안은 채널 추천형.',
      '- tags: 검색 태그 10개(각 15자 이내, # 없이).',
      '- hook.headline: 커버에 얹힐 2줄 이내 헤드라인. 24자 이내, 강하게. sub: 40자 이내 한 줄.',
      '- empathy.title: 고객이 겪는 상황을 찌르는 제목 20자 이내. body: 공감 2~3문장, 130자 이내, 구어체.',
      '- strengths: 정확히 3개. title 18자 이내(명사형 말고 문장형), desc 60~95자. 각기 다른 이유(신선도/공정/가격/포장/관리).',
      '- spec: 4~6행. label 8자 이내, value 28자 이내.',
      '- reviews: 실제 구매 후기처럼 3개. name은 "김**" 형태, stars는 4~5, text는 40~80자 구어체. 과장 금지, 아쉬운 점 1개 포함해도 좋다.',
      '- checklist: 구매 전 확인할 점 3~4개. 각 30자 이내.',
      '- care: 보관·사용법 2문장(100자 이내).',
      '- cta: title 20자 이내, sub 50자 이내, button 8자 이내.',
      '- channelTips: ' + (input.channel || '스마트스토어') + ' 실전 팁 3개, 각 60자 이내.',
      input.prompt ? '- 아래 [프롬프트북 지시]를 따른다. 확인되지 않은 사실은 추가하지 않는다.' : null,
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
      '아래 JSON 스키마로만 출력하세요. 설명·코드펜스 금지.',
      '{"seoNames":["","","","",""],"tags":["","","","","","","","","",""],',
      '"hook":{"headline":"","sub":""},"empathy":{"title":"","body":""},',
      '"strengths":[{"title":"","desc":""}],"spec":[{"label":"","value":""}],',
      '"reviews":[{"name":"","stars":5,"text":""}],"checklist":[""],',
      '"care":{"title":"","body":""},"cta":{"title":"","sub":"","button":""},"channelTips":["","",""]}'
    ].filter(function (x) { return x !== null; }).join('\n');

    const r = await call(key, SB.api.getModel(), prompt, { maxTokens: 8192 });
    let d;
    try { d = parseJson(r.text); }
    catch (e) { throw new Error('AI 응답을 해석하지 못했습니다. [✨ 상세페이지 · SEO 생성]을 한 번 더 눌러 주세요.'); }

    const fb = SB.sample.detailContent(input);
    const names = arr(d.seoNames, 5).map(function (x) { return str(x, ''); }).filter(Boolean);
    while (names.length < 5) names.push(fb.seoNames[names.length] || input.name);

    const tags = arr(d.tags, 10).map(function (x) { return String(x).replace(/^#/, '').trim(); }).filter(Boolean);
    while (tags.length < 10) tags.push(fb.tags[tags.length] || '추천상품');

    const strengths = arr(d.strengths, 3).map(function (s) { return { title: str(s.title, ''), desc: str(s.desc, '') }; }).filter(function (s) { return s.title; });
    while (strengths.length < 3) strengths.push(fb.strengths[strengths.length]);

    const spec = arr(d.spec, 6).map(function (s) { return { label: str(s.label, ''), value: str(s.value, '') }; }).filter(function (s) { return s.label && s.value; });
    if (spec.length < 3) fb.spec.forEach(function (s) { if (spec.length < 5 && !spec.some(function (x) { return x.label === s.label; })) spec.push(s); });

    const reviews = arr(d.reviews, 3).map(function (v) {
      return { name: str(v.name, '김**'), stars: Math.max(3, Math.min(5, Math.round(num(v.stars) || 5))), text: str(v.text, '') };
    }).filter(function (v) { return v.text; });
    while (reviews.length < 3) reviews.push(fb.reviews[reviews.length]);

    const checklist = arr(d.checklist, 4).map(function (x) { return str(x, ''); }).filter(Boolean);
    while (checklist.length < 3) checklist.push(fb.checklist[checklist.length]);

    return {
      seoNames: names.slice(0, 5),
      tags: tags.slice(0, 10),
      hook: { headline: str(d.hook && d.hook.headline, fb.hook.headline), sub: str(d.hook && d.hook.sub, fb.hook.sub) },
      empathy: { title: str(d.empathy && d.empathy.title, fb.empathy.title), body: str(d.empathy && d.empathy.body, fb.empathy.body) },
      strengths: strengths.slice(0, 3),
      spec: spec.slice(0, 6),
      reviews: reviews.slice(0, 3),
      checklist: checklist.slice(0, 4),
      care: { title: str(d.care && d.care.title, fb.care.title), body: str(d.care && d.care.body, fb.care.body) },
      cta: {
        title: str(d.cta && d.cta.title, fb.cta.title),
        sub: str(d.cta && d.cta.sub, fb.cta.sub),
        button: str(d.cta && d.cta.button, fb.cta.button)
      },
      channelTips: (arr(d.channelTips, 3).map(function (x) { return str(x, ''); }).filter(Boolean)).concat(fb.channelTips).slice(0, 3),
      source: 'gemini',
      model: r.model
    };
  };

  /* ---------------- TTS (성우 나레이션) ---------------- */
  const TTS_FALLBACKS = ['gemini-2.5-flash-preview-tts', 'gemini-2.5-pro-preview-tts'];

  function b64ToBytes(b64) {
    const bin = atob(b64);
    const out = new Uint8Array(bin.length);
    for (let i = 0; i < bin.length; i++) out[i] = bin.charCodeAt(i);
    return out;
  }

  let ttsModelCache = '';
  SB.ai.findTTSModel = async function () {
    const key = SB.api.getKey();
    if (!key) return TTS_FALLBACKS[0];
    if (ttsModelCache) return ttsModelCache;
    try {
      const res = await fetch(BASE + '/models?pageSize=1000&key=' + encodeURIComponent(key));
      if (!res.ok) return TTS_FALLBACKS[0];
      const body = await res.json();
      const names = ((body && body.models) || []).map(function (m) {
        return { name: String(m.name || '').replace(/^models\//, ''), methods: m.supportedGenerationMethods || [] };
      }).filter(function (m) { return /tts|speech/i.test(m.name) && !/embedding|aqa|imagen|veo/i.test(m.name); });
      if (!names.length) return TTS_FALLBACKS[0];
      // flash-preview-tts → pro-preview-tts → 나머지 순으로 선호
      names.sort(function (a, b) {
        const score = function (n) { return /flash.*tts/i.test(n.name) ? 3 : /2\.5.*tts/i.test(n.name) ? 2 : 1; };
        return score(b) - score(a);
      });
      ttsModelCache = names[0].name;
      return ttsModelCache;
    } catch (e) { return TTS_FALLBACKS[0]; }
  };

  /* text를 voiceName 목소리로 합성해 AudioBuffer로 돌려준다.
     opts.model을 주면 그 모델만 사용(자동 탐색 생략) */
  SB.ai.tts = async function (text, voiceName, styleText, opts) {
    const key = SB.api.getKey();
    if (!key) throw new Error('API 키가 없습니다.');
    const o = opts || {};
    const model = o.model || await SB.ai.findTTSModel();
    const style = styleText || 'Read the following Korean narration naturally, like a professional Korean voice actor in a shopping short-form video.';
    const body = {
      contents: [{ parts: [{ text: style + '\n\n' + String(text || '') }] }],
      generationConfig: {
        responseModalities: ['AUDIO'],
        speechConfig: { voiceConfig: { prebuiltVoiceConfig: { voiceName: voiceName || 'Kore' } } }
      }
    };
    const ctrl = new AbortController();
    const timer = setTimeout(function () { ctrl.abort(); }, o.timeout || 60000);
    try {
      const res = await fetch(BASE + '/models/' + encodeURIComponent(model) + ':generateContent?key=' + encodeURIComponent(key), {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        signal: ctrl.signal,
        body: JSON.stringify(body)
      });
      const txt = await res.text();
      let data = null;
      try { data = JSON.parse(txt); } catch (e) {}
      if (!res.ok) {
        const err = new Error(errMsg(res.status, data));
        err.status = res.status;
        err.googleMessage = (data && data.error && data.error.message) || '';
        err.raw = String(txt || '').slice(0, 2000);
        err.model = model;
        err.kind = 'tts';
        throw err;
      }
      const part = data && data.candidates && data.candidates[0] && data.candidates[0].content &&
        data.candidates[0].content.parts && data.candidates[0].content.parts[0];
      const inline = part && part.inlineData;
      if (!inline || !inline.data) throw new Error('음성 응답이 비어 있습니다. (' + model + ')');
      const mime = inline.mimeType || 'audio/L16;rate=24000';
      const rate = parseInt((mime.match(/rate=(\d+)/) || [])[1] || '24000', 10);
      const bytes = b64ToBytes(inline.data);
      const pcm = new Int16Array(bytes.buffer, 0, Math.floor(bytes.length / 2));
      const f32 = new Float32Array(pcm.length);
      for (let i = 0; i < pcm.length; i++) f32[i] = pcm[i] / 32768;
      const ctx = SB.audio.ctx() || (SB.audio.ensure ? SB.audio.ensure() : null);
      if (!ctx) throw new Error('오디오를 준비하지 못했습니다.');
      const buf = ctx.createBuffer(1, f32.length, rate);
      buf.getChannelData(0).set(f32);
      return { buffer: buf, duration: buf.duration, model: model, voice: voiceName || 'Kore' };
    } finally { clearTimeout(timer); }
  };
})();
