// 달력 — 월 · 주 · 일 · 타임라인 · 목록. 행사(형식 색)에 담은 것 · 내가 만든 일정 · 구글 캘린더 일정을 함께 얹고, '내 일정만'으로 내 것만 볼 수 있다.
import { esc, icon, $, $$, overlay, toast } from './ui.js';
import { DB, store, today, addDays, addMonth, monthStart, monthEnd, dow, DOW, diff, fmtDate, md, mineOf, isLong, status } from './data.js';
import { evCard, bindCards, fillWhy, fc, openEvent, openPersonal, putMine } from './parts.js';
import { AI } from './daily.js';
import { me } from './account.js';
import { gather, loadGoogle, feed, clashes, LEVEL } from './agenda.js';

const CS = { view: 'month', d: '', sel: '', only: false, forms: [], all: false };
const VIEWS = [['month', '월'], ['week', '주'], ['day', '일'], ['gantt', '타임라인'], ['list', '목록']];
const weekStart = (d) => addDays(d, -dow(d));

function span(view, d) {
  if (view === 'month') { const s = weekStart(monthStart(d.slice(0, 7))); return [s, addDays(s, 41)]; }
  if (view === 'week') { const s = weekStart(d); return [s, addDays(s, 6)]; }
  if (view === 'day') return [d, d];
  const ym = d.slice(0, 7); return [monthStart(ym), monthEnd(ym)];
}
const colorOf = (x) => (x.k === 'fair' ? fc(x.e) : x.k === 'g' ? '#4285f4' : 'var(--pri)');
const cls = (x) => (x.k === 'g' ? ' g' : x.k === 'me' ? ' me' : x.st === 'going' || x.st === 'done' ? ' me' : '');
const label = (x) => `${x.deadline ? '⏰ 마감 ' : ''}${x.k === 'fair' && (x.st === 'going' || x.st === 'done') ? '✓ ' : ''}${x.time ? `${x.time.slice(0, 5)} ` : ''}${x.title}`;

export function calendar(root, q) {
  const t = today();
  if (q.get('d')) { CS.d = q.get('d'); CS.sel = q.get('d'); if (CS.view === 'list' || CS.view === 'gantt') CS.view = 'month'; }
  if (q.get('only')) CS.only = q.get('only') === '1';
  if (q.get('view') && VIEWS.some((v) => v[0] === q.get('view'))) CS.view = q.get('view');
  if (!CS.d) CS.d = t;
  let g = [], gKey = '';

  const data = () => {
    const [a, b] = span(CS.view, CS.d);
    let pool = DB.events;
    if (CS.forms.length) pool = pool.filter((e) => CS.forms.includes(e.form));
    return { a, b, items: gather(a, b, { only: CS.only, g, all: pool, lean: !CS.forms.length && !CS.only }) };
  };
  const loadG = async () => {
    if (!me.calendar || !store.get().cal.on) { g = []; return; }
    const [a, b] = span(CS.view, CS.d), key = `${a}|${b}`;
    if (key === gKey) return;
    gKey = key;
    g = await loadGoogle(a, b);
    if (root.isConnected) draw();
  };

  const title = () => {
    if (CS.view === 'month' || CS.view === 'gantt' || CS.view === 'list') return `${CS.d.slice(0, 4)}년 ${+CS.d.slice(5, 7)}월`;
    if (CS.view === 'week') { const [a, b] = span('week', CS.d); return `${md(a)} ~ ${md(b)}`; }
    return fmtDate(CS.d);
  };
  const step = (n) => {
    if (CS.view === 'week') CS.d = addDays(CS.d, 7 * n);
    else if (CS.view === 'day') CS.d = addDays(CS.d, n);
    else CS.d = `${addMonth(CS.d.slice(0, 7), n)}-01`;
    CS.sel = ''; gKey = ''; draw(); loadG();
  };
  const chipHtml = (x, n = 3) => `<span class="pl${cls(x)}" style="--fc:${colorOf(x)}" title="${esc(x.title)}">${esc(label(x))}</span>`;

  // 한 칸에 셋만 보이니 내 것 → 눈여겨볼 행사로 고른 차례 → 짧은 행사 → 마감 표시 → 긴 행사 순. 일정 확인이 필요한 행사는 맨 뒤
  const low = (x) => (x.k === 'fair' && x.e.chk ? 1 : 0);
  const rank = (x) => (x.k === 'fair' && AI.rank.has(x.e.id) ? AI.rank.get(x.e.id) : 99);
  const prio = (x, y) => own(x) - own(y) || low(x) - low(y) || rank(x) - rank(y) || (x.deadline ? 1 : 0) - (y.deadline ? 1 : 0) || diff(x.start, x.end) - diff(y.start, y.end);
  const own = (x) => (x.k === 'fair' && !x.st ? 1 : 0);
  const dayItems = (items, d) => items.filter((x) => x.start <= d && x.end >= d);
  function monthHtml(items) {
    const [a] = span('month', CS.d), ym = CS.d.slice(0, 7), cells = [];
    for (let i = 0; i < 42; i++) {
      const d = addDays(a, i), its = dayItems(items, d).sort(prio), more = its.length - 3;
      cells.push(`<button type="button" class="day${d.slice(0, 7) !== ym ? ' out' : ''}${d === t ? ' today' : ''}${d === CS.sel ? ' sel' : ''}" data-d="${d}" aria-label="${fmtDate(d)} 일정 ${its.length}건"><span class="n">${+d.slice(8)}</span>
        ${its.slice(0, 3).map((x) => chipHtml(x)).join('')}${more > 0 ? `<span class="more">+${more}건</span>` : ''}
        <span class="dts">${its.slice(0, 5).map((x) => `<i class="${x.k === 'g' ? 'g' : cls(x).trim()}" style="--fc:${colorOf(x)}"></i>`).join('')}</span></button>`);
    }
    return `<div class="mgrid" role="grid" aria-label="${title()}">${DOW.map((d) => `<div class="dow" role="columnheader">${d}</div>`).join('')}${cells.join('')}</div>`;
  }
  function weekHtml(items) {
    const [a] = span('week', CS.d);
    return `<div class="wk">${Array.from({ length: 7 }, (_, i) => { const d = addDays(a, i), its = dayItems(items, d); return `<div class="col${d === t ? ' today' : ''}"><h4>${md(d)} (${DOW[dow(d)]})</h4><div class="it">${its.length ? its.map((x) => `<button type="button" class="pl${cls(x)}" style="--fc:${colorOf(x)}" data-k="${esc(x.key)}">${esc(label(x))}</button>`).join('') : '<span class="muted small">일정 없음</span>'}</div></div>`; }).join('')}</div>`;
  }
  function listHtml(items) {
    if (!items.length) return emptyBox();
    const days = [...new Set(items.flatMap((x) => { const out = []; for (let d = x.start < span(CS.view, CS.d)[0] ? span(CS.view, CS.d)[0] : x.start; d <= x.end && out.length < 62 && d <= span(CS.view, CS.d)[1]; d = addDays(d, 1)) out.push(d); return out; }))].sort();
    const first = new Set();
    return `<div class="agenda">${days.map((d) => { const its = dayItems(items, d); return `<div class="dh">${fmtDate(d)} <small>${d === t ? '오늘' : its.length + '건'}</small></div>${its.map((x) => { if (x.k === 'fair' && first.has(x.key)) return `<button type="button" class="gi" data-k="${esc(x.key)}" style="border-left-color:${colorOf(x)}"><span><b>${esc(x.title)}</b><small>계속</small></span></button>`; first.add(x.key); return rowHtml(x); }).join('')}`; }).join('')}</div>`;
  }
  const rowHtml = (x) => x.k === 'fair' ? `<div class="list" style="margin-bottom:8px">${evCard(x.e, { row: true })}</div>` : `<button type="button" class="gi${x.k === 'me' ? ' me' : ''}" data-k="${esc(x.key)}"><span><b>${esc(x.title)}</b><small>${x.k === 'g' ? '구글 캘린더' : '내 일정'}${x.time ? ` · ${esc(x.time)}` : ''}${x.start !== x.end ? ` · ${md(x.start)}~${md(x.end)}` : ''}</small></span></button>`;
  function ganttHtml(items) {
    const [a, b] = span('gantt', CS.d), n = diff(a, b) + 1;
    const rows = items.filter((x) => x.k === 'fair' || CS.only || true).sort((x, y) => x.start.localeCompare(y.start)).slice(0, 60);
    if (!rows.length) return emptyBox();
    const head = Array.from({ length: n }, (_, i) => { const d = addDays(a, i), w = dow(d); return `<span class="${w === 0 || w === 6 ? 'we' : ''}${d === t ? ' td' : ''}">${+d.slice(8)}</span>`; }).join('');
    return `<div class="gantt" style="--days:${n}"><div class="gh">${head}</div>${rows.map((x) => { const s = Math.max(0, diff(a, x.start)), e = Math.min(n - 1, diff(a, x.end)); return `<div class="gr"><button type="button" class="bar" data-k="${esc(x.key)}" style="grid-column:${s + 1}/${e + 2};--fc:${colorOf(x)};${x.k === 'g' ? 'background:#4285f4;' : x.k === 'me' ? 'background:var(--pri);' : ''}">${esc(label(x))}</button></div>`; }).join('')}</div>${items.length > 60 ? '<p class="note">많아서 앞의 60건만 보여요. 거르기로 줄여 보세요.</p>' : ''}`;
  }
  const emptyBox = () => `<div class="empty"><b>${CS.only ? '이 기간에 담은 일정이 없어요' : '이 기간에 행사가 없어요'}</b>${CS.only ? '행사를 담거나 일정을 추가해 보세요.' : '다른 기간이나 형식을 골라 보세요.'}<br><a class="btn pri" href="#/explore">행사 찾기</a></div>`;

  function selPanel(items) {
    if (!CS.sel) return '';
    const its = dayItems(items, CS.sel).sort(prio), cl = clashes(its.filter((x) => own(x) === 0)), show = CS.all ? its : its.slice(0, 10);
    return `<aside class="card dayp" aria-live="polite"><div style="display:flex;align-items:center;gap:8px"><h3>${fmtDate(CS.sel)}</h3><span class="sp" style="flex:1"></span><button type="button" class="btn sm pri" data-addp="${CS.sel}">${icon('plus')}일정 추가</button></div>
      ${cl.length ? `<div class="notice" style="margin:8px 0">${icon('info')}<div>${cl.slice(0, 3).map((c) => `<div><b>${esc(LEVEL[c.level][0])}</b> · ${esc(c.a.title)} ↔ ${esc(c.b.title)}</div>`).join('')}</div></div>` : ''}
      <div style="margin-top:10px">${its.length ? show.map((x) => (x.k === 'fair' ? `<div style="margin-bottom:10px">${evCard(x.e, { row: true, pick: true })}<button type="button" class="btn sm ${x.st ? 'line' : 'pri'}" style="margin-top:6px;width:100%" data-put="${x.e.id}">${icon(x.st ? 'check' : 'calplus')}${x.st ? '내 캘린더에 담김 · 빼기' : '내 캘린더에 담기'}</button></div>` : rowHtml(x))).join('') + (its.length > show.length ? `<button type="button" class="btn sm" style="width:100%" data-all>나머지 ${its.length - show.length}건 더 보기</button>` : '') : '<p class="muted small">이 날 일정이 없어요.</p>'}</div></aside>`;
  }

  function draw() {
    const { items } = data();
    const fcount = CS.forms.length;
    root.innerHTML = `<div class="ph"><h1>달력</h1><span class="sp"></span><button type="button" class="btn sm pri" data-addp="${CS.sel || t}">${icon('plus')}일정 추가</button></div>
    <div class="cal-hd"><button type="button" class="ib w" data-st="-1" aria-label="이전">${icon('left')}</button><h2>${title()}</h2><button type="button" class="ib w" data-st="1" aria-label="다음">${icon('right')}</button><button type="button" class="btn sm" data-today>오늘</button><span class="sp" style="flex:1"></span>
     <div class="seg" role="tablist" aria-label="보기 방식">${VIEWS.map(([id, n]) => `<button type="button" class="${CS.view === id ? 'on' : ''}" data-v="${id}" role="tab" aria-selected="${CS.view === id}">${n}</button>`).join('')}</div></div>
    <div class="tbar"><button type="button" class="chip${CS.only ? ' on' : ''}" data-only aria-pressed="${CS.only}">${icon('heart')} 내 일정만 보기</button>
     ${me.calendar && store.get().cal.on ? `<span class="tag" style="background:#e8f0fe;color:#1a56c4">구글 캘린더 함께 표시</span>` : me.user ? '<a class="tag" href="#/settings">구글 캘린더 연동이 꺼져 있어요</a>' : '<button type="button" class="tag" data-login style="border:0;cursor:pointer">로그인하면 내 구글 일정도 함께 봐요</button>'}
     <span class="sp" style="flex:1"></span><span class="small muted" style="display:flex;gap:10px;align-items:center"><span><i class="cdots" style="display:inline-block;background:var(--f-fair);vertical-align:-1px"></i> 행사</span><span><i class="cdots" style="display:inline-block;background:var(--pri)"></i> 담은 행사 · 내 일정</span><span><i class="cdots" style="display:inline-block;background:#4285f4"></i> 구글</span></span></div>
    <div class="chips" aria-label="행사 형식으로 거르기">${DB.tax.forms.map((f) => `<button type="button" class="chip${CS.forms.includes(f.id) ? ' on' : ''}" data-f="${f.id}" aria-pressed="${CS.forms.includes(f.id)}" style="${CS.forms.includes(f.id) ? '' : `border-color:var(--f-${f.id})`}">${f.emoji} ${esc(f.name.split('·')[0])}</button>`).join('')}</div>
    ${feed.err ? `<div class="notice bad" style="margin:8px 0">${icon('info')}<div>구글 캘린더를 읽지 못했어요 — ${esc(feed.err)} ${feed.code === 'relink' || feed.code === 'scope' || feed.code === 'signin' ? '<a href="#/settings">설정에서 다시 연결</a>' : ''}</div></div>` : ''}
    <div class="cal-wrap${CS.sel && (CS.view === 'month') ? ' sel' : ''}" style="margin-top:10px"><div style="min-width:0">${CS.view === 'month' ? monthHtml(items) : CS.view === 'week' ? weekHtml(items) : CS.view === 'day' ? `<div class="agenda">${dayItems(items, CS.d).length ? dayItems(items, CS.d).map(rowHtml).join('') : emptyBox()}</div>` : CS.view === 'gantt' ? ganttHtml(items) : listHtml(items)}
     ${CS.only === false && !CS.forms.length ? '<p class="note">공모전은 접수 마감일에만 ⏰ 로 보여 주고, 45일을 넘게 이어지는 상시 · 장기 행사는 뺐어요. 위의 형식을 누르면 그 형식의 행사를 모두 볼 수 있어요.</p>' : ''}</div>
     ${CS.view === 'month' ? selPanel(items) : ''}</div>`;
    if (CS.view === 'month' && CS.sel && matchMedia('(max-width:1179px)').matches) { const p = $('.dayp', root); if (p) p.style.marginTop = '4px'; }
    fillWhy(root);
  }
  draw();
  loadG();
  bindCards(root);
  const byKey = (key) => data().items.find((x) => x.key === key);
  root.addEventListener('click', async (e) => {
    const st = e.target.closest('[data-st]'); if (st) { step(+st.dataset.st); return; }
    if (e.target.closest('[data-today]')) { CS.d = t; CS.sel = t; gKey = ''; draw(); loadG(); return; }
    const v = e.target.closest('[data-v]'); if (v) { CS.view = v.dataset.v; gKey = ''; draw(); loadG(); return; }
    if (e.target.closest('[data-only]')) { CS.only = !CS.only; draw(); return; }
    if (e.target.closest('[data-all]')) { CS.all = true; draw(); return; }
    if (e.target.closest('[data-login]')) { const { login } = await import('./account.js'); login('#/calendar'); return; }
    const f = e.target.closest('[data-f]'); if (f) { const id = f.dataset.f; CS.forms = CS.forms.includes(id) ? CS.forms.filter((x) => x !== id) : [...CS.forms, id]; draw(); return; }
    const ap = e.target.closest('[data-addp]'); if (ap) { openPersonal({ start: ap.dataset.addp }, { onDone: () => { gKey = ''; draw(); loadG(); } }); return; }
    const pu = e.target.closest('[data-put]'); if (pu) { e.stopPropagation(); const id = pu.dataset.put; pu.disabled = true; await putMine(id, mineOf(id) && mineOf(id) !== 'skip' ? '' : 'going'); draw(); return; }
    const k = e.target.closest('[data-k]');
    if (k) { const x = byKey(k.dataset.k); if (!x) return; if (x.k === 'fair') openEvent(x.e.id); else if (x.k === 'me') openPersonal(x.p, { onDone: () => { gKey = ''; draw(); loadG(); } }); else gOpen(x.g); return; }
    const d = e.target.closest('.day'); if (d && !e.target.closest('[data-ev]')) { CS.all = false; CS.sel = CS.sel === d.dataset.d ? '' : d.dataset.d; if (d.dataset.d.slice(0, 7) !== CS.d.slice(0, 7)) { CS.d = d.dataset.d; gKey = ''; loadG(); } draw(); }
  });
}

function gOpen(x) {
  overlay({ title: x.title, small: true, body: `<dl class="kv"><dt>날짜</dt><dd>${esc(fmtDate(x.start))}${x.start === x.end ? '' : ` ~ ${esc(fmtDate(x.end))}`}</dd>${x.time ? `<dt>시간</dt><dd>${esc(x.time)}</dd>` : ''}${x.place ? `<dt>장소</dt><dd>${esc(x.place)}</dd>` : ''}<dt>출처</dt><dd>구글 캘린더</dd></dl>`, foot: x.link ? `<a class="btn pri" href="${esc(x.link)}" target="_blank" rel="noopener noreferrer">${icon('ext')}구글 캘린더에서 열기</a>` : '' });
}
