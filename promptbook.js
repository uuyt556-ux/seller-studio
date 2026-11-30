/* =========================================================================
   셀러부스트 AI — promptbook.js
   업종별 복붙 프롬프트북 · 쇼츠 훅 30선 · 첫 30일 실행 미션
   ========================================================================= */
(function () {
  'use strict';

  const SB = window.SB = window.SB || {};
  const U = SB.util;

  /* ================= 카테고리 ================= */
  const CATS = [
    { id: 'all',     label: '전체',          icon: '✨' },
    { id: 'agri',    label: '농수산·식품',    icon: '🍊' },
    { id: 'beauty',  label: '뷰티·패션',      icon: '💄' },
    { id: 'living',  label: '생활용품',       icon: '🧺' },
    { id: 'digital', label: '디지털·전자책',  icon: '📘' },
    { id: 'hooks',   label: '쇼츠 훅 30선',   icon: '🎬' }
  ];

  /* ================= 업종별 프롬프트 ================= */
  const PROMPTS = [
    /* ---------- 농수산·식품 ---------- */
    {
      id: 'agri-1', cat: 'agri', tag: '훅 5안', title: '산지 직송 첫 3초 훅 5안',
      body: `너는 한국 농수산 쇼츠 광고 카피라이터다. 아래 상품의 첫 3초 훅을 5개 만들어라.

[상품] 상품명: (예: 제주 노지 햇감귤 10kg 로얄과) / 산지: (예: 서귀포) / 수확·출하: (예: 11월 28일 수확) / 핵심 수치: (예: 당도 11브릭스, 흠집 5% 이내)

조건:
- 각 훅은 25자 이내 한 문장. 스크롤을 멈추게 하는 말투.
- 구성: 손실 회피형 2개, 가격 반전형 1개, 숫자 제시형 1개, 질문형 1개.
- 과장·허위·"최저가 보장" 표현 금지. 실제 수치만 쓰고 모르는 값은 비워 둔다.
- 농수산물은 "신선함"이 아니라 "언제, 어디서, 어떻게"로 말한다.

출력: 번호. 훅 문장 — (왜 먹히는지 한 줄)`
    },
    {
      id: 'agri-2', cat: 'agri', tag: '상세 카피', title: '제철 상품 상세페이지 스토리 카피',
      body: `너는 스마트스토어 상위 1% 셀러의 상세페이지 카피라이터다. 아래 제철 상품의 상세 카피를 써라.

[입력] 상품명 / 산지 / 수확 시기 / 중량·등급 / 당도·수치 / 발송 방식 / 보관법

구성 (각 항목 소제목 + 본문 2~3문장):
1) 메인 훅: 왜 지금 이 상품인가 (제철·수확 시기 근거)
2) 공감: 구매 전 고민 (흠집, 당도 편차, 배송 파손)
3) 강점 3개: 수치와 과정으로만 설명
4) 보관·먹는 법 2문장
5) CTA: 오늘 주문 시 발송 일정

규칙: 실제 사실만 사용. "국내산 1위", "당도 보장" 같은 확인 불가한 표현 금지. 문장은 짧게, 20자 안팎.`
    },
    {
      id: 'agri-3', cat: 'agri', tag: '가격 설계', title: '가격 저항 낮추는 구성 비교 카피',
      body: `아래 상품의 1kg·3kg·5kg 구성을 비교하는 상세페이지 문구를 만들어라.

[입력] 각 구성의 판매가·정가·배송비

출력:
1) 100g당 단가 표 (구성 / 판매가 / 100g당 / 배송비 포함 총액)
2) "가장 많이 팔리는 구성"을 하나 정하고, 그 이유를 3문장으로 (가족 소비 속도, 보관 기간, 배송비 1회)
3) 1kg 구매자에게 3kg을 권하는 한 문장 (강요 없이)
4) 5kg 구매자에게 필요한 보관 안내 1문장

규칙: 계산은 실제 숫자로. 반올림 표시. "무조건 이득" 같은 단정 금지.`
    },
    {
      id: 'agri-4', cat: 'agri', tag: 'FAQ', title: '배송·신선도 불안 해소 FAQ 8개',
      body: `농수산물 상세페이지에 넣을 FAQ 8개를 Q/A로 써라.

[입력] 발송 요일·마감 시간 / 택배사 / 도착 예상 / 포장 방식(아이스팩·보냉) / 교환·반품 규정 / 흠집·크기 편차 기준

조건:
- 실제 구매 전 가장 많이 나오는 불안 8가지: 배송 지연, 파손, 당도, 크기, 흠집, 보관, 교환, 재구매
- 답변은 2문장 이내. 정책에 없는 내용은 "판매자 문의"로 남긴다.
- 첫 문장은 결론부터. ("당일 발송입니다." 처럼)
- 소비자 보호 기준(청약철회, 신선식품 예외)을 벗어나는 문구는 쓰지 않는다.

출력: Q. … / A. … 형식 8개`
    },
    {
      id: 'agri-5', cat: 'agri', tag: '리뷰 분석', title: '리뷰에서 구매 이유 5가지 뽑기',
      body: `아래 실제 리뷰를 붙여넣을 테니, 구매 이유를 분석해 상세페이지 문장으로 바꿔라.

[리뷰 붙여넣기]
(여기에 리뷰 원문 5~20개)

출력:
1) 반복되는 구매 동기 5가지 (각각 근거 리뷰 표현 인용)
2) 그중 상세페이지 상단에 넣을 1가지 + 이유
3) 상세페이지에 그대로 쓸 문장 5개 (고객 표현을 다듬어서, 20자 이내)
4) 재구매를 부르는 문구 1개
5) 불만·아쉬움 키워드 3개와 개선 액션

규칙: 리뷰에 없는 내용은 만들지 않는다. 개인정보(이름·연락처)는 지우고 분석한다.`
    },
    {
      id: 'agri-6', cat: 'agri', tag: '선물 각도', title: '선물·가족 간식 제안 문구',
      body: `아래 농수산 상품을 선물·가족 간식 각도로 파는 문구를 만들어라.

[입력] 상품명 / 중량 / 가격 / 보관·유통기한 / 포장 상태

출력:
1) 대상별 제안 3종 — 부모님 / 아이 간식 / 지인·명절 선물 (각 2문장, 무엇이 좋은지 구체적으로)
2) 선물 포장·메시지 카드 안내 1문장 (가능/불가 명확히)
3) "집에서 먹기"와 "선물하기" 중 추천 1가지 + 이유
4) 주문 시기 안내 (명절·연말 발송 마감 기준)

규칙: 건강 효능 표현 금지("면역에 좋다" 등). 실제 포장·배송 사실만.`
    },

    /* ---------- 뷰티·패션 ---------- */
    {
      id: 'beauty-1', cat: 'beauty', tag: '훅 5안', title: '피부 고민별 첫 3초 훅 5안',
      body: `너는 뷰티 쇼츠 카피라이터다. 아래 제품의 첫 3초 훅을 5개 만들어라.

[입력] 제품명 / 카테고리(토너·크림·선케어 등) / 사용감 / 핵심 성분 / 용량·가격

조건:
- 고민별로 1개씩: 건조함, 모공·피지, 칙칙함, 민감함, 번들거림
- 25자 이내, "쓰면 좋아진다" 대신 "이런 상황에 쓴다"로
- 치료·재생·미백 보장 등 기능성 오인 표현 절대 금지
- 성분은 함량·배합 사실만 언급

출력: 번호. 훅 — (타깃 고민)`
    },
    {
      id: 'beauty-2', cat: 'beauty', tag: '상세 카피', title: '성분·사용감 설명 (효능 과장 없이)',
      body: `아래 화장품의 상세페이지 성분·사용감 섹션을 써라.

[입력] 전성분 중 핵심 성분 3개와 함량 / 제형(젤·로션) / 향 / 용량 / 사용 순서

출력:
1) 성분 3개: "무엇을 하는 성분인지"를 담백하게 1문장씩 (피부 작용 단정 금지)
2) 제형·사용감 3문장 (발림성, 흡수, 잔여감)
3) 사용 순서 4단계 (아침/저녁 구분)
4) 이런 분께 / 이런 분은 피하세요 (각 2개)
5) 전성분 표기 안내 문장

규칙: "재생", "치료", "미백 보장" 금지. 기능성화장품이 아니면 기능성 표현 금지.`
    },
    {
      id: 'beauty-3', cat: 'beauty', tag: '불안 해소', title: '사이즈·핏 불안 해소 카피',
      body: `아래 의류 상품의 사이즈·핏 불안을 줄이는 상세 문구를 만들어라.

[입력] 상품명 / 소재·혼용률 / 실측 사이즈표(어깨·가슴·총장·소매) / 모델 키·몸무게·착용 사이즈 / 신축성 / 세탁법

출력:
1) "실측 기준" 안내 1문장 + 측정 방법
2) 체형별 추천 3가지 (마른 편 / 보통 / 넉넉한 편)
3) 모델 착용 기준 문장 (키·몸무게·사이즈)
4) 교환 사유 1위(사이즈) 대응 문구 — 교환 절차 요약
5) 세탁·수축 안내 2문장

규칙: 실측값만 사용. "정사이즈" 단정 금지.`
    },
    {
      id: 'beauty-4', cat: 'beauty', tag: '코디', title: '코디 3가지 제안서',
      body: `아래 의류·잡화로 코디 3가지를 제안해 쇼츠 자막과 상세 문구로 만들어라.

[입력] 상품명 / 색상 / 소재 / 핏 / 가격

출력:
1) 코디 3종: 출근 / 주말 / 여행 (각 상의·하의·신발·가방 조합, 색상 명시)
2) 각 코디의 쇼츠 자막 1줄 (20자 이내)
3) "이 상품 하나로 3가지" 요약 문장
4) 어울리지 않는 조합 1가지와 이유
5) 사진 촬영 팁 2가지 (배경·각도)

규칙: 보유하지 않은 상품을 특정 브랜드로 단정하지 않는다. 색상 이름은 실제 색으로.`
    },
    {
      id: 'beauty-5', cat: 'beauty', tag: 'CS', title: '리뷰 답글 템플릿 3종',
      body: `아래 상황별 리뷰 답글 템플릿을 만들어라.

[입력] 브랜드명 / 제품명 / 교환·반품 정책 / 고객센터 운영 시간

출력 (각 3~4문장, 정중한 존댓말):
1) 별5 · 칭찬 리뷰 — 재구매 유도 없이 감사 + 사용 팁 1개
2) 별3 · 아쉬움 리뷰 — 사과 + 원인 설명 + 해결 제안(교환/환불 절차)
3) 별1 · 강한 불만 — 사실 확인 요청 + 책임 범위 + 처리 기한

규칙: 변명 금지, 첫 문장은 사과나 감사. 개인정보 요구는 "채널 메시지"로 안내. 보상 약속은 정책 범위 안에서만.`
    },
    {
      id: 'beauty-6', cat: 'beauty', tag: '재고 정리', title: '시즌오프·재고 정리 카피',
      body: `아래 상품의 시즌오프·재고 정리 카피를 써라.

[입력] 상품명 / 정상가 / 할인가 / 할인 사유 / 재고 수량 / 사이즈·색상 잔여

출력:
1) 쇼츠 훅 3개 (가격 반전형 2, 마감형 1) — 25자 이내
2) 상세페이지 상단 문구 2문장 ("왜 지금 싼지"를 솔직하게)
3) 사이즈·색상 잔여 안내 표
4) 재고 소진 시 안내 문구 1문장
5) 다음 시즌 정가 복귀 예고 1문장

규칙: "역대급", "역대 최저" 금지. 할인 사유를 숨기지 않는다. 실제 수량만.`
    },

    /* ---------- 생활용품 ---------- */
    {
      id: 'living-1', cat: 'living', tag: '훅 5안', title: '생활 불편 → 해결 훅 5안',
      body: `너는 생활용품 쇼츠 카피라이터다. 아래 제품의 첫 3초 훅을 5개 만들어라.

[입력] 제품명 / 해결하는 불편 / 사용 장소 / 크기·무게 / 가격

조건:
- "불편 상황"을 먼저 보여주는 훅 3개, "결과 수치" 훅 1개, "질문" 훅 1개
- 25자 이내, 생활 장면이 눈에 보이게 (주방, 욕실, 현관, 세탁)
- 시간 절약·청소 부담 같은 실제 이득으로 말한다

출력: 번호. 훅 — (어떤 불편을 건드리는지)`
    },
    {
      id: 'living-2', cat: 'living', tag: '스펙 표', title: '스펙 표 만들기 (치수·재질·무게)',
      body: `아래 생활용품의 스펙 표를 만들어라.

[입력] 제품명 / 치수(가로×세로×높이) / 재질 / 무게 / 색상 / 구성품 / 인증·KC 여부 / 제조국

출력:
1) 스펙 표 7행 (항목 / 값 / 비고)
2) "설치 공간" 안내 2문장 (실제 치수 기준 여유 공간)
3) 무게·들기 안내 1문장
4) 재질별 관리법 2문장
5) 오해 방지 문구 1문장 (사진과 실제 색·크기 차이)

규칙: 입력에 없는 인증·수치는 "상품 상세 참조"로. 추측 금지.`
    },
    {
      id: 'living-3', cat: 'living', tag: '컷 자막', title: '사용 전/후 컷 자막 4개',
      body: `아래 생활용품 쇼츠의 4컷 자막을 만들어라.

[입력] 제품명 / 사용 전 상황 / 사용 후 변화 / 사용 시간 / 핵심 기능

출력:
1컷 (불편): 20자 이내
2컷 (제품 등장): 20자 이내
3컷 (사용 장면): 20자 이내 + 보조 문구 15자
4컷 (결과 + 가격): 20자 이내

조건: 과장된 "0.1초", "완벽" 금지. 실제 사용 시간·횟수로. 마지막 컷은 가격과 주문 문구.`
    },
    {
      id: 'living-4', cat: 'living', tag: 'FAQ', title: '설치·관리 FAQ 6개',
      body: `아래 생활용품의 설치·관리 FAQ 6개를 Q/A로 써라.

[입력] 제품명 / 설치 방식(조립·부착·거치) / 필요 공구 / 소요 시간 / 세척·관리 / A/S 기간

출력: Q/A 6개
1) 설치 난이도와 소요 시간
2) 벽·바닥 재질별 설치 가능 여부
3) 분해·이사 시 재사용 가능 여부
4) 세척 방법과 금지 사항
5) 소모품·부속품 구매 방법
6) A/S 접수 방법과 기간

규칙: 답변 2문장 이내, 결론 먼저. 안전 관련(전기·화재·무게)은 명확히.`
    },
    {
      id: 'living-5', cat: 'living', tag: '묶음 구성', title: '묶음·1+1 구성 제안',
      body: `아래 생활용품의 묶음 판매 구성을 설계해라.

[입력] 단품가 / 원가 / 배송비 / 재고 / 소비 주기

출력:
1) 구성 3안: 1개 / 2개(1+1) / 4개(가족 구성)
2) 각 구성의 개당 단가와 절감액 (배송비 포함 기준)
3) 가장 추천하는 구성 1개 + 이유 2문장
4) 쇼츠 훅 1개 (묶음 각도)
5) 상세페이지 상단 문구 2문장
6) 반품·교환 시 묶음 처리 기준

규칙: 실제 원가·배송비로 계산. 마진이 남는지 마지막에 확인 문장으로 표시.`
    },
    {
      id: 'living-6', cat: 'living', tag: '선물 각도', title: '집들이·이사 선물 각도 카피',
      body: `아래 생활용품을 집들이·이사 선물 각도로 파는 문구를 만들어라.

[입력] 제품명 / 가격대 / 포장 / 크기 / 실용 기능

출력:
1) 선물 대상 3종: 신혼집 / 첫 자취 / 이사 온 지인 (각 2문장)
2) 가격대별 추천 (1만원대 / 2만원대 / 3만원대)
3) 포장·메시지 카드 가능 여부 1문장
4) "실용 선물"임을 강조하는 카피 1문장
5) 선물로 안 맞는 경우 1가지

규칙: 포장 사실만. "센스 있는" 같은 상투어 대신 장면으로.`
    },

    /* ---------- 디지털·전자책 ---------- */
    {
      id: 'digital-1', cat: 'digital', tag: '판매 페이지', title: '전자책 목차·베네핏 카피',
      body: `너는 디지털 상품(전자책·템플릿) 판매 페이지 카피라이터다. 아래 상품의 판매 문구를 써라.

[입력] 제목 / 분량(페이지) / 대상 독자 / 얻어 가는 것 3가지 / 가격 / 구성(PDF·노션 등)

출력:
1) 한 줄 정의 (20자 이내)
2) 이 책이 해결하는 문제 3개 (독자 언어로)
3) 목차 7개 (각 챕터 1문장 설명)
4) 읽고 나면 할 수 있는 것 5가지 (동사로 시작)
5) 이런 분께는 맞지 않습니다 2가지
6) 구매 CTA 3문장

규칙: "부업으로 월 500 보장" 같은 수익 보장 표현 금지. 분량·구성은 입력값만.`
    },
    {
      id: 'digital-2', cat: 'digital', tag: '신뢰', title: '신뢰 만드는 소개·이력 문장',
      body: `아래 판매자의 소개 문장을 써라.

[입력] 이름·닉네임 / 실제 경력·기간 / 다룬 상품 수 / 결과 수치(매출·구독자 등) / 실패 경험 1가지

출력:
1) 3문장 소개 (누구인지 → 무엇을 해왔는지 → 왜 이 자료를 만들었는지)
2) 숫자로 된 신뢰 문장 2개 (검증 가능한 것만)
3) 실패·시행착오 1문단 (150자)
4) "과장하지 않겠다"는 선언 1문장

규칙: 확인되지 않은 수치·수상·자격 금지. 경력은 실제 기간만.`
    },
    {
      id: 'digital-3', cat: 'digital', tag: '반박', title: '구매 망설임 3가지 반박',
      body: `아래 디지털 상품 구매를 망설이는 이유 3가지를 골라 반박 문구를 써라.

[입력] 상품 / 가격 / 대상 / 환불 정책 / 제공 방식

망설임 후보: "나한테 맞을까", "읽고 실천할 수 있을까", "가격이 아깝다", "이미 아는 내용 아닐까", "환불이 될까"

출력:
1) 망설임 3개에 대한 반박 (각 3문장, 공감 → 근거 → 다음 행동)
2) FAQ 3개 (Q/A)
3) 환불·교환 정책 안내 문장 (실제 정책만)
4) 마지막 한 문장 (강요 없이)

규칙: 압박·희소성 거짓 표현("오늘만") 금지.`
    },
    {
      id: 'digital-4', cat: 'digital', tag: '리드', title: '무료 샘플(리드) 제안 문구',
      body: `아래 디지털 상품의 무료 샘플(미끼 자료) 제안 문구를 만들어라.

[입력] 본상품 / 무료로 줄 수 있는 것(체크리스트·1챕터·템플릿) / 받는 방법(이메일·댓글·링크)

출력:
1) 무료 자료 제목 5안 (혜택이 보이게)
2) 신청 페이지 카피 4문장 (무엇을, 왜, 언제 받는지)
3) 받은 뒤 첫 화면 안내 문구 2문장
4) 본상품으로 이어지는 자연스러운 문장 2개
5) 개인정보 수집·이용 안내 1문장

규칙: 과한 약속 금지. 수집 항목은 최소(이메일만).`
    },
    {
      id: 'digital-5', cat: 'digital', tag: '가격', title: '가격 앵커링 3단 구성',
      body: `아래 디지털 상품의 가격 3단 구성을 설계해라.

[입력] 단품 가격 / 제공물 / 원하는 상위 상품 / 타깃 고객

출력:
1) 3단 구성 표 (라이트 / 스탠다드 / 패키지 — 가격·제공물·추천 대상)
2) "왜 3단인가" 설명 2문장
3) 가장 많이 팔릴 구성 1개 + 근거
4) 상위 구성의 가치를 올리는 추가물 3가지
5) 가격 표시 문구 3개 (할인·분할·환불 관점)

규칙: 실제 제공 가능한 것만. 없는 혜택으로 가격을 올리지 않는다.`
    },
    {
      id: 'digital-6', cat: 'digital', tag: '후기', title: '후기 인터뷰 질문지 7개',
      body: `아래 디지털 상품 구매자에게 후기를 받기 위한 인터뷰 질문 7개를 만들어라.

[입력] 상품 / 구매 전 상황 / 사용 후 기대 변화

출력:
1) 질문 7개 (구매 전 고민 → 사용 과정 → 결과 → 추천 대상)
2) 답변을 후기 카드로 바꾸는 편집 규칙 3가지 (과장 삭제, 수치 유지, 개인정보 제거)
3) 후기 카드 예시 1개 (2문장)
4) 후기 요청 메시지 템플릿 1개 (3문장)

규칙: 대가성 문구 표기 안내 포함("제공받아 작성"). 결과 보장 표현은 삭제.`
    }
  ];

  /* ================= 쇼츠 훅 30선 ================= */
  const HOOKS = [
    { id: 'h1',  style: '손실 회피', line: '이거 모르고 사면 한 박스 그냥 버립니다' },
    { id: 'h2',  style: '가격 반전', line: '이 가격에 이 품질이면, 손해 보는 건 파는 쪽입니다' },
    { id: 'h3',  style: '비교 차단', line: '다른 데서 사기 전에 이 3가지만 확인하세요' },
    { id: 'h4',  style: '시간 압박', line: '이번 주 수확분까지만 이 가격입니다' },
    { id: 'h5',  style: '권위', line: '산지에서 15년, 직접 먹고 파는 것만 올립니다' },
    { id: 'h6',  style: '숫자', line: '당도 11브릭스, 흠집 5% 이내 — 이 두 숫자만 보세요' },
    { id: 'h7',  style: '반전', line: '비싼 게 좋은 게 아닙니다. 이건 싸서 좋은 겁니다' },
    { id: 'h8',  style: '질문', line: '냉장고에 이거 그냥 두셨죠?' },
    { id: 'h9',  style: '고백', line: '처음엔 저도 반신반의했습니다' },
    { id: 'h10', style: '금지', line: '예민한 분께는 이 상품을 권하지 않습니다' },
    { id: 'h11', style: '체크리스트', line: '주문 전 10초만, 이 3개 확인하세요' },
    { id: 'h12', style: '공감', line: '아이 간식 챙기다 보면 결국 이걸로 돌아옵니다' },
    { id: 'h13', style: '계절', line: '11월에만 이 맛이 나옵니다' },
    { id: 'h14', style: '실패담', line: '작년에 이 상품으로 300만원 날렸습니다' },
    { id: 'h15', style: '비밀', line: '셀러들이 잘 안 알려주는 상세페이지 순서' },
    { id: 'h16', style: '전후', line: '설거지 30분이 3분이 됐습니다' },
    { id: 'h17', style: '대상 지정', line: '30대 주부라면 이건 그냥 지나치지 마세요' },
    { id: 'h18', style: '개수', line: '이 3가지만 바꿔도 반품이 줄어듭니다' },
    { id: 'h19', style: '도전', line: '이 문장 그대로 써보세요. 안 팔리면 제 잘못입니다' },
    { id: 'h20', style: '정체 공개', line: '이거 사실 감귤이 아니라 선물 세트입니다' },
    { id: 'h21', style: '고객 반응', line: '두 번째 주문하신 분들이 꼭 하는 말이 있습니다' },
    { id: 'h22', style: '조건', line: '단, 냉동실 자리 있으신 분만 보세요' },
    { id: 'h23', style: '손익 계산', line: '택배비 3천원 아끼려다 3만원 버리는 경우' },
    { id: 'h24', style: '자기 디스', line: '포장은 예쁘지 않습니다. 대신 속이 꽉 찼습니다' },
    { id: 'h25', style: '시험 제안', line: '일주일 써보고 안 맞으면 반품하세요' },
    { id: 'h26', style: '단가 대결', line: '1kg 9,900원 vs 3kg 24,900원, 뭐가 이득일까요' },
    { id: 'h27', style: '관찰', line: '매출 오르는 셀러 상세페이지엔 이게 있습니다' },
    { id: 'h28', style: '솔직', line: '이 상품 단점부터 말씀드립니다' },
    { id: 'h29', style: '시나리오', line: '금요일 밤 9시, 이게 있으면 달라집니다' },
    { id: 'h30', style: '마감', line: '이번 달 마지막 발송일은 28일입니다' }
  ];

  /* ================= 첫 30일 실행 미션 ================= */
  const MISSION_PHASES = [
    { id: 1, label: '1주차 · 기반 만들기', from: 1, to: 7 },
    { id: 2, label: '2주차 · 첫 판매 사이클', from: 8, to: 14 },
    { id: 3, label: '3주차 · 채널 확장', from: 15, to: 21 },
    { id: 4, label: '4주차 · 자동화 정착', from: 22, to: 30 }
  ];

  const MISSIONS = [
    { day: 1,  key: true, title: 'Gemini API 키 발급·등록', desc: 'aistudio.google.com/apikey 에서 키를 만들고 상단 [API 키]에 붙여넣은 뒤 [연결 테스트]까지.' },
    { day: 2,  title: '내 상품 3개 정리', desc: '상품명·판매가·핵심 소구점(수치·배송·구성)을 메모장에 3줄씩 적기.' },
    { day: 3,  key: true, title: '첫 쇼츠 1편 만들기', desc: '사진 3장 + 소구점 → [AI 대본 생성] → [영상 렌더링] → .webm 저장.' },
    { day: 4,  title: '첫 쇼츠 업로드', desc: '유튜브 쇼츠나 인스타 릴스에 올리고 인기 음악을 얹은 뒤, 상품 링크를 고정 댓글에.' },
    { day: 5,  title: '상세페이지 1개 완성', desc: '대표 상품으로 상세페이지 생성 → 860px PNG 저장 → 스마트스토어 상세 설명에 업로드.' },
    { day: 6,  title: 'SEO 상품명·태그 반영', desc: '상품명 5안 중 1안으로 교체하고 추천 태그 10개를 실제 상품에 입력.' },
    { day: 7,  key: true, title: '1주차 회고', desc: '조회수·클릭수·문의를 표로 기록하고, 반응 좋은 훅 1개를 메모.' },

    { day: 8,  title: '프롬프트북 3개 사용', desc: '내 업종 프롬프트 3개를 복사해 상품명·수치만 바꿔 실행.' },
    { day: 9,  title: '같은 상품 다른 훅 2편', desc: '한 상품으로 훅만 바꿔 쇼츠 2편 제작 (후킹 특가 / 정보성 리뷰).' },
    { day: 10, title: '훅 30선 A/B 테스트', desc: '훅 3개를 골라 첫 문장만 바꿔 업로드하고 3일 뒤 조회수 비교.' },
    { day: 11, title: '경쟁 상품 3개 분석', desc: '같은 카테고리 상위 상품의 가격·구성·배송·리뷰 수를 표로 정리.' },
    { day: 12, title: '실제 후기 1줄 반영', desc: '고객 후기에서 나온 표현 1개를 상세페이지 상단에 인용 (과장 없이).' },
    { day: 13, title: '쇼츠 + 상세 동시 게시', desc: '같은 상품으로 쇼츠 1편과 상세페이지 1편을 같은 날 올리기.' },
    { day: 14, title: '2주차 데이터 정리', desc: '상품별 조회·저장·클릭·문의를 한 표로. 가장 반응 좋은 상품 1개 표시.' },

    { day: 15, title: '두 번째 상품 쇼츠', desc: '다른 카테고리 프롬프트를 써서 상품 1개 더 쇼츠로.' },
    { day: 16, title: '채널별 상세페이지 버전', desc: '판매 채널을 쿠팡·토스쇼핑으로 바꿔 카피와 팁을 다시 생성.' },
    { day: 17, title: '플랫폼별 해시태그 조정', desc: '같은 영상을 릴스·쇼츠·틱톡에 맞게 태그만 바꿔 재업로드.' },
    { day: 18, title: '반응 좋은 훅 3개 표시', desc: '훅 30선 중 내 상품에 먹힌 3개에 표시하고 다음 영상에 재사용.' },
    { day: 19, title: '주말 예약 발행', desc: '쇼츠 3편을 미리 만들어 토·일·월로 예약 발행.' },
    { day: 20, title: '세 번째 상품 상세 완성', desc: '새 상품 상세페이지를 만들어 PNG로 저장하고 업로드.' },
    { day: 21, title: '3주차 전환 점검', desc: '조회 대비 클릭이 가장 좋은 상품과 채널을 확인.' },

    { day: 22, title: '주 3회 루틴 시간 정하기', desc: '예: 월·수·금 오전 10시. 캘린더에 30분 블록으로 반복 등록.' },
    { day: 23, title: '상품 사진 촬영 리스트', desc: '대표컷·디테일컷·사용컷 3종을 상품별로 5장씩 확보.' },
    { day: 24, title: '쇼츠 2편 배치 제작', desc: '한 번 앉아서 2편 만들고 이틀에 나눠 발행.' },
    { day: 25, title: '상세 템플릿화', desc: '잘 된 카피 문장 10개를 저장해 다음 상품에 재사용.' },
    { day: 26, title: '키·이용권 백업 확인', desc: '브라우저 데이터를 지워도 다시 등록할 수 있게 API 키·이용권 코드를 따로 보관.' },
    { day: 27, title: '신상품 런칭 준비', desc: '신상품 1개로 쇼츠 + 상세페이지를 동시에 준비.' },
    { day: 28, title: '30일 성과표 만들기', desc: '상품·발행 편수·조회·클릭·판매를 한 장 표로 정리.' },
    { day: 29, title: '다음 달 목표 3가지', desc: '발행 편수·신상품 수·매출 목표를 숫자로 적기.' },
    { day: 30, key: true, title: '주 3회 자동화 루틴 확정', desc: '이번 주 3편 발행을 완료하고, 다음 달 같은 요일 루틴을 확정.' }
  ];

  /* ================= 저장소 ================= */
  const K_DONE = 'sb.missions';
  const K_PROMPT = 'sb.prompt.';

  function doneList() {
    const v = SB.store.json(K_DONE, []);
    return Array.isArray(v) ? v.filter(n => typeof n === 'number') : [];
  }
  function saveDone(arr) { SB.store.setJson(K_DONE, arr); }

  const active = {}; // target -> {title, body}

  function loadActive() {
    ['shorts', 'detail'].forEach(t => {
      const v = SB.store.json(K_PROMPT + t, null);
      if (v && v.body) active[t] = v;
    });
  }

  function getPrompt(target) { return (active[target] && active[target].body) || ''; }
  function getTitle(target) { return (active[target] && active[target].title) || ''; }

  /* ================= 프롬프트북 렌더 ================= */
  let filter = 'all';
  let query = '';

  function catOf(id) {
    for (let i = 0; i < CATS.length; i++) if (CATS[i].id === id) return CATS[i];
    return { id: id, label: id, icon: '' };
  }

  function totalCount() { return PROMPTS.length + HOOKS.length; }

  function renderFilters() {
    const box = document.getElementById('pb-filters');
    if (!box) return;
    box.innerHTML = CATS.map(c => {
      const n = c.id === 'all' ? totalCount() : (c.id === 'hooks' ? HOOKS.length : PROMPTS.filter(p => p.cat === c.id).length);
      return '<button type="button" class="fchip' + (c.id === filter ? ' on' : '') + '" data-cat="' + c.id + '">' +
        '<span>' + c.icon + '</span>' + U.esc(c.label) + '<i>' + n + '</i></button>';
    }).join('');
    U.$$('#pb-filters .fchip').forEach(b => b.addEventListener('click', () => {
      filter = b.dataset.cat;
      renderFilters();
      renderList();
    }));
  }

  function promptCard(p) {
    const c = catOf(p.cat);
    const lines = p.body.split('\n').length;
    return '<article class="pb-card" data-cat="' + p.cat + '" data-text="' + U.esc(p.title + ' ' + p.body) + '">' +
      '<div class="pb-top"><span class="pb-cat">' + c.icon + ' ' + U.esc(c.label) + '</span>' +
      '<span class="pb-tag">' + U.esc(p.tag) + '</span></div>' +
      '<h4>' + U.esc(p.title) + '</h4>' +
      '<div class="pb-body' + (lines > 6 ? ' clamp' : '') + '"><div class="pb-pre">' + U.esc(p.body) + '</div></div>' +
      (lines > 6 ? '<button type="button" class="pb-more" data-more="' + p.id + '">전체 보기 ▾</button>' : '') +
      '<div class="pb-actions">' +
        '<button type="button" class="btn btn-soft btn-sm" data-copy="' + p.id + '">📋 복사</button>' +
        '<button type="button" class="btn btn-ghost btn-sm" data-apply="' + p.id + '" data-target="shorts">🎬 쇼츠에 적용</button>' +
        '<button type="button" class="btn btn-ghost btn-sm" data-apply="' + p.id + '" data-target="detail">🛒 상세에 적용</button>' +
      '</div></article>';
  }

  function hookCard(h) {
    return '<article class="pb-card hook" data-cat="hooks" data-text="' + U.esc(h.style + ' ' + h.line) + '">' +
      '<div class="pb-top"><span class="pb-cat">🎬 ' + U.esc(h.style) + '</span></div>' +
      '<p class="hook-line">“' + U.esc(h.line) + '”</p>' +
      '<div class="pb-actions">' +
        '<button type="button" class="btn btn-soft btn-sm" data-copy="' + h.id + '">📋 복사</button>' +
        '<button type="button" class="btn btn-ghost btn-sm" data-apply="' + h.id + '" data-target="shorts">🎬 쇼츠에 적용</button>' +
      '</div></article>';
  }

  function allItems() {
    return PROMPTS.map(p => ({ kind: 'prompt', item: p })).concat(HOOKS.map(h => ({ kind: 'hook', item: h })));
  }

  function findItem(id) {
    for (let i = 0; i < PROMPTS.length; i++) if (PROMPTS[i].id === id) return { kind: 'prompt', item: PROMPTS[i] };
    for (let i = 0; i < HOOKS.length; i++) if (HOOKS[i].id === id) return { kind: 'hook', item: HOOKS[i] };
    return null;
  }

  function renderList() {
    const box = document.getElementById('pb-list');
    const cnt = document.getElementById('pb-count');
    if (!box) return;
    const q = query.trim().toLowerCase();
    let html = '';
    let shown = 0;

    const match = (cat, text) => (filter === 'all' || filter === cat) && (!q || text.toLowerCase().indexOf(q) >= 0);

    if (filter !== 'hooks') {
      PROMPTS.forEach(p => {
        if (!match(p.cat, p.title + ' ' + p.body)) return;
        html += promptCard(p); shown++;
      });
    }
    if (filter === 'all' || filter === 'hooks') {
      html += '<div class="pb-divide" data-cat="hooks"><b>🎬 유튜브 쇼츠 훅 30선</b><span>그대로 첫 3초에 쓰고, 상품명만 바꿔 보세요</span></div>';
      HOOKS.forEach(h => {
        if (!match('hooks', h.style + ' ' + h.line)) return;
        html += hookCard(h); shown++;
      });
    }

    if (!shown) html = '<div class="pb-empty">검색 결과가 없습니다. 다른 업종이나 키워드로 찾아보세요.</div>';
    box.innerHTML = html;
    if (cnt) cnt.textContent = shown + '개 표시 · 전체 ' + totalCount() + '개';

    U.$$('#pb-list [data-copy]').forEach(b => b.addEventListener('click', () => {
      const f = findItem(b.dataset.copy);
      if (!f) return;
      U.copy(f.kind === 'hook' ? f.item.line : f.item.body, '프롬프트를 복사했습니다. ChatGPT·Gemini에 붙여넣으세요.');
    }));
    U.$$('#pb-list [data-apply]').forEach(b => b.addEventListener('click', () => {
      const f = findItem(b.dataset.apply);
      if (!f) return;
      applyTo(b.dataset.target, f);
    }));
    U.$$('#pb-list [data-more]').forEach(b => b.addEventListener('click', () => {
      const card = b.closest('.pb-card');
      const body = card && card.querySelector('.pb-body');
      if (!body) return;
      const open = body.classList.toggle('clamp');
      b.textContent = open ? '전체 보기 ▾' : '접기 ▴';
      body.classList.toggle('open', !open);
    }));
  }

  /* ================= 쇼츠·상세 연동 ================= */
  function applyTo(target, found) {
    if (target !== 'shorts' && target !== 'detail') return;
    const title = found.kind === 'hook' ? ('훅 30선 #' + found.item.id.replace('h', '') + ' · ' + found.item.style) : found.item.title;
    const body = found.kind === 'hook'
      ? '첫 3초 훅으로 다음 문장을 그대로 사용해 15초 쇼츠 대본을 만들어라: "' + found.item.line + '"\n' +
        '이 훅의 말투를 유지하고, 컷 자막은 상품 소구점의 실제 사실만으로 쓴다. 마지막 컷은 가격과 주문 문구.'
      : found.item.body;

    active[target] = { title: title, body: body };
    SB.store.setJson(K_PROMPT + target, active[target]);
    renderApplied(target);

    SB.showTab(target);
    const where = target === 'shorts' ? '쇼츠 제작기' : '상세페이지';
    SB.toast('프롬프트를 ' + where + '에 적용했습니다. 상품 정보를 넣고 생성을 누르세요.', 'ok', 4200);
    if (!SB.api.getKey()) {
      setTimeout(() => SB.toast('참고: API 키가 없으면 샘플 생성기는 프롬프트를 반영하지 않습니다.', 'err', 5200), 900);
    }
  }

  function renderApplied(target) {
    const el = document.getElementById(target === 'shorts' ? 's-prompt-note' : 'd-prompt-note');
    if (!el) return;
    const a = active[target];
    if (!a) { el.hidden = true; el.innerHTML = ''; return; }
    el.hidden = false;
    el.innerHTML = '<span class="pn-ico">📘</span><span class="pn-txt"><b>프롬프트 적용됨</b> · ' + U.esc(a.title) + '</span>' +
      '<button type="button" class="btn btn-ghost btn-sm" data-prompt-clear="' + target + '">해제</button>';
    const btn = el.querySelector('[data-prompt-clear]');
    if (btn) btn.addEventListener('click', () => {
      delete active[target];
      SB.store.del(K_PROMPT + target);
      renderApplied(target);
      SB.toast('적용한 프롬프트를 해제했습니다.', 'ok');
    });
  }

  /* ================= 30일 미션 ================= */
  function renderMissions() {
    const box = document.getElementById('pb-missions');
    if (!box) return;
    const done = doneList();

    box.innerHTML = MISSION_PHASES.map(ph => {
      const rows = MISSIONS.filter(m => m.day >= ph.from && m.day <= ph.to).map(m => {
        const isDone = done.indexOf(m.day) >= 0;
        return '<label class="mission' + (isDone ? ' done' : '') + (m.key ? ' milestone' : '') + '" data-day="' + m.day + '">' +
          '<input type="checkbox" data-day="' + m.day + '"' + (isDone ? ' checked' : '') + '>' +
          '<span class="m-day">D' + m.day + '</span>' +
          '<span class="m-txt"><b>' + U.esc(m.title) + (m.key ? ' <i>핵심</i>' : '') + '</b><small>' + U.esc(m.desc) + '</small></span>' +
          '<span class="m-check" aria-hidden="true"></span>' +
          '</label>';
      }).join('');
      const phDone = MISSIONS.filter(m => m.day >= ph.from && m.day <= ph.to && done.indexOf(m.day) >= 0).length;
      const phTotal = ph.to - ph.from + 1;
      return '<div class="phase"><div class="phase-head"><b>' + ph.label + '</b><span>' + phDone + '/' + phTotal + '</span></div>' + rows + '</div>';
    }).join('');

    U.$$('#pb-missions input[type=checkbox]').forEach(cb => {
      cb.addEventListener('change', () => {
        const day = Number(cb.dataset.day);
        const cur = doneList();
        const i = cur.indexOf(day);
        if (cb.checked && i < 0) cur.push(day);
        if (!cb.checked && i >= 0) cur.splice(i, 1);
        saveDone(cur);
        const row = cb.closest('.mission');
        if (row) row.classList.toggle('done', cb.checked);
        updateProgress();
        if (cb.checked) SB.toast('D' + day + ' 완료! 진행률이 올라갔습니다.', 'ok', 2200);
      });
    });

    updateProgress();
  }

  function updateProgress() {
    const done = doneList().filter(d => d >= 1 && d <= 30);
    const n = done.length;
    const pct = Math.round((n / 30) * 100);
    const bar = document.getElementById('pb-prog');
    const pctEl = document.getElementById('pb-prog-pct');
    const txt = document.getElementById('pb-prog-text');
    const tileN = document.getElementById('pb-tile-done');
    const tilePct = document.getElementById('pb-tile-pct');
    if (bar) bar.style.width = pct + '%';
    if (pctEl) pctEl.textContent = pct + '%';
    if (txt) txt.textContent = n + ' / 30 완료';
    if (tileN) tileN.textContent = n + '/30';
    if (tilePct) tilePct.textContent = pct + '%';

    // 다음 할 일
    const next = MISSIONS.filter(m => done.indexOf(m.day) < 0)[0];
    const nextEl = document.getElementById('pb-next');
    if (nextEl) {
      if (next) {
        nextEl.innerHTML = '<span class="nn-ico">👉</span><span class="nn-txt"><small>다음 할 일 · D' + next.day + '</small><b>' + U.esc(next.title) + '</b></span>' +
          '<button type="button" class="btn btn-ghost btn-sm" id="pb-next-go">바로 하기</button>';
        const go = document.getElementById('pb-next-go');
        if (go) go.addEventListener('click', () => {
          const row = document.querySelector('.mission[data-day="' + next.day + '"]');
          if (row) {
            row.scrollIntoView({ behavior: 'smooth', block: 'center' });
            row.classList.add('flash');
            setTimeout(() => row.classList.remove('flash'), 1400);
          }
        });
      } else {
        nextEl.innerHTML = '<span class="nn-ico">🎉</span><span class="nn-txt"><small>30일 완주</small><b>모든 미션을 완료했습니다. 다음 달 주 3회 루틴으로 이어가세요.</b></span>';
      }
    }
  }

  function bindMissions() {
    const reset = document.getElementById('pb-reset');
    if (!reset) return;
    let armed = false;
    let t = null;
    reset.addEventListener('click', () => {
      if (!armed) {
        armed = true;
        reset.textContent = '정말 초기화할까요? (한 번 더)';
        clearTimeout(t);
        t = setTimeout(() => { armed = false; reset.textContent = '진행률 초기화'; }, 4000);
        return;
      }
      armed = false;
      clearTimeout(t);
      saveDone([]);
      reset.textContent = '진행률 초기화';
      renderMissions();
      SB.toast('30일 미션 진행률을 초기화했습니다.', 'ok');
    });
  }

  function bindSearch() {
    const inp = document.getElementById('pb-search');
    if (!inp) return;
    let timer = null;
    inp.addEventListener('input', () => {
      clearTimeout(timer);
      timer = setTimeout(() => { query = inp.value || ''; renderList(); }, 120);
    });
  }

  function init() {
    if (!document.getElementById('panel-prompt')) return;
    loadActive();
    renderFilters();
    renderList();
    renderMissions();
    bindMissions();
    bindSearch();
    renderApplied('shorts');
    renderApplied('detail');
  }

  SB.promptbook = {
    getPrompt: getPrompt,
    getTitle: getTitle,
    apply: function (target, id) {
      const f = findItem(id);
      if (f) applyTo(target, f);
    },
    renderMissions: renderMissions,
    count: totalCount
  };

  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', init);
  else init();
})();
