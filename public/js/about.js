import { esc } from './ui.js';
import { DB } from './data.js';

export function about(root) {
  const srcs = (DB.sources && DB.sources.sources) || [];
  root.innerHTML = `<h1>FairMate 소개</h1><p class="lead">박람회 · 전시회 · 학술대회 · 축제 · 마켓까지, 흩어진 행사 일정을 한곳에서 찾고 준비해요.</p>
  <div class="card"><b>이렇게 써요</b><ol class="muted" style="margin:8px 0 0;padding-left:20px"><li><b>홈</b>에서 지금 열리는 행사와 곧 시작하는 행사, 나에게 맞는 추천을 봐요.</li><li><b>달력</b>에서 달 · 타임라인 · 목록으로 일정을 보고, 하루를 눌러 그날의 행사를 봐요.</li><li><b>찾기</b>에서 형식 · 분야 · 지역 · 기간으로 거르고 검색해요.</li><li>마음에 드는 행사는 하트로 <b>내 일정</b>에 담고, 캘린더 파일로 내보내요.</li><li><b>준비 계획</b>에서 관람 · 부스 참가 · 학술 발표별 체크리스트와 권장 일정을 만들어요.</li></ol></div>
  <div class="card" style="margin-top:10px"><b>자료는 이렇게 모아요</b><p class="muted small" style="margin:6px 0 0">공개된 행사 일정과 공공 데이터를 하루에 한 번 모아, 같은 행사는 하나로 합치고 형식 · 분야 · 지역으로 나눠요. 소개 글과 그림은 가져오지 않고 <b>원문 주소로 연결</b>해요. 일정과 장소는 주최 측 사정으로 바뀔 수 있으니 <b>꼭 원문에서 다시 확인</b>하세요. 이 분류는 이해를 돕는 기준이에요.</p></div>
  <div class="card" style="margin-top:10px"><b>개인 정보</b><p class="muted small" style="margin:6px 0 0">로그인이 없어요. 담은 행사 · 관심 설정 · 체크 기록은 이 기기의 브라우저에만 저장되고 서버로 보내지 않아요.</p></div>
  <div class="sec"><div class="hd"><h2>수집 원천 ${srcs.length}곳</h2></div><div class="card">${srcs.map((s) => `<div style="padding:6px 0;border-bottom:1px solid var(--line);font-size:14px"><a href="${esc(s.home || '#')}" target="_blank" rel="noopener noreferrer">${esc(s.label)}</a></div>`).join('') || '<p class="muted">-</p>'}</div></div>
  <p class="note"><a href="/feed.xml">RSS</a> · <a href="/events.ics">전체 일정(.ics)</a></p>`;
}
