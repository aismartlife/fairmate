// 찾기 — 검색(자연어 조건 이해) · 기간 · 형식 · 분야 · 지역 · 대상 · 정렬 · 카드/목록 · 쪽 나누기 · 결과 없음 추천
import { esc, icon, $, $$ } from './ui.js';
import { DB, store, today, emptyFilter, filterEvents, filterCount, sortEvents, SORTS, popularTerms, suggest, rememberSearch, parseQuery, recommend, status, isLong } from './data.js';
import { evCard, bindCards, openFilter, filterSummary, FS, openEvent } from './parts.js';
import { acknowledgeNew } from './notify.js';

const PAGE = 24;
const WHEN = [['upcoming', '앞으로'], ['today', '오늘'], ['week', '이번 주'], ['month', '이번 달'], ['d30', '30일 안']];

export function explore(root, q) {
  if (q.has('q')) FS.f = { ...FS.f, q: q.get('q') || '' };
  if (q.get('when')) FS.f = { ...FS.f, when: q.get('when') };
  if (q.get('f')) FS.f = { ...emptyFilter(), forms: [q.get('f')] };
  if (q.get('t')) FS.f = { ...emptyFilter(), topics: [q.get('t')] };
  if (q.get('r')) FS.f = { ...emptyFilter(), regions: [q.get('r')] };
  const fresh = q.get('new') === '1';
  let page = 1, sugOpen = false;
  const view = () => store.get().view;

  // 검색어에서 조건을 읽어 낸다(저장하지 않는 임시 조건)
  function effective() {
    const f = JSON.parse(JSON.stringify(FS.f));
    const p = f.q ? parseQuery(f.q) : null;
    if (p && p.hints.length) {
      f.forms = [...new Set([...f.forms, ...p.forms])]; f.topics = [...new Set([...f.topics, ...p.topics])]; f.regions = [...new Set([...f.regions, ...p.regions])];
      if (p.when) f.when = p.when;
      f.q = p.rest;
    }
    return { f, p };
  }
  function results() {
    const { f, p } = effective();
    let list = filterEvents(f);
    if (f.when === 'upcoming' || f.when === 'd30' || f.when === 'month' || f.when === 'next') list = list.filter((e) => !isLong(e) || f.q || f.topics.length || f.forms.length);
    if (fresh) { const known = new Set(store.get().known); list = list.filter((e) => !known.has(e.id)); }
    return { list: sortEvents(list, FS.f.sort || 'start'), f, p };
  }

  function draw(keepFocus) {
    const { list, f, p } = results();
    const total = list.length, pages = Math.max(1, Math.ceil(total / PAGE)); page = Math.min(page, pages);
    const slice = list.slice((page - 1) * PAGE, page * PAGE);
    const sum = filterSummary(FS.f), n = filterCount({ ...FS.f, q: '' });
    root.innerHTML = `<div class="ph"><h1>행사 찾기</h1><span class="sp"></span><div class="seg" aria-label="보기 방식"><button type="button" class="${view() === 'card' ? 'on' : ''}" data-view="card" aria-label="카드로 보기">${icon('grid')}</button><button type="button" class="${view() === 'row' ? 'on' : ''}" data-view="row" aria-label="목록으로 보기">${icon('rows')}</button></div></div>
    <div style="position:relative"><div class="sin" style="height:48px">${icon('search')}<input id="q" type="search" value="${esc(FS.f.q)}" placeholder="예) 이번 달 서울 디자인 전시회, 코엑스, 푸드" autocomplete="off" aria-label="행사 검색" enterkeyhint="search"><button type="button" class="ib" data-clear aria-label="검색어 지우기" ${FS.f.q ? '' : 'hidden'}>${icon('x')}</button></div><div class="sug" id="sug" hidden></div></div>
    ${p && p.hints.length ? `<div class="nlq">${icon('bulb')} 이렇게 이해했어요 ${p.hints.map((x) => `<span class="tag my">${esc(x)}</span>`).join('')}${f.q ? `<span class="tag">글자 “${esc(f.q)}”</span>` : ''}</div>` : ''}
    <div class="tbar" style="margin-top:12px"><div class="chips" style="flex:1;min-width:0">${WHEN.map(([id, nm]) => `<button type="button" class="chip${FS.f.when === id ? ' on' : ''}" data-when="${id}">${nm}</button>`).join('')}</div>
     <button type="button" class="btn sm${n ? ' line' : ''}" data-filter>${icon('filter')}거르기${n ? ` ${n}` : ''}</button>
     <select class="inp" style="width:auto;min-height:36px;border-radius:999px;font-size:13px" data-sort aria-label="정렬">${SORTS.map(([id, nm]) => `<option value="${id}"${(FS.f.sort || 'start') === id ? ' selected' : ''}>${nm}</option>`).join('')}</select></div>
    ${sum.length ? `<div class="chips" aria-label="적용한 조건">${sum.map((x) => `<span class="tag my">${esc(x)}</span>`).join('')}<button type="button" class="chip" data-reset>모두 지우기</button></div>` : ''}
    ${fresh ? `<div class="notice" style="margin:8px 0">${icon('star')}<div>관심 분야에 새로 들어온 행사만 보여요. <button type="button" class="btn sm" data-seen>확인했어요</button></div></div>` : ''}
    <p class="muted small" style="margin:8px 0" aria-live="polite"><b>${total}</b>건${total > PAGE ? ` · ${page}/${pages}쪽` : ''}</p>
    ${total ? `<div class="cards${view() === 'row' ? ' rows' : ''}">${slice.map((e) => evCard(e, { row: view() === 'row' })).join('')}</div>${pager(pages)}` : none()}`;
    const inp = $('#q', root);
    if (keepFocus) { inp.focus(); inp.setSelectionRange(inp.value.length, inp.value.length); }
  }
  const pager = (pages) => {
    if (pages < 2) return '';
    const nums = [...new Set([1, page - 1, page, page + 1, pages])].filter((x) => x >= 1 && x <= pages).sort((a, b) => a - b);
    let out = '', prev = 0;
    for (const x of nums) { if (x - prev > 1) out += '<span class="muted">…</span>'; out += `<button type="button" class="chip${x === page ? ' on' : ''}" data-p="${x}" aria-label="${x}쪽"${x === page ? ' aria-current="page"' : ''}>${x}</button>`; prev = x; }
    return `<nav class="chips wrap" style="justify-content:center;margin-top:18px" aria-label="쪽 이동"><button type="button" class="chip" data-p="${page - 1}" ${page === 1 ? 'disabled' : ''}>이전</button>${out}<button type="button" class="chip" data-p="${page + 1}" ${page === pages ? 'disabled' : ''}>다음</button></nav>`;
  };
  function none() {
    const r = recommend(4).items;
    return `<div class="empty"><b>조건에 맞는 행사가 없어요</b>검색어를 줄이거나 조건을 풀어 보세요. 지난 행사까지 보려면 기간을 ‘지난 것 포함’으로 바꿔요.<br><button type="button" class="btn pri" data-reset>조건 모두 지우기</button></div>
     <div class="sec"><div class="hd"><h2>이런 분야는 어때요</h2></div><div class="chips wrap">${popularTerms(8).map((x) => `<button type="button" class="chip" data-term="${esc(x)}">${esc(x)}</button>`).join('')}</div></div>
     ${r.length ? `<div class="sec"><div class="hd"><h2>곧 열리는 인기 행사</h2></div><div class="cards">${r.map((x) => evCard(x.e)).join('')}</div></div>` : ''}`;
  }

  // 자동완성 상자
  function paintSug() {
    const box = $('#sug', root), v = $('#q', root).value.trim(), S = store.get();
    let html = '';
    if (v) html = suggest(v).map((x) => `<button type="button" data-sg="${esc(x.text)}" ${x.id ? `data-id="${x.id}"` : ''}><span class="tag">${x.kind}</span>${esc(x.text)}</button>`).join('');
    else html = (S.recent.length ? `<h4>최근 검색어</h4>${S.recent.slice(0, 5).map((r) => `<button type="button" data-sg="${esc(r)}">${icon('clock')}${esc(r)}</button>`).join('')}` : '') + `<h4>인기 검색어</h4>${popularTerms(6).map((r) => `<button type="button" data-sg="${esc(r)}">${icon('star')}${esc(r)}</button>`).join('')}`;
    box.innerHTML = html; box.hidden = !html;
  }
  draw();
  if (q.get('focus')) { const i = $('#q', root); i.focus(); paintSug(); }
  bindCards(root);
  let tmr = 0;
  root.addEventListener('input', (e) => {
    if (!e.target.matches('#q')) return;
    FS.f = { ...FS.f, q: e.target.value }; $('[data-clear]', root).hidden = !e.target.value; paintSug();
    clearTimeout(tmr); tmr = setTimeout(() => { page = 1; draw(true); paintSug(); }, 350);
  });
  root.addEventListener('focusin', (e) => { if (e.target.matches('#q')) paintSug(); });
  root.addEventListener('keydown', (e) => { if (e.target.matches('#q') && e.key === 'Enter') { rememberSearch(e.target.value); $('#sug', root).hidden = true; page = 1; draw(); } });
  root.addEventListener('click', (e) => {
    const sg = e.target.closest('[data-sg]');
    if (sg) { if (sg.dataset.id) { openEvent(sg.dataset.id); return; } FS.f = { ...FS.f, q: sg.dataset.sg }; rememberSearch(sg.dataset.sg); page = 1; draw(); return; }
    if (!e.target.closest('#sug') && !e.target.closest('#q')) { const s = $('#sug', root); if (s) s.hidden = true; }
    const w = e.target.closest('[data-when]'); if (w) { FS.f = { ...FS.f, when: w.dataset.when }; page = 1; draw(); return; }
    const v = e.target.closest('[data-view]'); if (v) { store.set({ view: v.dataset.view }); draw(); return; }
    const p = e.target.closest('[data-p]'); if (p && !p.disabled) { page = +p.dataset.p; draw(); window.scrollTo({ top: 0 }); return; }
    const tm = e.target.closest('[data-term]'); if (tm) { FS.f = { ...FS.f, q: tm.dataset.term }; rememberSearch(tm.dataset.term); page = 1; draw(); return; }
    if (e.target.closest('[data-clear]')) { FS.f = { ...FS.f, q: '' }; page = 1; draw(true); return; }
    if (e.target.closest('[data-reset]')) { FS.f = { ...emptyFilter(), sort: FS.f.sort }; page = 1; draw(); return; }
    if (e.target.closest('[data-seen]')) { acknowledgeNew(); location.hash = '#/explore'; return; }
    if (e.target.closest('[data-filter]')) openFilter(FS.f, (f) => { FS.f = { ...f, q: FS.f.q }; page = 1; draw(); });
  });
  root.addEventListener('change', (e) => { if (e.target.matches('[data-sort]')) { FS.f = { ...FS.f, sort: e.target.value }; page = 1; draw(); } });
}
