// 여러 화면이 같이 쓰는 조각 — 포스터 카드 · 내 캘린더에 담기 · 거르기 창 · 행사 상세 · 내 일정 편집
import { $, $$, esc, h, icon, overlay, toast, ask, download } from './ui.js';
import { DB, store, isSaved, toggleSave, status, dday, range, confirmedSpan, STATUS_LABEL, MINE_LABEL, mineOf, setMine, addPersonal, removePersonal, emptyFilter, filterCount, mapUrl, gcalUrl, toIcs, shareUrl, similar, nearby, fmtDate, today, addDays, ALARMS, alarmMinutes, alarmOf } from './data.js';
import { me, login } from './account.js';
import * as G from './gcal.js';
import { gather, clashes, LEVEL } from './agenda.js';
import { AI, chkText } from './daily.js';

export const fc = (e) => `var(--f-${e.form})`;
const formName = (id) => DB.form[id].name;
const errMsg = (e) => (e && e.code === 'scope' ? '캘린더 권한이 없어요. 설정에서 다시 연결해 주세요' : e && e.code === 'signin' ? '로그인이 끝났어요. 다시 로그인해 주세요' : (e && e.message) || '구글 캘린더에 닿지 못했어요');

// ── 내 캘린더에 담기 ──
/** st: going 참여 예정 · done 참여 완료 · skip 참여 취소 · '' 빼기. 구글이 이어져 있으면 구글 캘린더에도 넣고 뺀다 */
export async function putMine(id, st = 'going') {
  const e = DB.byId.get(id); if (!e) return;
  const cur = store.get().mine[id] || {};
  const link = me.calendar && store.get().cal.on;
  setMine(id, st);
  if (!st || st === 'skip') {
    if (link && cur.gid) { try { await G.removeFair(id, cur.gid); } catch (x) { toast(`내 일정에서는 뺐어요 · 구글 캘린더에서는 못 지웠어요: ${errMsg(x)}`, 5000); return; } setMine(id, st, { gid: '' }); if (!st) setMine(id, ''); }
    toast(st ? '참여 취소로 바꿨어요' : '내 일정에서 뺐어요', 1800);
    return;
  }
  if (!link) {
    toast(!me.user ? '내 일정에 담았어요 · 구글 캘린더에도 넣으려면 로그인하세요' : me.calendar ? '내 일정에 담았어요 · 구글 캘린더 연동이 꺼져 있어요' : '이 기기에만 담았어요 · 구글 캘린더 권한이 없어요', 4500, !me.user ? { label: '로그인', fn: () => login() } : { label: '설정', fn: () => { location.hash = '#/settings'; } });
    return;
  }
  try {
    const gid = cur.gid || await G.addFair(e, alarmMinutes(alarmOf(id)));
    setMine(id, st, { gid });
    toast(st === 'going' ? '내 캘린더에 담았어요' : '참여 완료로 바꿨어요', 2000);
  } catch (x) { toast(`내 일정에는 담았어요 · 구글 캘린더에는 못 넣었어요: ${errMsg(x)}`, 5000); }
}

// ── 카드 ──
/** pick: 눈여겨볼 행사로 고른 까닭을 넣을 빈 줄을 둔다 — 글은 fillWhy 가 textContent 로 채운다 */
export function evCard(e, { why = '', row = false, pick = false } = {}) {
  const f = DB.form[e.form], s = status(e), saved = isSaved(e.id), m = mineOf(e.id);
  const place = [e.region, e.venue].filter(Boolean).join(' · ');
  return `<div class="pc${row ? ' row' : ''}" data-ev="${e.id}" role="button" tabindex="0" style="--fc:${fc(e)}" aria-label="${esc(e.title)}">
  <div class="po"><span aria-hidden="true">${f.emoji}</span>${e.image ? `<img src="${esc(e.image)}" alt="" loading="lazy" referrerpolicy="no-referrer">` : ''}<span class="st tag ${s}">${esc(s === 'end' ? '종료' : s === 'live' ? '진행 중' : dday(e))}</span></div>
  <div class="bd"><div class="tt">${esc(e.title)}</div>
   <div class="mt">${icon('cal')}${esc(range(e))}</div><div class="mt">${icon('pin')}${esc(place || '장소 확인 필요')}</div>
   ${why ? `<div class="why">${esc(why)}</div>` : pick && AI.rank.has(e.id) ? '<div class="why" data-why></div>' : ''}
   <div class="tg"><span class="tag f" style="background:${fc(e)}">${esc(f.name)}</span>${e.topics.slice(0, 1).map((x) => `<span class="tag">${DB.topic[x].emoji} ${esc(DB.topic[x].name)}</span>`).join('')}${m ? `<span class="tag ${m}">${MINE_LABEL[m]}</span>` : ''}${e.chk ? '<span class="tag chk">일정 확인 필요</span>' : ''}</div></div>
  <button type="button" class="heart${saved ? ' on' : ''}" data-save="${e.id}" aria-label="${saved ? '관심 행사에서 빼기' : '관심 행사로 담기'}" aria-pressed="${saved}">${icon('heart')}</button></div>`;
}
/** 눈여겨볼 행사 카드의 까닭 줄을 채운다 */
export function fillWhy(root) {
  for (const el of $$('[data-why]', root)) { const c = el.closest('[data-ev]'), x = AI.picks && c ? AI.picks.list[AI.rank.get(c.dataset.ev)] : null; if (x && x.why) el.textContent = x.why; else el.remove(); }
}
/** 카드 · 하트 클릭을 한 번에 받는다(목록을 다시 그려도 그대로) */
export function bindCards(root, { onSave } = {}) {
  root.addEventListener('click', (ev) => {
    const sv = ev.target.closest('[data-save]');
    if (sv) { ev.stopPropagation(); const on = toggleSave(sv.dataset.save); toast(on ? '관심 행사로 담았어요' : '관심 행사에서 뺐어요', 1500); $$(`[data-save="${sv.dataset.save}"]`, root).forEach((b) => { b.classList.toggle('on', on); b.setAttribute('aria-pressed', on); }); if (onSave) onSave(); return; }
    const c = ev.target.closest('[data-ev]');
    if (c) openEvent(c.dataset.ev);
  });
  root.addEventListener('keydown', (ev) => { if ((ev.key === 'Enter' || ev.key === ' ') && ev.target.matches('[data-ev]')) { ev.preventDefault(); openEvent(ev.target.dataset.ev); } });
}

// ── 상세 ──
const AUD = (e) => DB.tax.audiences.find((a) => a.id === e.aud).name;
export function eventBody(e) {
  const f = DB.form[e.form], s = status(e), m = mineOf(e.id), near = nearby(e).slice(0, 4), sim = similar(e), mm = store.get().mine[e.id] || {};
  const mine = gather(e.start, e.end, { only: true }).filter((x) => x.key !== `f:${e.id}`);
  const cl = m && m !== 'skip' ? clashes([{ key: `f:${e.id}`, k: 'fair', title: e.title, start: e.start, end: e.end, time: '' }, ...mine]) : [];
  const alarm = alarmOf(e.id);
  const linked = me.calendar && store.get().cal.on;
  return `<div class="dhero" style="--fc:${fc(e)}"><span aria-hidden="true">${f.emoji}</span>${e.image ? `<img src="${esc(e.image)}" alt="${esc(e.title)} 대표 이미지" referrerpolicy="no-referrer">` : ''}</div>
  <div class="dgrid"><div>
   <div style="display:flex;gap:6px;flex-wrap:wrap;margin-bottom:8px"><span class="tag ${s}">${STATUS_LABEL[s]} · ${esc(dday(e))}</span><span class="tag f" style="background:${fc(e)}">${f.emoji} ${esc(f.name)}</span><span class="tag">${esc(AUD(e))}</span>${e.online ? '<span class="tag">온라인 병행</span>' : ''}${m ? `<span class="tag ${m}">${MINE_LABEL[m]}</span>` : ''}</div>
   <h2 style="font-size:21px;margin:0 0 4px;line-height:1.3">${esc(e.title)}</h2>
   ${e.summary ? `<p class="muted" style="margin:4px 0 0">${esc(e.summary)}</p>` : ''}
   <dl class="kv"><dt>기간</dt><dd>${e.so ? esc(confirmedSpan(e)) : `${esc(fmtDate(e.start))}${e.start === e.end ? '' : ` ~ ${esc(fmtDate(e.end))}`}`}</dd>
   <dt>장소</dt><dd>${esc([e.venue, e.addr].filter(Boolean).join(' · ') || '원문에서 확인하세요')}</dd>
   ${e.region ? `<dt>지역</dt><dd>${esc(e.region)}</dd>` : ''}${e.host ? `<dt>주최</dt><dd>${esc(e.host)}</dd>` : ''}
   <dt>분야</dt><dd>${e.topics.map((x) => `<span class="tag" style="margin:0 4px 4px 0">${DB.topic[x].emoji} ${esc(DB.topic[x].name)}</span>`).join('')}</dd>
   <dt>출처</dt><dd>${e.srcs.map((x) => `<a href="${esc(x.url)}" target="_blank" rel="noopener noreferrer">${esc(x.label)}</a>`).join(' · ')}</dd></dl>
   ${e.chk ? `<div class="notice chk" style="margin-top:12px">${icon('info')}<div><b>일정을 다시 확인해 주세요</b> <span data-chk></span></div></div>` : ''}
   <div class="warn">일정·장소·참가 방법은 바뀔 수 있어요. 가기 전에 <b>원문(공식 안내)</b>에서 꼭 다시 확인하세요. 신청이 필요하면 공식 홈페이지에서 해요.</div>
   <div class="acts">
    <a class="btn pri" href="${esc(e.url)}" target="_blank" rel="noopener noreferrer">${icon('ext')}공식 안내 · 신청</a>
    <a class="btn" href="${esc(mapUrl(e))}" target="_blank" rel="noopener noreferrer">${icon('pin')}지도</a>
    <button type="button" class="btn" data-ics>${icon('down')}캘린더 파일</button>
    <button type="button" class="btn" data-share>${icon('share')}공유</button></div>
   <div class="card" style="margin-top:14px"><b>${esc(f.name)} 가이드</b><p class="muted small" style="margin:6px 0 0"><b>방문</b> ${esc(f.visit)}</p><p class="muted small" style="margin:4px 0 0"><b>참가</b> ${esc(f.join)}</p>
    <a class="small" href="#/plan?e=${e.id}" data-close>이 행사로 준비 계획 짜기 →</a></div>
   ${near.length ? `<h3 style="margin:18px 0 8px">같은 지역 · 앞뒤 3일에 열리는 행사</h3><div class="list">${near.map((x) => evCard(x, { row: true })).join('')}</div>` : ''}
   ${sim.length ? `<h3 style="margin:18px 0 8px">비슷한 행사</h3><div class="list">${sim.map((x) => evCard(x, { row: true })).join('')}</div>` : ''}
  </div>
  <aside class="card" style="align-self:start;position:sticky;top:8px">
   <h3>내 캘린더</h3>
   <p class="muted small" style="margin:4px 0 10px">${linked ? '구글 캘린더에 이어져 있어요. 담으면 내 캘린더에 하루 종일 일정으로 들어가요.' : me.user ? (me.calendar ? '구글 캘린더 연동이 꺼져 있어요. 설정에서 켤 수 있어요.' : '구글 캘린더 권한이 없어요. 설정에서 다시 연결해 주세요.') : '담기는 로그인 없이도 되고, 로그인하면 구글 캘린더에도 들어가요.'}</p>
   ${m === 'going' || m === 'done' ? `<button type="button" class="btn line" style="width:100%" data-mine="">${icon('check')}${linked && mm.gid ? '내 캘린더에 담김 · 빼기' : '내 일정에 담김 · 빼기'}</button>` : `<button type="button" class="btn pri" style="width:100%" data-mine="going">${icon('calplus')}내 캘린더에 담기</button>`}
   ${!me.user ? `<button type="button" class="btn" style="width:100%;margin-top:8px" data-login>구글로 로그인하고 캘린더 연동</button>` : ''}
   <div class="stbtn" role="group" aria-label="참여 상태">${['going', 'done', 'skip'].map((k) => `<button type="button" class="${m === k ? 'on' : ''}" data-mine="${k}" aria-pressed="${m === k}">${MINE_LABEL[k]}</button>`).join('')}</div>
   <button type="button" class="btn sm ${isSaved(e.id) ? 'line' : ''}" style="margin-top:8px;width:100%" data-sv>${icon('heart')}<span>${isSaved(e.id) ? '관심 행사에서 빼기' : '관심 행사로 담기'}</span></button>
   <label class="f" for="al">알림</label>
   <select class="inp" id="al" data-alarm>${ALARMS.map(([d, n]) => `<option value="${d}"${d === alarm ? ' selected' : ''}>${esc(d ? `시작 ${n} 오전 9시` : n)}</option>`).join('')}</select>
   <label class="f" for="mm">메모</label>
   <textarea class="inp" id="mm" data-memo maxlength="400" placeholder="볼 부스, 동행, 준비물 …">${esc(mm.memo || '')}</textarea>
   ${cl.length ? `<div class="notice" style="margin-top:10px">${icon('info')}<div>${cl.slice(0, 3).map((c) => { const o = c.a.key === `f:${e.id}` ? c.b : c.a; return `<div><b>${esc(LEVEL[c.level][0])}</b> · ${esc(o.title)}</div>`; }).join('')}</div></div>` : ''}
  </aside></div>`;
}
export function openEvent(id, layer) {
  const e = DB.byId.get(id);
  if (!e) { toast('이 행사를 찾을 수 없어요'); return; }
  const l = layer || overlay({ title: '행사 정보', body: '' });
  const paint = () => { const y = l.body.scrollTop; l.body.innerHTML = eventBody(e); const c = $('[data-chk]', l.body); if (c) c.textContent = chkText(e); l.body.scrollTop = y; };
  paint();
  if (l.bound) return l;
  l.bound = true;
  l.el.querySelector('.win').style.maxWidth = '980px';
  const off = store.on(() => { if (l.el.isConnected && !l.body.contains(document.activeElement)) paint(); });
  const on = l.close; l.close = (p) => { off(); on(p); };
  l.body.addEventListener('click', async (ev) => {
    const c = ev.target.closest('[data-ev]');
    if (ev.target.closest('[data-save]')) { ev.stopPropagation(); const sv = ev.target.closest('[data-save]'); const on2 = toggleSave(sv.dataset.save); sv.classList.toggle('on', on2); return; }
    if (c) { openEvent(c.dataset.ev, l); return; }
    const go = ev.target.closest('a[data-close]');
    if (go) {   // 창을 닫으며 다른 화면으로 — 창이 걸어 둔 칸을 그 화면의 주소로 바꾼다(닫는 뒤로 가기와 링크 이동이 엇갈리지 않게)
      ev.preventDefault(); l.close(true);
      try { history.replaceState(null, '', '/' + go.getAttribute('href')); } catch { /* 막힌 곳 */ }
      window.dispatchEvent(new HashChangeEvent('hashchange')); return;
    }
    const mn = ev.target.closest('[data-mine]');
    if (mn) { mn.disabled = true; await putMine(e.id, mn.dataset.mine); paint(); return; }
    if (ev.target.closest('[data-login]')) { login(`#/e/${e.id}`); return; }
    if (ev.target.closest('[data-sv]')) { toggleSave(e.id); paint(); return; }
    if (ev.target.closest('[data-ics]')) { download(`${e.id}.ics`, toIcs([e], e.title), 'text/calendar'); return; }
    if (ev.target.closest('[data-share]')) { const url = shareUrl(e.id); if (navigator.share) navigator.share({ title: e.title, url }).catch(() => {}); else navigator.clipboard.writeText(url).then(() => toast('링크를 복사했어요'), () => toast(url, 5000)); }
  });
  l.body.addEventListener('change', async (ev) => {
    if (ev.target.matches('[data-alarm]')) {
      const d = +ev.target.value, cur = store.get().mine[e.id];
      if (cur) { setMine(e.id, cur.st, { alarm: d }); if (cur.gid && me.calendar) { try { await G.setRemind(cur.gid, alarmMinutes(d)); toast('알림을 바꿨어요', 1500); } catch (x) { toast(errMsg(x), 4000); } } else toast('알림을 바꿨어요', 1500); }
      else { toast('먼저 내 캘린더에 담아 주세요', 2200); paint(); }
    }
  });
  l.body.addEventListener('focusout', (ev) => { if (ev.target.matches('[data-memo]')) { const cur = store.get().mine[e.id]; const v = ev.target.value.trim().slice(0, 400); if (cur) setMine(e.id, cur.st, { memo: v }); else if (v) { toast('먼저 내 캘린더에 담으면 메모가 저장돼요', 2600); } } });
  return l;
}

// ── 거르기 창 ──
const WHEN = [['upcoming', '앞으로'], ['today', '오늘'], ['week', '이번 주'], ['month', '이번 달'], ['next', '다음 달'], ['d30', '30일 안'], ['all', '지난 것 포함']];
export function openFilter(cur, onApply, { showWhen = true } = {}) {
  const f = JSON.parse(JSON.stringify(cur));
  const multi = (list, key) => `<div class="chips wrap">${list.map((x) => `<button type="button" class="chip${f[key].includes(x.id) ? ' on' : ''}" data-m="${key}" data-v="${esc(x.id)}" aria-pressed="${f[key].includes(x.id)}">${x.emoji ? `<span aria-hidden="true">${x.emoji}</span>` : ''}${esc(x.name)}</button>`).join('')}</div>`;
  const draw = () => `${showWhen ? `<h3 style="margin:0 0 8px">기간</h3><div class="chips wrap">${WHEN.map(([id, n]) => `<button type="button" class="chip${f.when === id ? ' on' : ''}" data-when="${id}">${n}</button>`).join('')}</div>` : ''}
    <h3 style="margin:14px 0 8px">행사 형식</h3>${multi(DB.tax.forms, 'forms')}
    <h3 style="margin:14px 0 8px">분야</h3>${multi(DB.tax.topics.filter((t) => t.id !== 'etc').concat(DB.tax.topics.filter((t) => t.id === 'etc')), 'topics')}
    <h3 style="margin:14px 0 8px">지역</h3>${multi(DB.tax.regions.map((r) => ({ id: r, name: r })), 'regions')}
    <h3 style="margin:14px 0 8px">대상</h3><div class="chips wrap">${[{ id: '', name: '전체' }, ...DB.tax.audiences].map((a) => `<button type="button" class="chip${f.aud === a.id ? ' on' : ''}" data-aud="${a.id}">${esc(a.name)}</button>`).join('')}</div>
    <h3 style="margin:14px 0 8px">그 밖에</h3><div class="chips wrap"><button type="button" class="chip${f.online ? ' on' : ''}" data-online>온라인 병행</button></div>`;
  const l = overlay({ title: '거르기', body: draw(), foot: '<button type="button" class="btn" data-reset>초기화</button><button type="button" class="btn pri" data-ok>적용</button>' });
  const repaint = () => { const y = l.body.scrollTop; l.body.innerHTML = draw(); l.body.scrollTop = y; };
  l.el.addEventListener('click', (ev) => {
    const m = ev.target.closest('[data-m]'); const w = ev.target.closest('[data-when]'); const a = ev.target.closest('[data-aud]');
    if (m) { const arr = f[m.dataset.m], v = m.dataset.v; f[m.dataset.m] = arr.includes(v) ? arr.filter((x) => x !== v) : [...arr, v]; repaint(); }
    else if (w) { f.when = w.dataset.when; repaint(); }
    else if (a) { f.aud = a.dataset.aud; repaint(); }
    else if (ev.target.closest('[data-online]')) { f.online = !f.online; repaint(); }
    else if (ev.target.closest('[data-reset]')) { Object.assign(f, emptyFilter(), { q: f.q, sort: f.sort }); repaint(); }
    else if (ev.target.closest('[data-ok]')) { onApply(f); l.close(); }
  });
  return l;
}
export const filterSummary = (f) => {
  const p = [];
  f.forms.forEach((x) => p.push(formName(x))); f.topics.forEach((x) => p.push(DB.topic[x].name)); f.regions.forEach((x) => p.push(x));
  if (f.aud) p.push(DB.tax.audiences.find((a) => a.id === f.aud).name); if (f.online) p.push('온라인 병행');
  return p;
};
export { filterCount };
/** 달력 · 찾기가 같이 쓰는 거르기 상태(주소 이동에도 유지) */
export const FS = { f: emptyFilter() };

// ── 내가 만드는 일정 ──
/** 새 일정 · 수정. 구글이 이어져 있으면 구글 캘린더에도 저장한다 */
export function openPersonal(p0 = {}, { onDone } = {}) {
  const p = { start: today(), end: '', time: '', title: '', memo: '', ...p0 };
  const [t1, t2] = (p.time || '').split('-');
  const linked = me.calendar && store.get().cal.on;
  const l = overlay({ title: p.id ? '일정 수정' : '내 일정 추가', small: true, body: `
    <label class="f" for="pt">제목</label><input class="inp" id="pt" maxlength="80" value="${esc(p.title)}" placeholder="예: 코엑스 방문, 부스 미팅">
    <div style="display:grid;grid-template-columns:1fr 1fr;gap:10px"><div><label class="f" for="ps">시작일</label><input class="inp" id="ps" type="date" value="${esc(p.start)}"></div><div><label class="f" for="pe">종료일</label><input class="inp" id="pe" type="date" value="${esc(p.end && p.end !== p.start ? p.end : '')}"></div></div>
    <div style="display:grid;grid-template-columns:1fr 1fr;gap:10px"><div><label class="f" for="pa">시작 시각 (선택)</label><input class="inp" id="pa" type="time" value="${esc(t1 || '')}"></div><div><label class="f" for="pb">끝 시각</label><input class="inp" id="pb" type="time" value="${esc(t2 || '')}"></div></div>
    <label class="f" for="pm">메모</label><textarea class="inp" id="pm" maxlength="400">${esc(p.memo)}</textarea>
    <p class="note" id="pn">${linked ? '구글 캘린더에도 저장돼요.' : me.user ? '구글 캘린더 연동이 꺼져 있어 이 기기에만 저장돼요.' : '로그인하지 않아 이 기기에만 저장돼요.'}</p>`,
  foot: `${p.id ? '<button type="button" class="btn bad" data-del>삭제</button>' : ''}<button type="button" class="btn pri" data-ok>저장</button>` });
  const note = (t) => { $('#pn', l.el).textContent = t; };
  $('[data-ok]', l.el).addEventListener('click', async (ev) => {
    const title = $('#pt', l.el).value.trim(), start = $('#ps', l.el).value, end0 = $('#pe', l.el).value, a = $('#pa', l.el).value, b = $('#pb', l.el).value;
    if (!title) { note('제목을 적어 주세요'); $('#pt', l.el).focus(); return; }
    if (!/^\d{4}-\d\d-\d\d$/.test(start)) { note('시작일을 골라 주세요'); return; }
    const end = end0 || start;
    if (end < start) { note('종료일이 시작일보다 앞이에요'); return; }
    if (a && b && start === end && b <= a) { note('끝 시각이 시작 시각보다 앞이에요'); return; }
    ev.target.disabled = true;
    const time = a ? `${a}-${b || a}` : '';
    let v = addPersonal({ ...p, title, start, end, time, memo: $('#pm', l.el).value.trim() });
    if (linked) { try { const gid = await G.savePersonal(v, alarmMinutes(store.get().cal.remind)); v = addPersonal({ ...v, gid }); } catch (x) { toast(`이 기기에는 저장했어요 · 구글 캘린더에는 못 넣었어요: ${errMsg(x)}`, 5000); } }
    l.close(); toast('일정을 저장했어요', 1600); if (onDone) onDone(v);
  });
  const del = $('[data-del]', l.el);
  if (del) del.addEventListener('click', async () => {
    if (!(await ask('일정을 지울까요?', `‘${p.title}’${p.gid ? ' — 구글 캘린더에서도 지워져요' : ''}`, { ok: '지우기', danger: true }))) return;
    removePersonal(p.id);
    if (p.gid && me.calendar) { try { await G.removePersonalG(p.gid); } catch (x) { toast(`이 기기에서는 지웠어요 · 구글 캘린더에서는 못 지웠어요: ${errMsg(x)}`, 5000); } }
    l.close(); if (onDone) onDone(null);
  });
  return l;
}
