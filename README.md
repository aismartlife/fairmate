# FairMate — 박람회 · 전시 · 학술 · 축제 일정을 한곳에서

박람회, 전시회, 학술대회, 컨퍼런스, 축제, 마켓까지 흩어진 행사 일정을 모아 **형식 · 분야 · 지역 · 대상**으로 나누고, 달력으로 보고, 나에게 맞는 행사를 추천하고, 관람 · 부스 참가 · 학술 발표 준비를 돕는 정적 사이트.

- 주소: https://fair.pages.kr (기본 주소 fairmate.pages.dev · Cloudflare Pages · Smart Life AI 계정)
- 저장소: `aismartlife/fairmate` · 정적 사이트 + 로그인용 Pages Functions(`functions/api/*` — 공통 로그인, 사이트 전용 표 없음) · 이용자 기록은 브라우저(`localStorage fairmate.v1`)와, 구글로 로그인했을 때 본인 구글 캘린더에만.

## 화면

디자인: 왼쪽 메뉴(1024px~) · 위 검색 줄 · 라벤더/바이올렛/코발트 · 포스터 카드. 모바일은 아래 탭 + 더보기. 색 · 간격은 `public/css/app.css` 변수 한 곳.

| 경로 | 내용 |
|---|---|
| `#/home` | 환영 배너(슬라이드) · 내 숫자 4 · 지금 진행 중 · 눈여겨볼 행사(AI 가 고른 차례와 까닭) · 곧 시작 · 맞춤 추천(이유) · 새 읽을거리(AI 글 한 편) · 한눈에 · 미니 달력 · 오늘의 일정 |
| `#/calendar` | 월 · 주 · 일 · 타임라인 · 목록, 내 일정만 보기, 일정 추가 · 수정 · 삭제, 형식 색 구분, 구글 일정 함께 표시 |
| `#/explore` | 검색(자동완성 · 최근 · 인기 · 문장 조건 이해) · 거르기 · 정렬 · 카드/목록 · 쪽 나누기 · 결과 없음 추천 |
| `#/mine` | 내 캘린더(담은 행사 + 내 일정 + 구글) · 관심 · 참여 예정 · 참여 완료 · 참여 취소 · 겹침 · ICS |
| `#/guide` | 읽을거리(손으로 쓴 글, 그 아래 AI 가 날마다 쓰는 '날마다 한 편') · 유형 가이드 · 준비 체크리스트(관람 · 부스 · 발표) · 용어 사전 |
| `#/plan` | 전체 계획 — 목표 · 월별 계획 · 타임라인 · 겹침 점검 · 메모 |
| `#/stats` | 전체 행사 통계(분포 · 월별 시계열 · 원천) · 내 활동 통계 |
| `#/about` | 소개 · 이용 방법 · FAQ · 운영 정책 · 개인정보 처리 · 이용 약관 |
| `#/settings` | 구글 로그인 · 구글 캘린더 연동(켜기 · 알림 · 볼 캘린더 · 보내기 · 가져오기) · 관심 분야 · 알림 · 앱 설치 · 기록 지우기 |
| `/e/<id>` · `#/e/<id>` | 행사 상세(첫 화면 위의 창 — `/e/<id>` 는 `_redirects` 가 첫 화면으로 답하고, 창이 떠 있는 동안 주소 · 제목 · canonical 이 그 행사를 가리킨다. 피드와 공유 주소가 이 주소를 쓴다) — 내 캘린더에 담기 · 참여 상태 · 알림 · 메모 · 비슷한 행사 · 같은 지역 · 지도 · 공유 |
| `/?d=<id>` | AI 글 한 편(지금 화면 위의 창 — 창이 떠 있는 동안 주소 · 제목 · canonical 이 그 글을 가리키고, 닫으면 돌아온다). 없는 글이면 첫 화면만 |

## 로그인 · 구글 캘린더

Cloudflare 계정 Smart Life AI 의 공통 로그인을 쓴다 — 이 사이트는 구글로 직접 가지 않는다. 로그인과 구글 권한 동의는 sla.pages.kr 이 맡고, 계정은 함께 쓰는 D1 `smartlifeai_db` 의 공통 표에 있다(pages.kr 저장소 `workers/STRUCTURE.md`). 공통 연결 파일 `src/services/sla.js` 는 `workers/scripts/sla-kit.py` 가 넣는 사본이라 여기서 고치지 않는다.

- 흐름: `GET /api/auth/google/begin` → sla.pages.kr(`site=fair` · `scope=calendar`) → `GET /api/auth/sso?ticket=&state=[&granted=][&error=]` 에서 한 번 쓰는 표(ticket)를 지우며 계정을 받아 세션 쿠키를 굽는다. sla.pages.kr 에 로그인돼 있고 캘린더 권한도 받아 두었으면 구글 화면 없이 바로 돌아온다. 로그아웃한 브라우저는 다음 로그인에서 계정을 다시 고른다(`fm_o`).
- `functions/api/auth/[[path]].js` — `/api/auth/me · google/begin · sso · logout`, `functions/api/token.js` — `POST /api/token`(한 시간짜리 접근 토큰), `functions/api/mock/[[path]].js` — 로컬 확인 전용(`SLA_MOCK=1` 과 `CALENDAR_MOCK` 이 있을 때만).
- 쿠키: `fm_s`(서명 세션 — 공통 계정 id · 메일 · 이름 · 사진 · 캘린더 권한 여부) · `fm_u`(표시용) · `fm_o`(로그아웃 표시, `/api/auth` 에만). 요청마다 DB 를 읽지 않는다.
- 청하는 권한: 서비스 이름 `calendar` = `calendar.events`(일정 읽기 · 쓰기) + `calendar.calendarlist.readonly`(캘린더 목록). 둘 가운데 하나라도 빼고 동의하면 로그인만 되고(`?login=nocal`) 설정의 '권한 다시 받기'로 다시 청한다.
- 접근 토큰: 구글 갱신 토큰 · 클라이언트 비밀은 이 사이트에 오지 않는다. `/api/token` 이 서비스 바인딩 `SLA`(Worker `backend`)에서 접근 토큰을 받아 주고, 권한이 거둬졌으면(`no_grant` · `reconnect`) `401 relink` 와 함께 세션의 캘린더 표시를 내린다. '구글 연결 끊기'(`POST /api/auth/logout?revoke=1`)는 보관된 연결을 지우고 구글 쪽 권한도 거둔다.
- 캘린더 API 는 브라우저가 접근 토큰으로 직접 부른다(`public/js/gcal.js`). 담은 행사는 `extendedProperties.private.fairmateId`, 내가 만든 일정은 `fairmatePersonal` 로 표시해 중복 · '담김'을 가린다.
- 바인딩(`wrangler.toml` 이 정본): D1 `DB` = `smartlifeai_db`, 서비스 `SLA` = Worker `backend`. 비밀 변수(Pages): `AUTH_SECRET`(사이트 전용) — `python3 ../scripts/cf-project.py fairmate secrets --new`.
- 주소: 대표 주소는 fair.pages.kr 하나(슬라 명부에 이 주소만 있다). 기본 주소 fairmate.pages.dev 로 오면 `public/js/host.js` 가 같은 경로로 넘긴다(`/api` · 자료 파일은 그대로).
- 로컬 확인: `node scripts/mock-sla.mjs`(흉내 공통 로그인, 8843) + `node scripts/mock-calendar.mjs`(흉내 캘린더, 8799) + `npx wrangler pages dev --port 8792`. `.dev.vars` 에 `AUTH_SECRET=<아무 글>` · `SLA_MOCK=1` · `SLA_ORIGIN=http://localhost:8843` · `CALENDAR_MOCK=http://127.0.0.1:8799`. 로컬 D1 에는 공통 표가 있어야 한다 — `npx wrangler d1 execute smartlifeai_db --local --file ../smartlifeai/db/schema.sql`. 흐름 시험은 `npm test`(`scripts/tests/auth.test.mjs` — 서버 없이 돈다).

## 자료 흐름

```
묶음(fair_event · 축제)  →  collect.mjs  →  public/data/src/<id>.json
                                      →  build-content.mjs  →  events.json · stats.json · sources.json · history.json
                                                              events.ics · feed.xml · sitemap.xml · ai-material.json
```

- 원천: 전시장 일정(코엑스 · 킨텍스 · 세텍 · 송도컨벤시아 · 대전컨벤션센터 · 경주화백 · 제주 ICC · 벡스코 · 엑스코 등) + 해외 주요 전시 + 서울문화포털(전시·축제) + 공모전 포털(위비티 · 링커리어) + 한국관광공사 TourAPI · 전국문화축제표준데이터(축제 — 공공데이터 공개 묶음 public.pages.kr/publicdata 에서 읽는다, 키 없음).
- 원천 하나가 실패하거나 비면 이전 파일을 두고 `stale` 로 표시한다. 사실을 지어내지 않는다(날짜 · 주소 · 이름은 원천 값 그대로).
- 분류의 정본은 `public/data/taxonomy.json` 하나(수집기와 화면이 함께 읽는다).
- 같은 제목 + 시작일은 하나로 합치고(원천 목록은 `srcs`), 회차 · 괄호만 다른 분명한 겹침도 하나로 한다(남는 쪽의 id 는 그대로, 사라진 id 는 `events.json` 의 `same` 으로 이어진다). 기간이 십 년을 넘는 행사는 `chk` 로 표시해 화면이 '일정 확인 필요'로 보인다. 끝난 지 60일이 넘은 행사는 뺀다. 180일 넘게 이어지는 상시 · 장기 행사는 달력 칸 대신 목록에서만 보인다.
- 요청: 호스트별 0.9초 간격 · 일반 크롬 브라우저 UA(`scripts/lib/http.mjs` `UA`) · robots.txt 로 거르지 않는다. 원천 추가 방법은 `scripts/sources/README.md`.

## 매일 만들기 — AI 가 날마다 확인하고 쓰는 것

계정 Smart Life AI 의 공통 엔진(sla.pages.kr 의 Worker `backend`)이 하루 한 번 이 사이트의 몫을 만든다. 계약(두 파일의 모양 · 결과의 모양 · 싣는 법 · 몫)의 정본은 pages.kr 저장소 `workers/STRUCTURE.md` "매일 만들기"이고, 여기에는 이 사이트가 정한 것만 적는다.

| 하는 일 | kind | 언제 | 화면 |
|---|---|---|---|
| 눈여겨볼 행사 고르기 | `picks` | 날마다 | 홈 '눈여겨볼 행사'(고른 차례 · 까닭 한 줄) · 달력 칸과 그날 목록의 차례 · 찾기의 추천순 |
| 같은 행사 확인 | `same`(judge) | 날마다 30짝 | yes 인 짝은 한 행사로 — 내용이 풍부한 쪽이 남고(같으면 id 가 앞선 쪽) 출처가 모인다. 사라진 id 는 남은 행사로 이어지고, 두 쪽의 날짜가 다르면 '일정 확인 필요' |
| 일정 확인 | `dates`(judge) | 날마다 30건 | yes(잘못 잡힌 것 같다)인 행사에 '일정 확인 필요'와 까닭 — 원천 값은 고치지 않고, 홈 · 달력에서 뒤로 보낸다 |
| 준비 길잡이 | `guide`(article) | 월 · 수 · 목 · 금 | 홈 '새 읽을거리' · 가이드 읽을거리 아래 '날마다 한 편' · 글 주소 `/?d=<id>` |
| 행사 알아보기 | `intro`(article) | 화 · 토 | 위와 같음 |
| 행사 용어 풀이 | `term`(article, 재료 `g: term`) | 일 · 금 | 위와 같음 — 용어는 가이드의 용어 사전(`taxonomy.json` glossary)에서 |

- `public/ai-brief.json`(손으로) — 말투 · 지킬 것 · 위 여섯 가지의 지시. `public/ai-material.json`(빌드가 만든다 — `scripts/lib/aimat.mjs`) — 곧 열리는 행사(`g: soon`, 주소 `/e/<id>`) · 형식/분야 안내(`g: type`) · 행사 용어(`g: term`)와, 글자 · 날짜로 고른 같은 행사 후보 짝(`cases.same`, id 는 두 행사 id 를 정렬한 `a~b`) · 일정 의심 후보(`cases.dates`, id 는 행사 id). 분명한 것은 빌드가 정하고 애매한 것만 묻는다.
- 재료의 새것은 로컬 수집이 올린다(data.pages.kr/data/fairmate/ai-material.json). 엔진이 읽는 `fair.pages.kr/ai-material.json` 은 함수(`functions/ai-material.json.js`)가 저장소 것과 그것 가운데 새것(`at`)을 준다.
- 화면은 `public/js/daily.js` 가 결과 사본(data.pages.kr/data/daily/fair.json — 36시간보다 오래됐거나 없으면 sla.pages.kr/ai/fair.json)을 자료와 함께 받아 얹는다. 받지 못하면 아무것도 바꾸지 않고 자리도 숨는다. 받은 글은 `textContent` 로만 넣고, 글의 링크는 사이트 안의 경로만 쓴다. 손으로 쓴 읽을거리가 늘 먼저다.
- 화면 검사: `python3 scripts/tests/ui-daily.py http://127.0.0.1:8797` — 결과 주소를 가로채 시험용 결과를 준다(있을 때 · 없을 때 · 오래된 사본 · 합치기 · 차례 · 글 열기/뒤로 가기 · 360×640 · 740×360).

## 명령

```bash
npm run collect     # 모은 묶음(fair_event · 축제)을 원천별 파일로 (PUBLICDATA_DIR → public.pages.kr 순으로 읽음, --direct 는 원천을 직접)
npm run build       # events.json · ai-material.json 등 만들기
npm run validate    # 자료 · 문구 · 설치 키트 · 머리 태그(방문 수집 · 광고 불러오기) · 피드 주소 · AI 지시/재료의 모양과 한도 검사
npm test            # 단위 시험
npm run mock && npm run dev   # 로컬 확인(흉내 구글 + Pages 개발 서버, 각각 다른 터미널)
```

## 자동화

- **평소 수집은 로컬**: 본 프로젝트의 beat · worker(`satellite.collect fairmate`, 6시간마다 5분)가 `collect → build-content → validate` 를 `FAIRMATE_OUT=data/fairmate` 로 돌려 data.pages.kr/data/fairmate/ 로 올린다(커밋 · 빌드 없음). 화면은 저장소 자료와 그것 가운데 새것을 읽는다.
- data.go.kr 축제(TourAPI · 전국문화축제표준데이터)는 스마트라이프 공공데이터 수집기가 모아 공개 데이터 묶음(public.pages.kr)으로 내보낸 것을 읽는다(`scripts/lib/publicdata.mjs`).
- 전시장 · 공모전 · 문화포털은 본 프로젝트의 수집기 `fair_event`(하루 네 번, `app/publicdata/sources/site_seed.py`)가 공개 묶음으로 모은다. 읽는 법 · 원천을 켜고 끄기 · 새 원천은 그 수집기 설정(누리집 읽기)에서 하고, `scripts/sources/` 에는 이름표(`id` · `label` · `group` · `home`)와 손으로 돌리는 예비(`--direct`)가 쓰는 읽기 코드를 둔다.
- `.github/workflows/collect.yml` — 손으로만 돌리는 예비(workflow_dispatch). 로컬에서 원천이 막혔을 때 `--direct` 로 원천을 직접 읽는다.
- `.github/workflows/ci.yml` — push · PR 마다 문법 · 시험 · 검사.

## 배포

Cloudflare Pages Git 연결(`main` push → 빌드 없이 `public/` 게시). 푸시마다 빌드 한 번이 들어가므로 묶어서 올린다.
