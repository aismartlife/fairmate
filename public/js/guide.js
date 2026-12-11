// 유용 가이드 — 읽을거리 · 유형 가이드 · 준비 체크리스트 · 용어 사전. 글은 이 사이트가 쓰고, 일정과 장소는 원문에서 확인하도록 안내한다.
// 읽을거리 아래에는 AI 가 날마다 쓰는 글(준비 길잡이 · 행사 알아보기)이 이어진다 — 글마다 주소 /?d=<id>, 받지 못했으면 그 자리가 없다.
import { esc, icon, $, $$, overlay, toast } from './ui.js';
import { DB, store, today, addDays, emptyFilter } from './data.js';
import { evCard, bindCards, FS } from './parts.js';
import { prepare } from './prepare.js';
import { AI } from './daily.js';

const SITE = 'https://fair.pages.kr';
const el = (tag, text, cls) => { const n = document.createElement(tag); if (cls) n.className = cls; if (text) n.textContent = text; return n; };
/** AI 글 한 편을 창으로 연다 — 창이 떠 있는 동안 주소 · 제목 · 대표 주소가 그 글(/?d=<id>)을 가리키고, 닫으면 돌아온다. 없는 글이면 null */
export function openArticle(id) {
  const a = AI.articles.find((x) => x.id === id);
  if (!a) return null;
  const body = el('div', '', 'art');
  body.appendChild(el('span', a.label, 'tag my'));
  if (a.lead) body.appendChild(el('p', a.lead, 'lead'));
  for (const s of a.sections) { if (s.h) body.appendChild(el('h3', s.h)); body.appendChild(el('p', s.p)); }
  if (a.tips.length) { const ul = el('ul', '', 'tips'); for (const t of a.tips) ul.appendChild(el('li', t)); body.appendChild(ul); }
  if (a.refs.length) { body.appendChild(el('h3', '이어서 보기')); const box = el('div', '', 'chips wrap'); for (const r of a.refs) { const l = el('a', r.t, 'chip'); l.href = r.u; box.appendChild(l); } body.appendChild(box); }
  if (AI.note) body.appendChild(el('p', AI.note, 'note'));
  const l = overlay({ title: a.title, body });
  const link = $('link[rel="canonical"]'), was = { title: document.title, href: link ? link.href : '' }, url = `/?d=${encodeURIComponent(a.id)}`;
  try { history.replaceState(history.state, '', url + location.hash); } catch { /* 막힌 곳 */ }
  document.title = `${a.title} — FairMate`;
  if (link) link.href = SITE + url;
  const close = l.close;
  l.close = (p) => { document.title = was.title; if (link) link.href = was.href; close(p); };
  // 이어서 보기 — 이 화면 안의 길(#/… · 행사 주소)은 창을 닫으며 그리로 간다(창이 걸어 둔 칸을 그 주소로 바꾼다)
  body.addEventListener('click', (e) => {
    const go = e.target.closest('a.chip');
    if (!go || !/^\/(#\/|e\/)/.test(go.getAttribute('href'))) return;
    e.preventDefault(); l.close(true);
    try { history.replaceState(null, '', go.getAttribute('href')); } catch { /* 막힌 곳 */ }
    window.dispatchEvent(new HashChangeEvent('hashchange'));
  });
  return l;
}

const ARTICLES = [
  { id: 'visit', cat: '관람', t: '박람회 · 전시회 관람 가이드', s: '처음 가는 사람을 위한 하루 동선', body: ['가기 전에 공식 안내에서 <b>기간 · 운영 시간 · 휴관일</b>부터 확인해요. 같은 행사도 요일마다 운영 시간이 다를 수 있어요.', '업계 대상 행사는 <b>사전 등록</b>이 필요한 경우가 많아요. 등록한 확인 메일이나 QR을 휴대폰에 저장해 두면 입구에서 빨라요.', '행사장은 넓어요. 배치도를 보고 꼭 볼 곳 <b>3~5곳</b>을 먼저 정하고, 남는 시간에 둘러보면 덜 지쳐요.', '편한 신발, 보조 배터리, 가벼운 가방이 기본이에요. 큰 짐은 보관함이 있는지 미리 확인해요.'] },
  { id: 'conf', cat: '참가', t: '컨퍼런스 · 세미나 참가 가이드', s: '세션을 고르고 기록하는 법', body: ['세션 시간표가 공개되면 <b>듣고 싶은 세션을 먼저 표시</b>해요. 같은 시간에 열리는 세션은 하나만 고를 수 있어요.', '발표 자료는 행사 뒤에 공개되는 경우가 있어요. 놓칠까 걱정하지 말고 핵심 질문을 한두 개 적어 두면 좋아요.', '쉬는 시간은 사람을 만나기 좋은 시간이에요. 세션 사이 이동 시간을 넉넉히 잡아요.'] },
  { id: 'reg', cat: '준비', t: '행사 사전 등록 방법', s: '신청 전에 확인할 것', body: ['신청은 이 사이트가 아니라 <b>행사 공식 홈페이지</b>에서 해요. 각 행사 상세의 ‘공식 안내 · 신청’ 단추로 이동해요.', '등록 마감, 대상(업계 · 일반), 필요한 서류가 행사마다 달라요. 마감이 가까우면 알림을 켜 두세요.', '등록을 마치면 확인 메일을 보관하고, 내 캘린더에 담아 날짜를 잊지 않게 해요.'] },
  { id: 'trans', cat: '방문', t: '행사장 방문 · 교통 안내', s: '혼잡을 피하는 이동', body: ['대형 행사는 개막일과 주말에 가장 붐벼요. 가능하면 <b>평일 오전</b>이나 폐막 전날을 노려보세요.', '대중교통이 가장 안정적이에요. 행사장 주변은 주차가 어려울 수 있어 공식 안내의 교통 정보를 먼저 확인해요.', '상세 화면의 지도 단추로 행사장 위치와 가는 길을 바로 볼 수 있어요.'] },
  { id: 'net', cat: '참가', t: '네트워킹 · 비즈니스 팁', s: '명함 한 장으로 끝내지 않기', body: ['업계 행사에서는 <b>한 줄 소개</b>를 미리 준비해요. 하는 일과 찾는 것을 20초로 말할 수 있으면 충분해요.', '받은 명함에는 그날 바로 메모를 남기고, 이틀 안에 짧은 감사 인사를 보내요.', '부스에서는 먼저 궁금한 점을 묻는 편이 좋아요. 상담은 시간을 정해 두고 예약하면 더 깊게 나눌 수 있어요.'] },
  { id: 'fest', cat: '관람', t: '축제 · 마켓 즐기기', s: '야외 행사 준비물', body: ['야외 행사는 날씨 영향이 커요. 일정 당일 아침에 <b>날씨와 운영 여부</b>를 한 번 더 확인해요.', '현장 체험은 줄이 길 수 있어요. 인기 프로그램부터 먼저 하고 나머지를 여유 있게 둘러봐요.', '동행이 있으면 만날 곳과 시간을 미리 정해 두면 흩어져도 안심이에요.'] },
];
const TABS = [['read', '읽을거리'], ['types', '유형 가이드'], ['check', '준비 체크리스트'], ['terms', '용어 사전']];
let TAB = 'read';

export function guide(root, q) {
  if (q.get('tab') && TABS.some((t) => t[0] === q.get('tab'))) TAB = q.get('tab');
  let kw = '';
  const t = today(), n30 = DB.events.filter((e) => e.end >= t && e.start <= addDays(t, 30));
  const cnt = (fn) => n30.filter(fn).length;
  const fav = () => store.get().gfav;
  const hit = (s) => !kw || s.toLowerCase().includes(kw.toLowerCase());

  function body() {
    if (TAB === 'check') return '<div id="prep"></div>';
    if (TAB === 'terms') return `<div class="acc card">${DB.tax.glossary.filter((g) => hit(g.t + g.d)).map((g, i) => `<button type="button" data-g="${i}" aria-expanded="false"><span>${esc(g.t)}</span>${icon('right')}</button><div hidden>${esc(g.d)}</div>`).join('') || '<p class="muted">찾는 용어가 없어요.</p>'}</div><p class="note">전시 · 박람회 용어는 업계에서 섞어 쓰는 경우가 많아, 이 분류는 이해를 돕는 기준이에요.</p>`;
    if (TAB === 'types') return `<div class="grid g3">${DB.tax.forms.filter((f) => hit(f.name + f.en + f.desc)).map((f) => `<button type="button" class="card" data-f="${f.id}" style="text-align:left;border-left:4px solid var(--f-${f.id})"><div style="font-size:26px">${f.emoji}</div><b>${esc(f.name)}</b><div class="muted small">${esc(f.en)} · ${esc(DB.tax.audiences.find((a) => a.id === f.aud).name)}</div><div class="small" style="margin-top:4px;color:var(--pri);font-weight:700">앞으로 30일 ${cnt((e) => e.form === f.id)}건</div></button>`).join('')}</div>
     <div class="sec"><div class="hd"><h2>누구를 위한 행사인가요</h2></div><div class="grid g3">${DB.tax.audiences.map((a) => `<div class="card"><b>${esc(a.name)}</b><p class="muted small" style="margin:4px 0 0">${esc(a.desc)}</p><button type="button" class="btn sm line" style="margin-top:8px" data-a="${a.id}">${cnt((e) => e.aud === a.id)}건 보기</button></div>`).join('')}</div></div>
     <div class="sec"><div class="hd"><h2>분야</h2></div><div class="chips wrap">${DB.tax.topics.map((x) => `<button type="button" class="chip" data-t="${x.id}"><span aria-hidden="true">${x.emoji}</span>${esc(x.name)}<i>${cnt((e) => e.topics.includes(x.id))}</i></button>`).join('')}</div></div>`;
    const list = ARTICLES.filter((a) => hit(a.t + a.s + a.body.join('')));
    return `<div class="grid g3">${list.map((a) => `<div class="card" style="display:flex;flex-direction:column;gap:6px"><span class="tag my" style="align-self:flex-start">${a.cat}</span><b>${esc(a.t)}</b><span class="muted small" style="flex:1">${esc(a.s)}</span><div style="display:flex;gap:6px"><button type="button" class="btn sm pri" data-a-open="${a.id}">읽기</button><button type="button" class="btn sm${fav().includes(a.id) ? ' line' : ''}" data-fav="${a.id}" aria-pressed="${fav().includes(a.id)}">${icon('star')}${fav().includes(a.id) ? '저장함' : '저장'}</button></div></div>`).join('') || '<div class="empty"><b>찾는 글이 없어요</b></div>'}</div>
     ${fav().length ? `<p class="note">저장한 글 ${fav().length}개 — 이 기기에 저장돼요.</p>` : ''}
     <div id="dlist"></div>`;
  }
  // AI 가 날마다 쓰는 글 — 손으로 쓴 읽을거리 아래에 새것부터
  function daily() {
    const box = $('#dlist', root), list = AI.articles.filter((a) => hit(a.title + a.lead + a.label));
    if (!box || !list.length) return;
    const sec = el('div', '', 'sec'), hd = el('div', '', 'hd'), grid = el('div', '', 'grid g3');
    hd.appendChild(el('h2', '날마다 한 편')); sec.appendChild(hd);
    for (const a of list) { const c = el('a', '', 'card rd'); c.href = `/?d=${encodeURIComponent(a.id)}`; c.dataset.read = a.id; c.appendChild(el('span', a.label, 'tag my')); c.appendChild(el('b', a.title)); c.appendChild(el('span', a.lead || a.sections[0].p, 'muted small')); grid.appendChild(c); }
    sec.appendChild(grid);
    if (AI.note) sec.appendChild(el('p', AI.note, 'note'));
    box.appendChild(sec);
  }
  function draw() {
    root.innerHTML = `<div class="ph"><h1>유용 가이드</h1></div><p class="lead">행사에 가기 전에 알아 두면 좋은 정보를 모았어요. 일정과 신청은 항상 공식 안내를 따라 주세요.</p>
     <div class="sin" style="margin-bottom:10px">${icon('search')}<input id="gk" type="search" placeholder="가이드 · 용어 검색" value="${esc(kw)}" aria-label="가이드 검색" autocomplete="off"></div>
     <div class="chips" role="tablist">${TABS.map(([id, n]) => `<button type="button" class="chip${TAB === id ? ' on' : ''}" data-tab="${id}" role="tab" aria-selected="${TAB === id}">${n}</button>`).join('')}</div>
     <div style="margin-top:10px">${body()}</div>`;
    if (TAB === 'check') { const p = $('#prep', root); prepare(p, q); }
    if (TAB === 'read') daily();
    const i = $('#gk', root); if (kw) { i.focus(); i.setSelectionRange(kw.length, kw.length); }
  }
  draw();
  root.addEventListener('input', (e) => { if (e.target.matches('#gk')) { kw = e.target.value; draw(); } });
  root.addEventListener('click', (e) => {
    const tb = e.target.closest('[data-tab]'); if (tb) { TAB = tb.dataset.tab; kw = ''; draw(); return; }
    const rd = e.target.closest('[data-read]'); if (rd) { if (e.metaKey || e.ctrlKey || e.shiftKey) return; e.preventDefault(); openArticle(rd.dataset.read); return; }
    const g = e.target.closest('[data-g]'); if (g) { const d = g.nextElementSibling; d.hidden = !d.hidden; g.setAttribute('aria-expanded', !d.hidden); return; }
    const fv = e.target.closest('[data-fav]'); if (fv) { const id = fv.dataset.fav, cur = fav(); store.set({ gfav: cur.includes(id) ? cur.filter((x) => x !== id) : [...cur, id] }); draw(); return; }
    const ao = e.target.closest('[data-a-open]');
    if (ao) {
      const a = ARTICLES.find((x) => x.id === ao.dataset.aOpen);
      const rel = DB.events.filter((ev) => ev.end >= t && (a.id === 'conf' ? ev.form === 'conference' : a.id === 'fest' ? ['festival', 'market'].includes(ev.form) : a.id === 'net' ? ev.aud !== 'b2c' : ['fair', 'expo', 'exhibition', 'trade'].includes(ev.form))).slice(0, 4);
      const l = overlay({ title: a.t, body: `<span class="tag my">${a.cat}</span><p class="muted">${esc(a.s)}</p>${a.body.map((p) => `<p>${p}</p>`).join('')}${rel.length ? `<h3 style="margin:16px 0 8px">관련 행사</h3><div class="list">${rel.map((ev) => evCard(ev, { row: true })).join('')}</div>` : ''}` });
      bindCards(l.body);
      return;
    }
    const f = e.target.closest('[data-f]');
    if (f) {
      const fm = DB.form[f.dataset.f];
      const l = overlay({ title: `${fm.emoji} ${fm.name}`, body: `<p class="muted" style="margin-top:0">${esc(fm.desc)}</p><dl class="kv"><dt>영문</dt><dd>${esc(fm.en)}</dd><dt>예시</dt><dd>${esc(fm.examples)}</dd><dt>방문 팁</dt><dd>${esc(fm.visit)}</dd><dt>참가 팁</dt><dd>${esc(fm.join)}</dd></dl>`, foot: '<button type="button" class="btn pri" data-go>이 유형 행사 보기</button>' });
      $('[data-go]', l.el).addEventListener('click', () => { FS.f = { ...emptyFilter(), forms: [fm.id] }; l.close(); location.hash = '#/explore'; });
      return;
    }
    const a = e.target.closest('[data-a]'); if (a) { FS.f = { ...emptyFilter(), aud: a.dataset.a, when: 'd30' }; location.hash = '#/explore'; return; }
    const tp = e.target.closest('[data-t]'); if (tp) { FS.f = { ...emptyFilter(), topics: [tp.dataset.t] }; location.hash = '#/explore'; }
  });
}
