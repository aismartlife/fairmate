# AGENTS.md — FairMate 를 맡은 AI 에이전트를 위한 작업 규칙

사람과 같은 규칙을 따른다. README.md 를 먼저 읽는다.

1. **일정은 원천 값 그대로.** 날짜 · 장소 · 이름을 추측해 채우지 않는다. 못 읽은 행은 버린다(`collect.mjs` 가 제목 · 시작 · 끝 · 주소를 검사). 원천이 실패하면 이전 파일을 두고 `stale` 로 표시한다.
2. **분류의 정본은 `public/data/taxonomy.json`.** 수집기(`classify.mjs`)와 화면이 같은 파일을 읽는다. 형식 · 분야를 코드에 따로 적지 않는다. 분류는 이해를 돕는 기준이며 원문 확인을 권하는 안내를 지우지 않는다.
3. **DB 없음.** 이용자 기록은 `localStorage fairmate.v1` 과 본인 구글 캘린더에만 둔다. 서버에는 계정 · 일정을 저장하지 않는다(Functions 는 로그인 · 접근 토큰뿐). 분석 도구로 이용자 행동을 보내지 않는다(방문 수집은 `web-log` 한 줄만).
4. **화면 문구에 비용 · 대가를 뜻하는 말과 '비영리 · 비상업'을 쓰지 않는다**(`validate.mjs`). 입장 · 참가 조건은 원문으로 잇는다. 티켓 · 판매처 · 광고를 넣지 않는다.
5. **원문 링크를 앞세운다.** 소개 글 · 이미지 파일을 복사하지 않고 원문 주소로 잇는다. 요청 간격(호스트별 0.9초)을 지킨다. 요청은 일반 크롬 브라우저 UA 로 보내고 robots.txt 로 거르지 않는다.
6. **네이티브 대화상자 금지**(alert · confirm · prompt) — `ui.js` 의 `ask` · `toast`. 창이 열려 있을 때 뒤로 가기는 창부터 닫는다(`overlay`). 모달은 360×640 · 740×360 에서 화면 안에 들어야 한다. 핀치 확대 금지, 시각은 KST.
7. **모든 쪽에 방문 수집 한 줄** `<script src="https://web-log.pages.dev/t.js" defer></script>` 와 CSP 허용. 설치 안내는 공통 키트 `pages-install.js`(`workers/scripts/install-kit.py` 로 갱신 — 직접 고치지 않는다).
8. **푸시는 묶어서.** push = Pages 빌드(월 500회). 로컬에서 `npm run validate && npm test` 후 한 번에.
9. **비밀값을 코드 · 커밋 · 이슈에 남기지 않는다.** `DATA_SERVICE_KEY` 는 저장소 비밀값, `AUTH_SECRET` · `GOOGLE_CLIENT_*` 는 Pages 비밀 변수로만(`.dev.vars` · `.env.*` 는 커밋 금지).
10. 문서는 현재 상태만 적는다(변경 이력 · 호환 별칭 주석 금지).
