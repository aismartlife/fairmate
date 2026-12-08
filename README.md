# FairMate — 박람회 · 전시 · 학술 · 축제 일정을 한곳에서

박람회, 전시회, 학술대회, 컨퍼런스, 축제, 마켓까지 흩어진 행사 일정을 모아 **형식 · 분야 · 지역 · 대상**으로 나누고, 달력으로 보고, 나에게 맞는 행사를 추천하고, 관람 · 부스 참가 · 학술 발표 준비를 돕는 정적 사이트.

- 주소: https://fair.pages.kr (기본 주소 fairmate.pages.dev · Cloudflare Pages · Smart Life AI 계정)
- 저장소: `aismartlife/fairmate` · 서버 없음(D1 · Functions · 로그인 없음) · 이용자 기록은 브라우저(`localStorage fairmate.v1`)에만.

## 화면

| 경로 | 내용 |
|---|---|
| `#/` | 오늘 숫자 · 곧 시작 · 진행 중 · 관심 분야 추천 |
| `#/calendar` | 달력 · 타임라인 · 목록, 날짜를 눌러 그날 행사 |
| `#/explore` | 검색 · 거르기(형식 · 분야 · 지역 · 대상 · 기간) · 정렬 · 가까운 순 |
| `#/mine` | 담은 행사 · 관심 설정 · 겹침 점검 · 캘린더(ICS) 내보내기 |
| `#/types` | 유형 가이드(형식 9 · 대상 B2B/B2C/혼합 · 영문 용어) |
| `#/plan` | 관람 · 부스 참가 · 학술 발표 준비 체크리스트와 권장 일정 |
| `#/stats` | 분포 · 월별 시계열 · 원천 현황 |
| `#/e/<id>` | 행사 상세(비슷한 행사 · 같은 장소 · 캘린더 · 공유) |

## 자료 흐름

```
scripts/sources/*.mjs  →  collect.mjs  →  public/data/src/<id>.json
                                      →  build-content.mjs  →  events.json · stats.json · sources.json · history.json
                                                              events.ics · feed.xml · sitemap.xml
```

- 원천: 전시장 일정(코엑스 · 킨텍스 · 세텍 · 송도컨벤시아 · 대전컨벤션센터 · 경주화백 · 제주 ICC 등) + 해외 주요 전시 + 한국관광공사 TourAPI(축제, `DATA_SERVICE_KEY` 필요).
- 원천 하나가 실패하거나 비면 이전 파일을 두고 `stale` 로 표시한다. 사실을 지어내지 않는다(날짜 · 주소 · 이름은 원천 값 그대로).
- 분류의 정본은 `public/data/taxonomy.json` 하나(수집기와 화면이 함께 읽는다).
- 같은 제목 + 시작일은 하나로 합치고(원천 목록은 `srcs`), 끝난 지 60일이 넘은 행사는 뺀다. 180일 넘게 이어지는 상시 · 장기 행사는 달력 칸 대신 목록에서만 보인다.
- 요청 예절: 호스트별 0.9초 간격 · UA `FairMateBot/1.0 (+https://fair.pages.kr/about)`. 원천 추가 방법은 `scripts/sources/README.md`.

## 명령

```bash
npm run collect     # 원천 수집 (DATA_SERVICE_KEY 없으면 TourAPI 건너뜀)
npm run build       # events.json 등 만들기
npm run validate    # 자료 · 문구 · 설치 키트 · web-log 검사
npm test            # 단위 시험
python3 -m http.server 8890 -d public   # 로컬 확인
```

## 자동화

- `.github/workflows/collect.yml` — 매일 06:20(KST) 수집 → 만들기 → 검사 → 바뀐 때만 커밋(= Pages 빌드 1회).
- `.github/workflows/ci.yml` — push · PR 마다 문법 · 시험 · 검사.
- 저장소 비밀값: `DATA_SERVICE_KEY`(공공데이터포털 인증키) — `gh secret set DATA_SERVICE_KEY -R aismartlife/fairmate`.

## 배포

Cloudflare Pages Git 연결(`main` push → 빌드 없이 `public/` 게시). 푸시마다 빌드 한 번이 들어가므로 묶어서 올린다.
