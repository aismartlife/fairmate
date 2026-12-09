# FairMate — 박람회 · 전시 · 학술 · 축제 일정을 한곳에서

박람회, 전시회, 학술대회, 컨퍼런스, 축제, 마켓까지 흩어진 행사 일정을 모아 **형식 · 분야 · 지역 · 대상**으로 나누고, 달력으로 보고, 나에게 맞는 행사를 추천하고, 관람 · 부스 참가 · 학술 발표 준비를 돕는 정적 사이트.

- 주소: https://fair.pages.kr (기본 주소 fairmate.pages.dev · Cloudflare Pages · Smart Life AI 계정)
- 저장소: `aismartlife/fairmate` · 정적 사이트 + 로그인용 Pages Functions(`functions/api/*`, DB 없음) · 이용자 기록은 브라우저(`localStorage fairmate.v1`)와, 구글로 로그인했을 때 본인 구글 캘린더에만.

## 화면

디자인: 왼쪽 메뉴(1024px~) · 위 검색 줄 · 라벤더/바이올렛/코발트 · 포스터 카드. 모바일은 아래 탭 + 더보기. 색 · 간격은 `public/css/app.css` 변수 한 곳.

| 경로 | 내용 |
|---|---|
| `#/home` | 환영 배너(슬라이드) · 내 숫자 4 · 지금 진행 중 · 곧 시작 · 맞춤 추천(이유) · 한눈에 · 미니 달력 · 오늘의 일정 |
| `#/calendar` | 월 · 주 · 일 · 타임라인 · 목록, 내 일정만 보기, 일정 추가 · 수정 · 삭제, 형식 색 구분, 구글 일정 함께 표시 |
| `#/explore` | 검색(자동완성 · 최근 · 인기 · 문장 조건 이해) · 거르기 · 정렬 · 카드/목록 · 쪽 나누기 · 결과 없음 추천 |
| `#/mine` | 내 캘린더(담은 행사 + 내 일정 + 구글) · 관심 · 참여 예정 · 참여 완료 · 참여 취소 · 겹침 · ICS |
| `#/guide` | 읽을거리 · 유형 가이드 · 준비 체크리스트(관람 · 부스 · 발표) · 용어 사전 |
| `#/plan` | 전체 계획 — 목표 · 월별 계획 · 타임라인 · 겹침 점검 · 메모 |
| `#/stats` | 전체 행사 통계(분포 · 월별 시계열 · 원천) · 내 활동 통계 |
| `#/about` | 소개 · 이용 방법 · FAQ · 운영 정책 · 개인정보 처리 · 이용 약관 |
| `#/settings` | 구글 로그인 · 구글 캘린더 연동(켜기 · 알림 · 볼 캘린더 · 보내기 · 가져오기) · 관심 분야 · 알림 · 앱 설치 · 기록 지우기 |
| `#/e/<id>` | 행사 상세 — 내 캘린더에 담기 · 참여 상태 · 알림 · 메모 · 비슷한 행사 · 같은 지역 · 지도 · 공유 |

## 로그인 · 구글 캘린더

photo(`workers/cdn-photo`)와 같은 구조 · 같은 구글 OAuth 클라이언트. 서버는 DB 없이 쿠키만 쓴다.

- `functions/api/auth/[[path]].js` — `/api/auth/me · google/begin · google/callback · logout`, `functions/api/token.js` — `POST /api/token`(한 시간짜리 접근 토큰), `functions/api/mock/[[path]].js` — 로컬 확인 전용(`GOOGLE_MOCK` 이 있을 때만).
- 쿠키: `fm_s`(서명 세션) · `fm_r`(AES-GCM 으로 봉한 새로 고침 토큰, `/api` 에만) · `fm_u`(표시용).
- 로그인 한 번에 받는 권한: `openid email profile` + `calendar.events`(일정 읽기 · 쓰기) + `calendar.calendarlist.readonly`(캘린더 목록). 목록 권한이 빠져도 기본 캘린더로 동작한다.
- 캘린더 API 는 브라우저가 접근 토큰으로 직접 부른다(`public/js/gcal.js`). 담은 행사는 `extendedProperties.private.fairmateId`, 내가 만든 일정은 `fairmatePersonal` 로 표시해 중복 · '담김'을 가린다.
- 비밀 변수(Pages): `AUTH_SECRET`(사이트 전용) · `GOOGLE_CLIENT_ID` · `GOOGLE_CLIENT_SECRET`(공용) — `python3 ../scripts/cf-project.py fairmate secrets --new`.
- 구글 콘솔: 승인된 리디렉션 URI 는 `https://fair.pages.kr/api/auth/google/callback` 하나(공식 주소 — 기본 주소 fairmate.pages.dev 로 오면 화면이 fair.pages.kr 로 보낸다), Calendar API 사용, 동의 화면에 위 두 캘린더 범위.
- 로컬 확인: `node scripts/mock-google.mjs`(흉내 구글) + `npx wrangler pages dev --port 8792`(`.dev.vars` 에 `GOOGLE_MOCK=http://127.0.0.1:8799`, `AUTH_SECRET`, `GOOGLE_CLIENT_ID=mock`, `GOOGLE_CLIENT_SECRET=mock`).

## 자료 흐름

```
scripts/sources/*.mjs  →  collect.mjs  →  public/data/src/<id>.json
                                      →  build-content.mjs  →  events.json · stats.json · sources.json · history.json
                                                              events.ics · feed.xml · sitemap.xml
```

- 원천: 전시장 일정(코엑스 · 킨텍스 · 세텍 · 송도컨벤시아 · 대전컨벤션센터 · 경주화백 · 제주 ICC · 벡스코 · 엑스코 등) + 해외 주요 전시 + 서울문화포털(전시·축제) + 공모전 포털(위비티 · 링커리어) + 한국관광공사 TourAPI(축제, `DATA_SERVICE_KEY` 필요).
- 원천 하나가 실패하거나 비면 이전 파일을 두고 `stale` 로 표시한다. 사실을 지어내지 않는다(날짜 · 주소 · 이름은 원천 값 그대로).
- 분류의 정본은 `public/data/taxonomy.json` 하나(수집기와 화면이 함께 읽는다).
- 같은 제목 + 시작일은 하나로 합치고(원천 목록은 `srcs`), 끝난 지 60일이 넘은 행사는 뺀다. 180일 넘게 이어지는 상시 · 장기 행사는 달력 칸 대신 목록에서만 보인다.
- 요청: 호스트별 0.9초 간격 · 일반 크롬 브라우저 UA(`scripts/lib/http.mjs` `UA`) · robots.txt 로 거르지 않는다. 원천 추가 방법은 `scripts/sources/README.md`.

## 명령

```bash
npm run collect     # 원천 수집 (공개 묶음 PUBLICDATA_DIR → public.pages.kr → DATA_SERVICE_KEY 순으로 TourAPI 를 읽음)
npm run build       # events.json 등 만들기
npm run validate    # 자료 · 문구 · 설치 키트 · web-log 검사
npm test            # 단위 시험
npm run mock && npm run dev   # 로컬 확인(흉내 구글 + Pages 개발 서버, 각각 다른 터미널)
```

## 자동화

- **평소 수집은 로컬**: 본 프로젝트의 beat · worker(`satellite.collect fairmate`, 6시간마다 5분)가 `collect → build-content → validate` 를 `FAIRMATE_OUT=data/fairmate` 로 돌려 data.pages.kr/data/fairmate/ 로 올린다(커밋 · 빌드 없음). 화면은 저장소 자료와 그것 가운데 새것을 읽는다.
- data.go.kr 축제(TourAPI · 전국문화축제표준데이터)는 스마트라이프 공공데이터 수집기가 모아 공개 데이터 묶음(public.pages.kr)으로 내보낸 것을 읽는다(`scripts/lib/publicdata.mjs`).
- `.github/workflows/collect.yml` — 손으로만 돌리는 예비(workflow_dispatch). 스케줄 없음.
- `.github/workflows/ci.yml` — push · PR 마다 문법 · 시험 · 검사.
- 저장소 비밀값: `DATA_SERVICE_KEY`(공공데이터포털 인증키) — `gh secret set DATA_SERVICE_KEY -R aismartlife/fairmate`.

## 배포

Cloudflare Pages Git 연결(`main` push → 빌드 없이 `public/` 게시). 푸시마다 빌드 한 번이 들어가므로 묶어서 올린다.
