// 대표 주소는 fair.pages.kr 하나 — 기본 주소(fairmate.pages.dev)로 오면 같은 경로로 보낸다. 쪽마다 머리에서 먼저 부른다(/api · 자료 파일은 넘기지 않는다)
if (location.hostname === 'fairmate.pages.dev') location.replace('https://fair.pages.kr' + location.pathname + location.search + location.hash);
