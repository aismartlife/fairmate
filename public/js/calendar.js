import { $, esc, icon } from './ui.js';
import { DB, today, status, filterEvents, addMonth, monthStart, monthEnd, dow, DOW, diff, addDays, md, fmtDate, filterCount, isLong } from './data.js';
import { evCard, bindCards, openFilter, filterSummary, FS, fc } from './parts.js';
import { overlay } from './ui.js';

const view = { mode: 'grid', ym: '' };
const monthTitle = (ym) => `${ym.slice(0, 4)}년 ${+ym.slice(5)}월`;

export function calendar(root, q) {
  if (q.get('m')) view.ym = q.get('m');
  if (!view.ym) view.ym = today().slice(0, 7);
  const f = { ...FS.f, when: 'all', ended: true };
  const t = today();
  const draw = () => {
    const ym = view.ym, a = monthStart(ym), b = monthEnd(ym);
    const list = filterEvents({ ...FS.f, when: 'all', ended: true }, DB.events, t).filter((e) => e.end >= a && e.start <= b);
    const timed = view.mode === 'list' ? list : list.filter((e) => !isLong(e));
    const longN = list.length - timed.length;
    const n = filterCount(FS.f);
    root.innerHTML = `<div class="cal-hd"><button class="ib" data-nav="-1" aria-label="이전 달">${icon('left')}</button><h2>${monthTitle(ym)}</h2><button class="ib" data-nav="1" aria-label="다음 달">${icon('right')}</button><button class="btn sm" data-today>오늘</button><span style="flex:1"></span><button class="btn sm${n ? ' pri' : ''}" data-filter>${icon('filter')}거르기${n ? ` ${n}` : ''}</button></div>
    <div style="display:flex;gap:8px;align-items:center;margin-bottom:10px;flex-wrap:wrap"><div class="seg" role="tablist">${[['grid', '달력'], ['gantt', '타임라인'], ['list', '목록']].map(([id, nm]) => `<button class="${view.mode === id ? 'on' : ''}" data-mode="${id}" role="tab" aria-selected="${view.mode === id}">${nm}</button>`).join('')}</div><span class="muted small">${timed.length}건${longN ? ` · 상시·장기 ${longN}건은 목록에서` : ''}</span></div>
    ${n ? `<div class="chips" style="margin-bottom:6px">${filterSummary(FS.f).map((x) => `<span class="chip on">${esc(x)}</span>`).join('')}<button class="chip" data-clear>모두 해제</button></div>` : ''}
    <div id="body">${view.mode === 'grid' ? grid(timed, ym, t) : view.mode === 'gantt' ? gantt(timed, ym, t) : agenda(list, t)}</div>
    <p class="note">${timed.length ? '날짜를 누르면 그날 열리는 행사를 볼 수 있어요.' : '이 달에 모인 행사가 없어요.'}</p>`;
  };
  draw();
  bindCards(root);
  root.addEventListener('click', (e) => {
    const nav = e.target.closest('[data-nav]'), md2 = e.target.closest('[data-mode]'), dd = e.target.closest('[data-day]');
    if (nav) { view.ym = addMonth(view.ym, +nav.dataset.nav); draw(); }
    else if (e.target.closest('[data-today]')) { view.ym = today().slice(0, 7); draw(); }
    else if (md2) { view.mode = md2.dataset.mode; draw(); }
    else if (e.target.closest('[data-filter]')) openFilter(FS.f, (nf) => { FS.f = nf; draw(); }, { showWhen: false });
    else if (e.target.closest('[data-clear]')) { FS.f = { ...FS.f, forms: [], topics: [], regions: [], aud: '', online: false, q: '' }; draw(); }
    else if (dd) {
      const day = dd.dataset.day;
      const items = filterEvents({ ...FS.f, when: 'all', ended: true }, DB.events, t).filter((x) => x.start <= day && x.end >= day);
      const l = overlay({ title: fmtDate(day), body: items.length ? `<div class="list">${items.map((x) => evCard(x)).join('')}</div>` : '<div class="empty"><b>이 날 열리는 행사가 없어요</b></div>' });
      bindCards(l.body);
    }
  });
}

function grid(list, ym, t) {
  const first = monthStart(ym), startDow = dow(first), last = monthEnd(ym);
  const cells = []; let d = addDays(first, -startDow);
  while (d <= last || cells.length % 7) { cells.push(d); d = addDays(d, 1); if (cells.length > 42) break; }
  const max = Math.max(1, ...cells.map((c) => list.filter((e) => e.start <= c && e.end >= c).length));
  return `<div class="mgrid">${DOW.map((x) => `<div class="dow">${x}</div>`).join('')}${cells.map((c) => {
    const items = list.filter((e) => e.start <= c && e.end >= c);
    const out = c.slice(0, 7) !== ym;
    return `<button class="day${out ? ' out' : ''}${c === t ? ' today' : ''}" data-day="${c}" aria-label="${esc(fmtDate(c))} ${items.length}건"><span class="heat" style="--h:${out ? 0 : (items.length / max * 0.16).toFixed(3)}"></span><span class="n">${+c.slice(8)}</span>${items.length ? `<span class="cnt">${items.length}</span>` : ''}${items.slice(0, 3).map((e) => `<span class="bar" style="--fc:${fc(e)}"></span><span class="ti" style="--fc:${fc(e)}">${esc(e.title)}</span>`).join('')}</button>`;
  }).join('')}</div>`;
}

function gantt(list, ym, t) {
  const a = monthStart(ym), b = monthEnd(ym), days = diff(a, b) + 1;
  const rows = list.slice().sort((x, y) => x.start.localeCompare(y.start) || y.end.localeCompare(x.end)).slice(0, 60);
  if (!rows.length) return '<div class="empty"><b>이 달에 모인 행사가 없어요</b></div>';
  const head = Array.from({ length: days }, (_, i) => { const d = addDays(a, i); const w = dow(d); return `<span class="${w === 0 || w === 6 ? 'we' : ''}${d === t ? ' td' : ''}">${i + 1}</span>`; }).join('');
  return `<div class="gantt" style="--days:${days}"><div class="gh">${head}</div>${rows.map((e) => { const s = Math.max(0, diff(a, e.start)), en = Math.min(days - 1, diff(a, e.end)); return `<div class="gr"><button class="bar" data-ev="${e.id}" style="grid-column:${s + 1}/${en + 2};--fc:${fc(e)}" title="${esc(e.title)}">${esc(e.title)}</button></div>`; }).join('')}</div>${list.length > 60 ? `<p class="note">앞의 60건만 그렸어요. 거르기로 줄여 보세요.</p>` : ''}`;
}

function agenda(list, t) {
  if (!list.length) return '<div class="empty"><b>이 달에 모인 행사가 없어요</b></div>';
  const groups = new Map();
  for (const e of list.slice().sort((x, y) => x.start.localeCompare(y.start))) { const k = e.start < monthStart(view.ym) ? monthStart(view.ym) : e.start; if (!groups.has(k)) groups.set(k, []); groups.get(k).push(e); }
  return `<div class="agenda">${[...groups].map(([d, es]) => `<div class="dh">${esc(fmtDate(d))}${d === t ? '<small>오늘</small>' : ''}<small>${es.length}건</small></div><div class="list two">${es.map((e) => evCard(e)).join('')}</div>`).join('')}</div>`;
}
