import { $, esc, icon } from './ui.js';
import { DB, today, filterEvents, filterCount, diff } from './data.js';
import { evCard, bindCards, openFilter, filterSummary, FS } from './parts.js';

const PAGE = 30;
const SORTS = { soon: ['가까운 순', (a, b) => a.start.localeCompare(b.start) || a.title.localeCompare(b.title, 'ko')], end: ['끝나는 순', (a, b) => a.end.localeCompare(b.end)], long: ['긴 일정 순', (a, b) => (diff(b.start, b.end) - diff(a.start, a.end)) || a.start.localeCompare(b.start)], name: ['이름 순', (a, b) => a.title.localeCompare(b.title, 'ko')] };
let sort = 'soon';

export function explore(root, q) {
  if (q.get('q')) FS.f = { ...FS.f, q: q.get('q') };
  let shown = PAGE;
  const draw = (keepFocus) => {
    const f = FS.f, list = filterEvents(f).sort(SORTS[sort][1]);
    const n = filterCount(f) - (f.q ? 1 : 0);
    const sum = filterSummary(f);
    const WHEN = { upcoming: '앞으로', today: '오늘', week: '이번 주', month: '이번 달', next: '다음 달', d30: '30일 안', all: '지난 것 포함' };
    root.innerHTML = `<h1>행사 찾기</h1>
    <div class="search" style="margin:8px 0">${icon('search')}<input class="inp" id="q" type="search" placeholder="행사 이름 · 장소 · 분야 검색" value="${esc(f.q)}" aria-label="검색" enterkeyhint="search"></div>
    <div style="display:flex;gap:8px;align-items:center;flex-wrap:wrap;margin-bottom:8px"><button class="btn sm${n ? ' pri' : ''}" data-filter>${icon('filter')}거르기${n ? ` ${n}` : ''}</button>
     <select class="inp" id="when" style="width:auto;min-height:34px;padding:0 10px" aria-label="기간">${Object.entries(WHEN).map(([k, v]) => `<option value="${k}"${f.when === k ? ' selected' : ''}>${v}</option>`).join('')}</select>
     <select class="inp" id="sort" style="width:auto;min-height:34px;padding:0 10px" aria-label="정렬">${Object.entries(SORTS).map(([k, v]) => `<option value="${k}"${sort === k ? ' selected' : ''}>${v[0]}</option>`).join('')}</select>
     <span class="muted small" style="margin-left:auto">${list.length}건</span></div>
    ${sum.length ? `<div class="chips" style="margin-bottom:8px">${sum.map((x) => `<span class="chip on">${esc(x)}</span>`).join('')}<button class="chip" data-clear>모두 해제</button></div>` : ''}
    ${list.length ? `<div class="list two" id="res">${list.slice(0, shown).map((e) => evCard(e)).join('')}</div>${list.length > shown ? `<div style="text-align:center;margin:16px"><button class="btn" data-more>더 보기 (${list.length - shown}건 남음)</button></div>` : ''}` : `<div class="empty"><b>조건에 맞는 행사가 없어요</b>거르기를 줄이거나 기간을 넓혀 보세요.<div style="margin-top:12px"><button class="btn" data-clear>모두 해제</button></div></div>`}`;
    if (keepFocus) { const i = $('#q', root); i.focus(); i.setSelectionRange(i.value.length, i.value.length); }
  };
  draw();
  bindCards(root);
  let timer = 0;
  root.addEventListener('input', (e) => { if (e.target.id === 'q') { clearTimeout(timer); timer = setTimeout(() => { FS.f = { ...FS.f, q: e.target.value }; shown = PAGE; draw(true); }, 220); } });
  root.addEventListener('change', (e) => { if (e.target.id === 'when') { FS.f = { ...FS.f, when: e.target.value }; shown = PAGE; draw(); } else if (e.target.id === 'sort') { sort = e.target.value; shown = PAGE; draw(); } });
  root.addEventListener('click', (e) => {
    if (e.target.closest('[data-filter]')) openFilter(FS.f, (nf) => { FS.f = nf; shown = PAGE; draw(); });
    else if (e.target.closest('[data-clear]')) { FS.f = { ...FS.f, forms: [], topics: [], regions: [], aud: '', online: false, q: '', when: 'upcoming' }; shown = PAGE; draw(); }
    else if (e.target.closest('[data-more]')) { shown += PAGE; draw(); }
  });
}
