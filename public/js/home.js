import { $, $$, esc, icon, chips } from './ui.js';
import { DB, store, today, status, filterEvents, emptyFilter, recommend, diff, addDays, md, DOW, dow, fmtDate, toggleSave } from './data.js';
import { evCard, bindCards, FS } from './parts.js';
import { donut } from './charts.js';

export function home(root) {
  const t = today(), ym = t.slice(0, 7);
  const ev = DB.events;
  const live = ev.filter((e) => status(e, t) === 'live');
  const week = ev.filter((e) => e.start > t && e.start <= addDays(t, 7));
  const month = ev.filter((e) => e.start.slice(0, 7) === ym || (e.start < ym + '-01' && e.end >= ym + '-01'));
  const next30 = ev.filter((e) => e.end >= t && e.start <= addDays(t, 30));
  const soon = ev.filter((e) => e.start > t && e.start <= addDays(t, 21)).slice(0, 8);
  const rec = recommend(8);
  const I = store.get().interests;

  const byForm = DB.tax.forms.map((f) => ({ t: f.name, v: next30.filter((e) => e.form === f.id).length, c: `var(--f-${f.id})` })).filter((x) => x.v);
  const topTopics = DB.tax.topics.map((x) => ({ ...x, n: next30.filter((e) => e.topics.includes(x.id)).length })).filter((x) => x.n).sort((a, b) => b.n - a.n).slice(0, 8);
  const topRegions = DB.tax.regions.map((r) => ({ id: r, name: r, n: next30.filter((e) => e.region === r).length })).filter((x) => x.n).sort((a, b) => b.n - a.n);

  const go = (patch) => { FS.f = { ...emptyFilter(), ...patch }; };
  root.innerHTML = `<h1>${esc(fmtDate(t))}</h1><p class="lead">박람회 · 전시회 · 학술 · 축제를 한곳에서 — 지금 ${next30.length}건이 앞으로 30일 안에 열려요.</p>
  <div class="grid g4" style="margin-bottom:6px">
   <button class="tile hot" data-go="live"><b>${live.length}</b><span>지금 진행 중</span></button>
   <button class="tile" data-go="week"><b>${week.length}</b><span>이번 주 시작</span></button>
   <button class="tile" data-go="month"><b>${month.length}</b><span>이번 달 행사</span></button>
   <button class="tile" data-go="saved"><b>${store.get().saved.filter((id) => DB.byId.get(id) && DB.byId.get(id).end >= t).length}</b><span>내 일정(예정)</span></button></div>

  <div class="sec"><div class="hd"><h2>${rec.personal ? '나에게 맞는 행사' : '지금 눈여겨볼 행사'}</h2><a class="more" href="#/mine?tab=interest">${rec.personal ? '관심 바꾸기' : '관심 분야 고르기'}</a></div>
   ${rec.personal ? '' : `<p class="lead" style="margin-top:-4px">관심 분야·지역을 고르면 맞춰 드려요. 아직은 여러 곳에서 소개된 행사 순으로 보여 드려요.</p>`}
   ${rec.items.length ? `<div class="hscroll" id="rec">${rec.items.map((o) => evCard(o.e, { why: o.why.join(' · ') })).join('')}</div>` : '<div class="empty"><b>추천할 행사가 아직 없어요</b></div>'}</div>

  ${live.length ? `<div class="sec"><div class="hd"><h2>지금 진행 중</h2><a class="more" data-go="live" href="#/explore">모두 보기</a></div><div class="hscroll" id="live">${live.sort((a, b) => a.end.localeCompare(b.end)).slice(0, 12).map((e) => evCard(e)).join('')}</div></div>` : ''}

  <div class="sec"><div class="hd"><h2>곧 시작해요</h2><span class="muted small">3주 안</span><a class="more" href="#/calendar">달력으로 보기</a></div>
   ${soon.length ? `<div class="list two" id="soon">${soon.map((e) => evCard(e)).join('')}</div>` : '<div class="empty"><b>3주 안에 시작하는 행사가 없어요</b></div>'}</div>

  <div class="sec"><div class="hd"><h2>앞으로 30일 한눈에</h2></div><div class="grid gm2" style="grid-template-columns:1fr">
   <div class="card"><b class="small muted">형식별</b><div style="margin-top:8px">${donut(byForm, { center: String(next30.length) })}</div></div></div>
   <div class="card" style="margin-top:10px"><b class="small muted">분야별 (눌러서 보기)</b><div class="chips wrap" style="margin-top:8px">${topTopics.map((x) => `<button class="chip" data-topic="${x.id}"><span aria-hidden="true">${x.emoji}</span>${esc(x.name)}<i>${x.n}</i></button>`).join('')}</div>
   <b class="small muted" style="display:block;margin-top:10px">지역별</b><div class="chips" style="margin-top:6px">${topRegions.map((x) => `<button class="chip" data-region="${esc(x.id)}">${esc(x.name)}<i>${x.n}</i></button>`).join('')}</div></div></div>

  <div class="sec"><div class="hd"><h2>어떤 행사가 있을까요?</h2><a class="more" href="#/types">유형 가이드</a></div>
   <div class="chips">${DB.tax.forms.map((f) => `<button class="chip" data-form="${f.id}"><span aria-hidden="true">${f.emoji}</span>${esc(f.name)}</button>`).join('')}</div></div>
  <p class="note">원천 ${DB.sources ? DB.sources.sources.length : 0}곳에서 모아 같은 행사는 하나로 합쳤어요 · 갱신 ${DB.updated ? esc(new Date(DB.updated).toLocaleString('ko-KR', { timeZone: 'Asia/Seoul' })) : '-'} · <a href="#/about">출처와 안내</a></p>`;

  bindCards(root, { onSave: () => {} });
  root.addEventListener('click', (e) => {
    const g = e.target.closest('[data-go]'), tp = e.target.closest('[data-topic]'), rg = e.target.closest('[data-region]'), fm = e.target.closest('[data-form]');
    if (g) {
      e.preventDefault();
      const k = g.dataset.go;
      if (k === 'saved') { location.hash = '#/mine'; return; }
      go(k === 'live' ? { when: 'today' } : { when: k });
      location.hash = '#/explore';
    } else if (tp) { go({ topics: [tp.dataset.topic], when: 'd30' }); location.hash = '#/explore'; }
    else if (rg) { go({ regions: [rg.dataset.region], when: 'd30' }); location.hash = '#/explore'; }
    else if (fm) { go({ forms: [fm.dataset.form] }); location.hash = '#/explore'; }
  });
}
