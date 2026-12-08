// 소개 — 서비스 안내 · 이용 방법 · 자주 묻는 질문 · 운영 정책 · 개인정보 처리 · 이용 약관 · 수집 원천
import { esc, icon, $, $$ } from './ui.js';
import { DB } from './data.js';

const FAQ = [
  ['로그인하지 않아도 쓸 수 있나요?', '네. 행사 검색 · 달력 · 상세 · 가이드는 로그인 없이 모두 볼 수 있어요. 행사를 담거나 관심 행사로 저장하는 것도 이 기기에 저장돼요. 구글로 로그인하면 담은 행사를 구글 캘린더에도 넣고, 내 구글 일정을 함께 볼 수 있어요.'],
  ['‘내 캘린더에 담기’는 무엇을 하나요?', '행사를 참여 예정으로 담고, 구글 캘린더가 이어져 있으면 기본 캘린더에 하루 종일 일정으로 넣어요. 일정에는 행사 안내 주소가 함께 적혀요. 담은 걸 빼면 구글 캘린더에서도 지워져요.'],
  ['관심 행사와 참여 예정은 뭐가 달라요?', '관심은 ‘나중에 볼 행사’를 모아 두는 하트예요. 참여 예정은 실제로 가기로 한 행사라서 내 일정 · 알림 · 구글 캘린더로 이어져요.'],
  ['행사 신청은 여기서 하나요?', '아니요. 신청과 등록은 각 행사의 공식 홈페이지에서 해요. 상세 화면의 ‘공식 안내 · 신청’으로 이동해요.'],
  ['일정이 틀렸어요.', '일정과 장소는 주최 측 사정으로 바뀔 수 있어요. 자료는 하루에 한 번 모으고, 가기 전에는 공식 안내에서 다시 확인해야 해요.'],
  ['알림은 어떻게 오나요?', '앱을 열었을 때 담은 행사의 시작과 마감, 내 일정, 관심 분야의 새 행사를 알려 드려요. 브라우저 알림은 설정에서 허락했을 때만 보내요. 구글 캘린더에 담은 일정은 구글의 알림도 함께 받아요.'],
];
const POLICY = ['행사 자료는 공개된 일정과 공공 데이터를 하루에 한 번 모아, 같은 행사는 하나로 합치고 형식 · 분야 · 지역으로 나눠요.', '소개 글과 사진은 가져오지 않고 원문 주소로 연결해요. 사진은 원문 출처에서 바로 불러와요.', '개인이 사적으로 잡은 회의나 사내 행사처럼 공개되지 않은 일정은 자료에서 걸러 내요.', '분류는 이해를 돕는 기준이에요. 행사의 실제 성격은 원문에서 확인하세요.'];
const PRIVACY = [
  '<b>로그인</b> 구글 로그인을 선택했을 때만 이름 · 메일 · 프로필 사진을 받아 이 화면에 보여요. 받은 계정 정보와 일정은 서버 데이터베이스에 저장하지 않아요.',
  '<b>구글 캘린더 권한</b> ‘캘린더 일정 보기 · 만들기 · 수정 · 삭제’와 ‘캘린더 목록 보기’ 두 가지를 한 번에 요청해요. 내가 담거나 지운 일정을 쓰고, 달력에 내 일정을 보여 주는 데만 써요. 광고나 다른 목적으로 쓰지 않아요.',
  '<b>이 기기에 저장</b> 담은 행사 · 관심 행사 · 관심 분야 · 메모 · 체크 기록 · 최근 검색어는 이 브라우저(localStorage)에만 있고 서버로 보내지 않아요.',
  '<b>쿠키</b> 로그인 상태를 위한 서명된 세션 쿠키와, 캘린더 접근을 위해 암호화한 연결 정보 쿠키만 써요. 로그아웃하면 지워져요.',
  '<b>끊기</b> 설정에서 로그아웃하고 ‘구글 연결 끊기’를 고르면 구글 쪽 접근 권한도 거둬들여요. 구글 계정의 보안 설정에서도 언제든 끊을 수 있어요.',
  '<b>방문 통계</b> 서비스 개선을 위해 쪽 방문 수를 세는 통계를 써요.',
];
const TERMS = ['FairMate는 행사 일정을 모아 보여 주는 안내 서비스예요. 행사의 진행 · 신청 · 변경은 각 주최 측이 책임지고, 이 서비스는 정확성을 보장하지 않아요.', '중요한 결정(이동 · 숙박 · 신청)은 반드시 공식 안내를 확인한 뒤에 해 주세요.', '내가 담은 일정을 구글 캘린더에 넣고 지우는 것은 내 계정에서 이뤄지고, 그 일정의 관리는 내 책임이에요.', '자료의 출처와 저작권은 각 원문에 있고, 이 서비스는 원문 주소로 연결해요.'];

export function about(root) {
  const srcs = (DB.sources && DB.sources.sources) || [];
  const acc = (title, items, html) => `<section class="sec"><div class="hd"><h2>${title}</h2></div><div class="card">${html || `<ul class="muted" style="margin:0;padding-left:20px;display:grid;gap:8px">${items.map((x) => `<li>${x}</li>`).join('')}</ul>`}</div></section>`;
  root.innerHTML = `<div class="ph"><h1>FairMate 소개</h1></div><p class="lead">박람회 · 전시회 · 학술대회 · 축제 · 공모전 · 마켓까지, 흩어진 행사 일정을 한곳에서 찾고 내 캘린더에 담아 준비해요.</p>
  <div class="grid g3">${[['search', '발견', '형식 · 분야 · 지역으로 찾고 이해하기 쉽게 정리했어요.'], ['calplus', '담기', '마음에 드는 행사를 내 캘린더(구글 캘린더 포함)에 담아요.'], ['target', '준비', '체크리스트 · 알림 · 겹침 점검으로 빠짐없이 준비해요.']].map(([ic, t, d]) => `<div class="card"><div class="sc" style="border:0;padding:0;box-shadow:none"><span class="ic0">${icon(ic)}</span><b style="font-size:17px">${t}</b></div><p class="muted small" style="margin:8px 0 0">${d}</p></div>`).join('')}</div>
  <section class="sec"><div class="hd"><h2>이렇게 써요</h2></div><div class="card"><ol class="muted" style="margin:0;padding-left:20px;display:grid;gap:6px"><li><b>홈</b>에서 지금 열리는 행사와 곧 시작하는 행사, 맞춤 추천을 봐요.</li><li><b>달력</b>에서 월 · 주 · 일 · 타임라인 · 목록으로 일정을 보고, 하루를 눌러 그날의 행사를 봐요.</li><li><b>찾기</b>에서 검색하고 형식 · 분야 · 지역 · 기간으로 거르거나, ‘이번 달 서울 디자인 전시회’처럼 문장으로 검색해요.</li><li>행사 상세에서 <b>내 캘린더에 담기</b>를 누르면 내 일정에 들어가요. 하트는 관심 행사로 모아 둬요.</li><li><b>내 일정</b> · <b>전체 계획</b>에서 담은 행사와 내 구글 일정을 함께 보고, 겹침을 점검해요.</li></ol></div></section>
  <section class="sec"><div class="hd"><h2>자주 묻는 질문</h2></div><div class="acc card">${FAQ.map(([q, a], i) => `<button type="button" data-g aria-expanded="false"><span>${esc(q)}</span>${icon('right')}</button><div hidden>${esc(a)}</div>`).join('')}</div></section>
  ${acc('운영 정책', POLICY)}
  ${acc('개인정보 처리', PRIVACY)}
  ${acc('이용 약관', TERMS)}
  <section class="sec"><div class="hd"><h2>수집 원천 ${srcs.length}곳</h2></div><div class="card">${srcs.map((s) => `<div style="padding:6px 0;border-bottom:1px solid var(--line);font-size:14px"><a href="${esc(s.home || '#')}" target="_blank" rel="noopener noreferrer">${esc(s.label)}</a></div>`).join('') || '<p class="muted">-</p>'}</div></section>
  <p class="note"><a href="/feed.xml">RSS</a> · <a href="/events.ics">전체 일정(.ics)</a> · 자료 갱신 ${esc((DB.updated || '').slice(0, 10))}</p>`;
  root.addEventListener('click', (e) => { const g = e.target.closest('[data-g]'); if (g) { const d = g.nextElementSibling; d.hidden = !d.hidden; g.setAttribute('aria-expanded', !d.hidden); } });
}
