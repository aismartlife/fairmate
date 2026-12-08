// 내 일정 — 모아 보기(담은 행사 · 내가 만든 일정 · 구글 캘린더) · 관심 · 참여 예정 · 참여 완료 · 참여 취소
import { esc, icon, $, toast, ask, download } from './ui.js';
import { DB, store, today, addDays, fmtDate, md, mineList, mineOf, MINE_LABEL, toIcs, status, diff } from './data.js';
import { evCard, bindCards, openEvent, openPersonal, putMine, fc } from './parts.js';
import { me, login } from './account.js';
import { gather, loadGoogle, clashes, LEVEL, feed, syncUp } from './agenda.js';

const TABS = [['agenda', '내 캘린더'], ['saved', '관심'], ['going', '참여 예정'], ['done', '참여 완료'], ['skip', '참여 취소']];
let TAB = 'agenda';

export function mine(root, q) {
  if (q.get('tab') && TABS.some((t) => t[0] === q.get('tab'))) TAB = q.get('tab');
  const t = today();
  let past = false, g = [], gKey = '';
  const counts = () => ({ agenda: '', saved: store.get().saved.length, going: mineList(['going']).length, done: mineList(['done']).length, skip: mineList(['skip']).length });

  const loadG = async () => {
    const a = past ? addDays(t, -60) : t, b = addDays(t, 120), key = `${a}|${b}`;
    if (!me.calendar || !store.get().cal.on || key === gKey) return;
    gKey = key; g = await loadGoogle(a, b); if (root.isConnected) draw();
  };
  const linkBox = () => me.calendar && store.get().cal.on ? `<div class="notice ok">${icon('check')}<div>구글 캘린더에 이어져 있어요. 담은 행사는 내 캘린더에도 들어가요. <a href="#/settings">설정</a></div></div>`
    : me.user ? `<div class="notice">${icon('info')}<div>구글 캘린더 연동이 꺼져 있어요. <a href="#/settings">설정에서 켜기</a></div></div>`
    : `<div class="notice">${icon('user')}<div>로그인하면 담은 행사가 구글 캘린더에 들어가고, 내 구글 일정도 함께 볼 수 있어요. <button type="button" class="btn sm pri" data-login>구글로 로그인</button></div></div>`;
  const dateKey = (items) => [...new Set(items.flatMap((x) => { const out = []; for (let d = x.start < (past ? addDays(t, -60) : t) ? (past ? addDays(t, -60) : t) : x.start; d <= x.end && out.length < 40; d = addDays(d, 1)) out.push(d); return out; }))].sort();

  function agenda() {
    const from = past ? addDays(t, -60) : t, items = gather(from, addDays(t, 120), { only: true, g });
    const cl = clashes(items).filter((c) => c.level !== 'day');
    if (!items.length) return `<div class="empty"><b>담은 일정이 없어요</b>행사를 내 캘린더에 담거나 직접 일정을 추가해 보세요.<br><a class="btn pri" href="#/explore">행사 찾기</a> <button type="button" class="btn" data-addp>${icon('plus')}일정 추가</button></div>`;
    const seen = new Set();
    return `${cl.length ? `<div class="notice" style="margin-bottom:12px">${icon('info')}<div><b>겹치는 일정 ${cl.length}건</b>${cl.slice(0, 4).map((c) => `<div>${esc(LEVEL[c.level][0])} · ${esc(c.a.title)} ↔ ${esc(c.b.title)}</div>`).join('')}</div></div>` : ''}
    <div class="agenda">${dateKey(items).map((d) => { const its = items.filter((x) => x.start <= d && x.end >= d); return `<div class="dh">${fmtDate(d)} <small>${d === t ? '오늘' : d < t ? '지난 일정' : diff(t, d) + '일 뒤'}</small></div>${its.map((x) => { if (seen.has(x.key)) return ''; seen.add(x.key); return x.k === 'fair' ? `<div class="list" style="margin-bottom:8px">${evCard(x.e, { row: true })}</div>` : `<button type="button" class="gi${x.k === 'me' ? ' me' : ''}" data-k="${esc(x.key)}"><span><b>${esc(x.title)}</b><small>${x.k === 'g' ? '구글 캘린더' : '내가 만든 일정'}${x.time ? ` · ${esc(x.time)}` : ''}${x.start !== x.end ? ` · ${md(x.start)}~${md(x.end)}` : ''}</small></span></button>`; }).join('')}`; }).join('')}</div>
    <p class="note"><button type="button" class="chip" data-past>${past ? '지난 일정 숨기기' : '지난 60일 일정도 보기'}</button></p>`;
  }
  function statusList(st) {
    const list = mineList([st]).sort((a, b) => a.e.start.localeCompare(b.e.start));
    if (!list.length) return `<div class="empty"><b>${MINE_LABEL[st]} 행사가 없어요</b>행사 상세에서 상태를 바꿀 수 있어요.<br><a class="btn pri" href="#/explore">행사 찾기</a></div>`;
    return `<div class="cards">${list.map(({ e }) => evCard(e)).join('')}</div>`;
  }
  function savedList() {
    const list = store.get().saved.map((id) => DB.byId.get(id)).filter(Boolean).sort((a, b) => a.start.localeCompare(b.start));
    if (!list.length) return '<div class="empty"><b>관심 행사가 없어요</b>카드의 하트를 눌러 담아 두면 여기서 모아 봐요. 관심 행사는 일정에 넣지 않고 모아 두는 용도예요.<br><a class="btn pri" href="#/explore">행사 찾기</a></div>';
    return `<div class="cards">${list.map((e) => evCard(e)).join('')}</div>`;
  }
  function draw() {
    const c = counts();
    root.innerHTML = `<div class="ph"><h1>내 일정</h1><span class="sp"></span><button type="button" class="btn sm" data-ics>${icon('down')}캘린더 파일</button><button type="button" class="btn sm pri" data-addp>${icon('plus')}일정 추가</button></div>
    ${linkBox()}
    ${feed.err ? `<div class="notice bad" style="margin-top:8px">${icon('info')}<div>구글 캘린더를 읽지 못했어요 — ${esc(feed.err)} <a href="#/settings">설정</a></div></div>` : ''}
    <div class="chips" style="margin-top:12px" role="tablist">${TABS.map(([id, n]) => `<button type="button" class="chip${TAB === id ? ' on' : ''}" data-tab="${id}" role="tab" aria-selected="${TAB === id}">${n}${c[id] !== '' ? `<i>${c[id]}</i>` : ''}</button>`).join('')}</div>
    <div style="margin-top:10px">${TAB === 'agenda' ? agenda() : TAB === 'saved' ? savedList() : statusList(TAB)}</div>`;
  }
  draw(); loadG();
  bindCards(root, { onSave: () => { if (TAB === 'saved') draw(); } });
  const unsub = store.on(() => { if (!root.isConnected) unsub(); else draw(); });
  root.addEventListener('click', async (e) => {
    const tb = e.target.closest('[data-tab]'); if (tb) { TAB = tb.dataset.tab; draw(); return; }
    if (e.target.closest('[data-login]')) { login('#/mine'); return; }
    if (e.target.closest('[data-past]')) { past = !past; gKey = ''; draw(); loadG(); return; }
    if (e.target.closest('[data-addp]')) { openPersonal({}, { onDone: () => { gKey = ''; draw(); loadG(); } }); return; }
    if (e.target.closest('[data-ics]')) { const list = [...mineList(['going', 'done']).map((x) => x.e)]; if (!list.length) { toast('내보낼 담은 행사가 없어요'); return; } download('fairmate-my.ics', toIcs(list, 'FairMate 내 일정'), 'text/calendar'); return; }
    const k = e.target.closest('[data-k]'); if (k) { const x = gather(past ? addDays(t, -60) : t, addDays(t, 120), { only: true, g }).find((y) => y.key === k.dataset.k); if (x && x.k === 'me') openPersonal(x.p, { onDone: () => { gKey = ''; draw(); loadG(); } }); else if (x && x.g && x.g.link) window.open(x.g.link, '_blank', 'noopener'); }
  });
}
