// 전체 계획 — 내 참여 계획을 한눈에: 목표 · 월별 계획 · 타임라인 · 겹침 점검 · 메모. 개별 행사는 '내 일정'에서, 여기서는 전체를 본다.
import { esc, icon, $, toast } from './ui.js';
import { DB, store, today, addDays, addMonth, monthStart, monthEnd, diff, fmtDate, md, mineList, MINE_LABEL, mineOf } from './data.js';
import { bindCards, openEvent, putMine, fc } from './parts.js';
import { me } from './account.js';
import { gather, loadGoogle, clashes, LEVEL } from './agenda.js';

const SPANS = [['m3', '3개월'], ['m6', '6개월'], ['y', '올해']];
let SPAN = 'm3';

export function plan(root) {
  const t = today();
  let g = [], gKey = '';
  const range = () => (SPAN === 'y' ? [`${t.slice(0, 4)}-01-01`, `${t.slice(0, 4)}-12-31`] : [t, monthEnd(addMonth(t.slice(0, 7), SPAN === 'm3' ? 2 : 5))]);
  const loadG = async () => {
    const [a, b] = range(), key = `${a}|${b}`;
    if (!me.calendar || !store.get().cal.on || key === gKey) return;
    gKey = key; g = await loadGoogle(a, b); if (root.isConnected) draw();
  };
  function draw() {
    const [a, b] = range(), items = gather(a, b, { only: true, g }), fairs = items.filter((x) => x.k === 'fair');
    const cl = clashes(items), goals = store.get().goals;
    const months = []; for (let ym = a.slice(0, 7); ym <= b.slice(0, 7); ym = addMonth(ym, 1)) months.push(ym);
    const going = fairs.filter((x) => x.st === 'going').length, done = fairs.filter((x) => x.st === 'done').length;
    const memos = mineList(['going', 'done']).filter((x) => x.v.memo);
    root.innerHTML = `<div class="ph"><h1>전체 계획</h1><span class="sp"></span><div class="seg" role="tablist" aria-label="기간">${SPANS.map(([id, n]) => `<button type="button" class="${SPAN === id ? 'on' : ''}" data-span="${id}" role="tab" aria-selected="${SPAN === id}">${n}</button>`).join('')}</div></div>
    <p class="lead">${fmtDate(a)} ~ ${fmtDate(b)} · 담은 행사와 내 일정을 한 번에 점검해요.</p>
    <div class="stats"><div class="sc"><span class="ic0">${icon('calplus')}</span><span><b>${going}</b><span>참여 예정</span></span></div><div class="sc g"><span class="ic0">${icon('check')}</span><span><b>${done}</b><span>참여 완료</span></span></div><div class="sc y"><span class="ic0">${icon('info')}</span><span><b>${cl.filter((c) => c.level !== 'day').length}</b><span>겹치는 일정</span></span></div><div class="sc v"><span class="ic0">${icon('target')}</span><span><b>${goals.filter((x) => x.done).length}/${goals.length}</b><span>내 목표</span></span></div></div>

    <section class="sec"><div class="hd"><h2>내 목표 · 계획</h2></div><div class="card">
     <form data-goal style="display:flex;gap:8px"><input class="inp" name="g" maxlength="80" placeholder="예) 올해 안에 식품 박람회 2곳 가기" aria-label="목표 추가"><button class="btn pri" type="submit">${icon('plus')}추가</button></form>
     ${goals.length ? `<div style="margin-top:8px">${goals.map((x) => `<div class="row2"><button type="button" class="chk${x.done ? ' on' : ''}" data-gt="${x.id}" aria-pressed="${!!x.done}" style="border:0;padding:0;flex:1"><span class="bx">${icon('check')}</span><span class="t">${esc(x.text)}</span></button><button type="button" class="ib" data-gd="${x.id}" aria-label="목표 지우기">${icon('trash')}</button></div>`).join('')}</div>` : '<p class="note">목표를 적어 두고 체크하며 관리해요. 이 기기에 저장돼요.</p>'}</div></section>

    <section class="sec"><div class="hd"><h2>월별 참여 계획</h2></div><div class="grid g3">${months.map((ym) => { const its = fairs.filter((x) => x.start.slice(0, 7) <= ym && x.end.slice(0, 7) >= ym); const mm = its.length; return `<div class="card"><b>${+ym.slice(5)}월 <span class="muted small">${ym.slice(0, 4)}</span></b><div class="prog" style="margin:8px 0"><i style="width:${Math.min(100, mm * 25)}%"></i></div><div class="small muted">${mm ? `행사 ${mm}건` : '담은 행사가 없어요'}</div>${its.slice(0, 3).map((x) => `<button type="button" class="ti" data-open="${x.e.id}" style="--fc:${fc(x.e)}"><i></i><span><b>${esc(x.title)}</b><small>${md(x.start)}${x.start === x.end ? '' : `~${md(x.end)}`} · ${MINE_LABEL[x.st] || ''}</small></span></button>`).join('')}</div>`; }).join('')}</div></section>

    <section class="sec"><div class="hd"><h2>전체 일정 타임라인</h2></div>${items.length ? `<div class="card"><div class="tl">${items.slice(0, 40).map((x) => `<div class="it${x.end < t ? ' past' : ''}"><b>${esc(fmtDate(x.start))}${x.start === x.end ? '' : ` ~ ${esc(md(x.end))}`}</b> <span class="tag ${x.k === 'g' ? 'up' : x.k === 'me' ? 'my' : x.st || 'my'}">${x.k === 'g' ? '구글' : x.k === 'me' ? '내 일정' : MINE_LABEL[x.st] || '담은 행사'}</span><div>${x.k === 'fair' ? `<button type="button" class="btn sm" style="margin:4px 0" data-open="${x.e.id}">${esc(x.title)}</button>` : esc(x.title)}${x.time ? ` · ${esc(x.time)}` : ''}</div></div>`).join('')}</div></div>` : `<div class="empty"><b>이 기간에 담은 일정이 없어요</b>행사를 담으면 여기에 시간순으로 모여요.<br><a class="btn pri" href="#/explore">행사 찾기</a></div>`}</section>

    <section class="sec"><div class="hd"><h2>일정 겹침 점검</h2></div>${cl.length ? `<div class="card">${cl.slice(0, 20).map((c) => `<div class="row2"><span class="tag ${LEVEL[c.level][1]}">${esc(LEVEL[c.level][0])}</span><div><b>${esc(c.a.title)}</b> ↔ <b>${esc(c.b.title)}</b><small>${esc(fmtDate(c.a.start > c.b.start ? c.a.start : c.b.start))}</small></div></div>`).join('')}<p class="note">행사는 하루 종일이 아니라 며칠에 걸쳐 열려서, 기간이 겹쳐도 다른 날 가면 괜찮아요. 시간이 정해진 일정끼리 겹칠 때만 ‘시간이 겹쳐요’로 알려요.</p></div>` : '<div class="notice ok">' + icon('check') + '<div>겹치는 일정이 없어요.</div></div>'}</section>

    <section class="sec"><div class="hd"><h2>행사 메모</h2></div>${memos.length ? `<div class="card">${memos.map((x) => `<button type="button" class="ti" data-open="${x.e.id}" style="--fc:${fc(x.e)}"><i></i><span><b>${esc(x.e.title)}</b><small>${esc(x.v.memo)}</small></span></button>`).join('')}</div>` : '<p class="note">행사 상세에서 메모를 남기면 여기에 모여요.</p>'}</section>`;
  }
  draw(); loadG();
  const unsub = store.on(() => { if (!root.isConnected) unsub(); else draw(); });
  root.addEventListener('click', (e) => {
    const sp = e.target.closest('[data-span]'); if (sp) { SPAN = sp.dataset.span; gKey = ''; draw(); loadG(); return; }
    const o = e.target.closest('[data-open]'); if (o) { openEvent(o.dataset.open); return; }
    const gt = e.target.closest('[data-gt]'); if (gt) { store.set({ goals: store.get().goals.map((x) => (x.id === gt.dataset.gt ? { ...x, done: !x.done } : x)) }); return; }
    const gd = e.target.closest('[data-gd]'); if (gd) store.set({ goals: store.get().goals.filter((x) => x.id !== gd.dataset.gd) });
  });
  root.addEventListener('submit', (e) => {
    if (!e.target.matches('[data-goal]')) return;
    e.preventDefault();
    const v = e.target.g.value.trim(); if (!v) return;
    if (store.get().goals.length >= 30) { toast('목표는 30개까지 적을 수 있어요'); return; }
    store.set({ goals: [...store.get().goals, { id: `g${Date.now().toString(36)}`, text: v, done: false }] });
  });
}
