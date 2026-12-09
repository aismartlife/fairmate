// 내 일정 모으기 — 담은 행사(참여 예정 · 완료) + 내가 만든 일정 + 구글 캘린더 일정을 한 줄로. 달력 · 내 일정 · 전체 계획 · 홈이 함께 쓴다.
import { DB, store, today, addDays, diff, isLong, mineOf, alarmMinutes, alarmOf, setMine, addPersonal } from './data.js';
import { me } from './account.js';
import * as G from './gcal.js';

export const feed = { err: '', code: '' };

/** 기간의 구글 일정(연결 · 켜짐일 때만). 오류는 feed.err 에 남기고 빈 목록 */
export async function loadGoogle(from, to) {
  feed.err = ''; feed.code = '';
  if (!me.calendar || !store.get().cal.on) return [];
  try { return await G.eventsIn(from, to, store.get().cal.show); } catch (e) { feed.err = e.message || '구글 캘린더를 읽지 못했어요'; feed.code = e.code || 'google'; return []; }
}

const fairItem = (e, st) => ({ key: `f:${e.id}`, k: 'fair', e, title: e.title, start: e.start, end: e.end, time: '', st: st || '' });
/**
 * 기간 안의 일정. only=true 면 '내 것'만(담은 행사 · 내가 만든 일정 · 구글), 아니면 모든 행사에 내 것을 얹는다.
 * g: loadGoogle 의 결과
 */
export function gather(from, to, { only = false, g = [], all = null, lean = false } = {}) {
  const S = store.get(), out = [], mineIds = new Set();
  const inR = (s, e) => e >= from && s <= to;
  const pool = all || DB.events;
  if (only) {
    for (const [id, v] of Object.entries(S.mine)) { if (v.st === 'skip') continue; const e = DB.byId.get(id); if (e && inR(e.start, e.end)) { out.push(fairItem(e, v.st)); mineIds.add(id); } }
  } else {
    for (const e of pool) {
      if (!inR(e.start, e.end) || isLong(e)) continue;
      const st = mineOf(e.id);
      // lean(달력 기본 보기): 공모전은 접수 마감일에만 한 칸, 45일을 넘는 긴 행사는 형식 칩으로 고를 때만 — 그렇지 않으면 하루 수백 건이 칸을 덮는다
      if (lean && !st && e.form === 'contest') { if (inR(e.end, e.end)) out.push({ ...fairItem(e, ''), start: e.end, end: e.end, deadline: true }); continue; }
      if (lean && !st && diff(e.start, e.end) > 45) continue;
      out.push(fairItem(e, st === 'skip' ? '' : st)); mineIds.add(e.id);
    }
  }
  const pIds = new Set(S.personal.map((p) => p.id));
  for (const p of S.personal) if (inR(p.start, p.end || p.start)) out.push({ key: `p:${p.id}`, k: 'me', p, title: p.title, start: p.start, end: p.end || p.start, time: p.time ? p.time.replace('-', '–') : '' });
  for (const x of g) {
    if (!inR(x.start, x.end)) continue;
    if (x.personal && pIds.has(x.personal)) continue;             // 내가 만들어 구글에도 저장한 일정은 한 번만
    if (x.fm) {
      if (mineIds.has(x.fm)) continue;                             // 이미 담은 행사
      const e = DB.byId.get(x.fm);
      if (e && mineOf(e.id) !== 'skip') { out.push({ ...fairItem(e, 'going'), fromG: true, gid: x.gid }); mineIds.add(e.id); continue; }
    }
    out.push({ key: `g:${x.cal}:${x.gid}`, k: 'g', g: x, title: x.title, start: x.start, end: x.end, time: x.time, color: x.color });
  }
  out.sort((a, b) => a.start.localeCompare(b.start) || (a.time || '').localeCompare(b.time || '') || (a.k === 'fair') - (b.k === 'fair'));
  return out;
}

const tm = (t) => { const m = /(\d\d):(\d\d)[–-](\d\d):(\d\d)/.exec(t || ''); return m ? [+m[1] * 60 + +m[2], +m[3] * 60 + +m[4]] : null; };
/** 겹침 — time: 같은 날 시각이 겹침 · date: 행사 기간이 겹침(어느 날 갈지는 직접 정해요) · day: 행사 기간에 시각이 정해진 내 일정이 있음 */
export function clashes(items) {
  const out = [];
  for (let i = 0; i < items.length; i++) for (let j = i + 1; j < items.length; j++) {
    const a = items[i], b = items[j];
    if (a.end < b.start || b.end < a.start) continue;
    const ta = tm(a.time), tb = tm(b.time);
    if (ta && tb) { if (a.start === b.start && ta[0] < tb[1] && tb[0] < ta[1]) out.push({ a, b, level: 'time' }); }
    else if (!ta && !tb) { if (a.k === 'fair' && b.k === 'fair') out.push({ a, b, level: 'date' }); }
    else if ((a.k === 'fair') !== (b.k === 'fair')) out.push({ a, b, level: 'day' });
  }
  return out;
}
export const LEVEL = { time: ['시간이 겹쳐요', 'bad'], date: ['기간이 겹쳐요', 'soon'], day: ['같은 날 일정이 있어요', 'up'] };

/** 담아 둔 것 중 아직 구글에 없는 것을 보낸다 → 보낸 건수 */
export async function syncUp(onStep) {
  if (!me.calendar) return 0;
  let n = 0;
  const S = store.get();
  for (const [id, v] of Object.entries(S.mine)) {
    if (v.st === 'skip' || v.gid) continue;
    const e = DB.byId.get(id); if (!e) continue;
    const gid = await G.addFair(e, alarmMinutes(alarmOf(id)));
    setMine(id, v.st, { gid }); n++; if (onStep) onStep(n);
  }
  for (const p of store.get().personal) { if (p.gid) continue; const gid = await G.savePersonal(p, alarmMinutes(store.get().cal.remind)); addPersonal({ ...p, gid }); n++; }
  return n;
}
/** 구글에 FairMate 표시가 붙은 일정 중 이 기기에 없는 것을 '참여 예정'으로 가져온다 → 건수 */
export async function syncDown() {
  if (!me.calendar) return 0;
  const t = today();
  const list = await G.fairEvents(addDays(t, -90), addDays(t, 365));
  let n = 0;
  for (const x of list) { if (DB.byId.has(x.fm) && !mineOf(x.fm)) { setMine(x.fm, 'going', { gid: x.gid }); n++; } }
  return n;
}
