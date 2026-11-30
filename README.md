# 셀러부스트 AI — 쇼츠·상세페이지 올인원 스튜디오

상품 사진과 소구점만 넣으면 **9:16 쇼츠 영상(.webm)** 과 **860px 상세페이지(PNG·HTML)**,
그리고 **SEO 상품명 5안·태그 10개**를 만들어 주는 셀러용 웹 스튜디오입니다.

- 제작: **원철프로그램연구소**
- 라이브: <https://uuyt556-ux.github.io/seller-studio/>
- 데모 모드: `https://uuyt556-ux.github.io/seller-studio/?demo=1`

## 핵심 구조

| 구분 | 내용 |
| --- | --- |
| AI | 사용자가 자기 **Gemini API 키**를 넣어 사용 (BYO key). 키가 없으면 내장 샘플 생성기로 동작 |
| 서버 | 없음. 정적 파일만 GitHub Pages에서 서빙 (서버비 0원) |
| 사진 처리 | 브라우저 안에서만 (Canvas). 외부 업로드 없음 |
| 영상 | HTML5 Canvas + `MediaRecorder`로 실제 `.webm` 녹화 |
| 상세페이지 | DOM 미리보기 + Canvas 2x 합성 PNG + 자체 포함 HTML 내보내기 |
| 이용권 | 와디즈 서포터 시리얼 코드 / 무료 체험 1회 / 데모 모드 |

## 파일 구성

```
index.html                 메인 (쇼츠 · 상세페이지 · 가이드)
style.css                  라이트 전용 SaaS 테마
core.js                    상태·저장소·이용권 검증·모달·토스트
sample.js                  API 키 없을 때 쓰는 한국어 샘플 생성기
gemini.js                  Gemini API 호출 (모델 자동 폴백)
shorts.js                  모듈 A — 대본 UI + 캔버스 영상 렌더러
detail.js                  모듈 B — 상세페이지 빌더 + PNG/HTML 내보내기
photo1~3.jpg               데모용 샘플 상품 사진
favicon.svg                파비콘
```

## 이용권 코드

| 코드 | 등급 | 기간 |
| --- | --- | --- |
| `WADIZ-2027-VIP` | VIP | 평생 |
| `WADIZ-2027-EARLY` | 얼리버드 | 1년 |
| `WADIZ-2027-STD` | 스탠다드 | 1년 |
| `WADIZ-2027-FAMILY` | 패밀리 | 1년 |
| `WADIZ-2027-BETA` | 베타 | 90일 |
| `WADIZ-2027-REVIEW` | 리뷰단 | 90일 |

추가 코드는 `SB-XXXXXXXX-X` 형식으로 발급합니다(체크 문자 포함).
발급 도구: `tools/issue-codes.py` (운영자 보관용, 저장소에 포함하지 않음).

## API 키

1. <https://aistudio.google.com/apikey> 접속 → **Create API key**
2. `AIza…` 키 복사
3. 스튜디오 우측 상단 **API 키 미등록** → 붙여넣고 **연결 테스트**

키는 `localStorage` 에만 저장됩니다. 모델은 기본 `gemini-3.5-flash-lite`
(2.5-flash는 2026-12-01부터 3.5-flash-lite로 자동 라우팅되므로 기본값에서 제외).

## 로컬 실행

```bash
python3 -m http.server 8080 --directory seller-studio
# http://localhost:8080
```

## 배포

`main` 브랜치 루트가 GitHub Pages 소스입니다. 파일을 교체한 뒤 커밋·푸시하면 1~2분 내 반영됩니다.

## 개인정보

- 사진·영상·PNG는 브라우저에서 생성되며 서버로 전송되지 않습니다.
- AI 호출 시 상품명·소구점·스펙 텍스트만 Google Gemini API로 전송됩니다.
