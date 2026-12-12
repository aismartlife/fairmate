// 대표 주소는 fair.pages.kr 하나 — 다른 주소로 오면 같은 경로로 보낸다. 쪽마다 머리에서 먼저 부른다(/api · 자료 파일은 넘기지 않는다)
if (!/(^|\.)pages\.kr$|^[^.]*$|^[\d.]+$/.test(location.hostname)) location.replace('https://fair.pages.kr' + location.pathname + location.search + location.hash);
