// 구글 캘린더 — 브라우저가 접근 토큰(/api/token)으로 본인 캘린더를 직접 읽고 쓴다. 서버에는 일정이 남지 않는다.
import { me, loadMe } from './account.js';
import { addDays } from './data.js';

let tok = null;
export class CalError extends Error { constructor(code, msg) { super(msg || code); this.code = code; } }

async function token(force) {
  if (!force && tok && tok.exp > Date.now() + 60e3) return tok.t;
  const r = await fetch('/api/token', { method: 'POST', credentials: 'same-origin' });
  if (r.status === 401) { tok = null; const j = await r.json().catch(() => ({})); if (me.calendar) loadMe(); throw new CalError(j.code || 'signin', j.error); }
  if (!r.ok) throw new CalError('google', '구글에서 답이 없어요');
  const j = await r.json();
  tok = { t: j.access_token, exp: j.exp };
  return tok.t;
}
async function api(path, { method = 'GET', body, retry = true } = {}) {
  const t = await token();
  const r = await fetch(me.api + path, { method, headers: { authorization: `Bearer ${t}`, ...(body ? { 'content-type': 'application/json' } : {}) }, body: body ? JSON.stringify(body) : undefined });
  if (r.status === 401 && retry) { await token(true); return api(path, { method, body, retry: false }); }
  if (r.status === 204) return null;
  if (r.status === 403) throw new CalError('scope', '캘린더 권한이 없어요. 다시 연결해 주세요');
  if (r.status === 429) throw new CalError('busy', '잠시 뒤에 다시 해 주세요');
  if (!r.ok) throw new CalError('google', `구글 캘린더 오류 ${r.status}`);
  return r.json();
}

const KST = (iso) => new Date(new Date(iso).getTime() + 9 * 3600e3).toISOString();
/** 구글 일정 → 화면 일정 { gid, cal, title, start, end(포함), allDay, time, fm, personal, color, link } */
export function norm(g, calId, color) {
  const allDay = !!(g.start && g.start.date);
  let start, end, time = '';
  if (allDay) { start = g.start.date; end = addDays(g.end.date, -1); if (end < start) end = start; }
  else { const a = KST(g.start.dateTime), b = KST(g.end.dateTime); start = a.slice(0, 10); end = b.slice(0, 10); time = `${a.slice(11, 16)}–${b.slice(11, 16)}`; if (end > start && b.slice(11, 16) === '00:00') end = addDays(end, -1); }
  const pv = (g.extendedProperties && g.extendedProperties.private) || {};
  return { gid: g.id, cal: calId, title: g.summary || '(제목 없음)', start, end, allDay, time, fm: pv.fairmateId || '', personal: pv.fairmatePersonal || '', color: color || '#4285f4', link: g.htmlLink || '', place: g.location || '' };
}

let calsMem = null;
export async function calendars(force) {
  if (calsMem && !force) return calsMem;
  let j;
  try { j = await api('/calendar/v3/users/me/calendarList?minAccessRole=reader&maxResults=50'); }
  catch (e) { if (!(e instanceof CalError) || e.code !== 'scope') throw e; j = { items: [{ id: 'primary', summary: '기본 캘린더', primary: true, accessRole: 'owner', backgroundColor: '#4285f4' }] }; }   // 목록 권한이 없으면 기본 캘린더만
  calsMem = (j.items || []).map((c) => ({ id: c.id, name: c.summaryOverride || c.summary || c.id, primary: !!c.primary, color: c.backgroundColor || '#4285f4', writable: /owner|writer/.test(c.accessRole || '') }));
  return calsMem;
}

const cache = new Map();
export const bust = () => cache.clear();
/** 기간 안의 일정(여러 캘린더). 5분 기억. ids 가 비면 기본 캘린더만 */
export async function eventsIn(from, to, ids = []) {
  const cals = await calendars();
  const use = (ids.length ? cals.filter((c) => ids.includes(c.id)) : cals.filter((c) => c.primary)).slice(0, 8);
  const key = `${from}|${to}|${use.map((c) => c.id).join(',')}`;
  const hit = cache.get(key);
  if (hit && Date.now() - hit.at < 300e3) return hit.v;
  const out = [];
  await Promise.all(use.map(async (c) => {
    let page = '';
    for (let i = 0; i < 4; i++) {
      const q = new URLSearchParams({ timeMin: `${addDays(from, -1)}T15:00:00Z`, timeMax: `${addDays(to, 1)}T15:00:00Z`, singleEvents: 'true', orderBy: 'startTime', maxResults: '250' });
      if (page) q.set('pageToken', page);
      const j = await api(`/calendar/v3/calendars/${encodeURIComponent(c.id)}/events?${q}`);
      for (const g of j.items || []) if (g.status !== 'cancelled' && g.start && g.end) out.push(norm(g, c.id, c.color));
      page = j.nextPageToken;
      if (!page) break;
    }
  }));
  out.sort((a, b) => a.start.localeCompare(b.start) || a.time.localeCompare(b.time));
  cache.set(key, { at: Date.now(), v: out });
  return out;
}

// 알림 — 하루 일정은 그날 0시 기준이라 '하루 전 오전 9시' 는 900분
export const REMIND = [[900, '하루 전 오전 9시'], [2340, '이틀 전 오전 9시'], [9540, '일주일 전 오전 9시'], [0, '알림 없음']];
const reminders = (min) => ({ useDefault: false, overrides: min > 0 ? [{ method: 'popup', minutes: min }] : [] });

export const fairBody = (e, remind = 900) => ({
  summary: e.title,
  location: [e.venue, e.addr].filter(Boolean).join(' '),
  description: `${e.url}\n\nFairMate에서 담은 행사 · ${location.origin}/#/e/${e.id}\n일정과 장소는 바뀔 수 있어요. 가기 전에 공식 안내를 확인하세요.`,
  start: { date: e.start }, end: { date: addDays(e.end, 1) },
  source: { title: 'FairMate', url: e.url },
  transparency: 'transparent',
  extendedProperties: { private: { fairmateId: e.id } },
  reminders: reminders(remind),
});
export async function addFair(e, remind) {
  const found = await findFair(e.id);
  if (found) return found.gid;
  const g = await api('/calendar/v3/calendars/primary/events', { method: 'POST', body: fairBody(e, remind) });
  bust();
  return g.id;
}
export async function findFair(id) {
  const q = new URLSearchParams({ privateExtendedProperty: `fairmateId=${id}`, maxResults: '5' });
  const j = await api(`/calendar/v3/calendars/primary/events?${q}`);
  const g = (j.items || []).find((x) => x.status !== 'cancelled');
  return g ? { gid: g.id } : null;
}
export async function removeFair(id, gid) {
  let g = gid;
  if (!g) { const f = await findFair(id); g = f && f.gid; }
  if (g) { try { await api(`/calendar/v3/calendars/primary/events/${encodeURIComponent(g)}`, { method: 'DELETE' }); } catch (e) { if (!(e instanceof CalError) || e.code !== 'google') throw e; } }
  bust();
}
export async function setRemind(gid, min) { await api(`/calendar/v3/calendars/primary/events/${encodeURIComponent(gid)}`, { method: 'PATCH', body: { reminders: reminders(min) } }); bust(); }
/** 내가 만든 일정 → 구글 */
export function personalBody(p, remind = 0) {
  const timed = !!p.time;
  const body = { summary: p.title, description: p.memo || '', extendedProperties: { private: { fairmatePersonal: p.id } }, reminders: reminders(remind) };
  if (timed) { const [a, b] = p.time.split('-'); body.start = { dateTime: `${p.start}T${a}:00+09:00`, timeZone: 'Asia/Seoul' }; body.end = { dateTime: `${p.end || p.start}T${b || a}:00+09:00`, timeZone: 'Asia/Seoul' }; }
  else { body.start = { date: p.start }; body.end = { date: addDays(p.end || p.start, 1) }; }
  return body;
}
export async function savePersonal(p, remind) {
  const body = personalBody(p, remind);
  const g = p.gid ? await api(`/calendar/v3/calendars/primary/events/${encodeURIComponent(p.gid)}`, { method: 'PATCH', body }) : await api('/calendar/v3/calendars/primary/events', { method: 'POST', body });
  bust();
  return g.id;
}
export async function removePersonalG(gid) { if (gid) { await api(`/calendar/v3/calendars/primary/events/${encodeURIComponent(gid)}`, { method: 'DELETE' }); bust(); } }

/** 다른 기기에서 담은 행사 찾기 — 기본 캘린더에서 FairMate 표시가 붙은 일정 */
export async function fairEvents(from, to) {
  const all = await eventsIn(from, to, []);
  return all.filter((x) => x.fm);
}
