// 자료 · 날짜(한국 시간) · 내 기록(localStorage) · 거르기 · 추천 · 캘린더 내보내기
export const DB = { tax: null, events: [], stats: null, sources: null, updated: '', byId: new Map() };

async function j(url) { const r = await fetch(url, { cache: 'no-cache' }); if (!r.ok) throw new Error(url); return r.json(); }
export async function load() {
  const [tax, ev, st, so] = await Promise.all([j('/data/taxonomy.json'), j('/data/events.json'), j('/data/stats.json').catch(() => null), j('/data/sources.json').catch(() => null)]);
  DB.tax = tax; DB.events = ev.events; DB.updated = ev.updated; DB.stats = st; DB.sources = so;
  DB.byId = new Map(ev.events.map((e) => [e.id, e]));
  DB.form = Object.fromEntries(tax.forms.map((f) => [f.id, f]));
  DB.topic = Object.fromEntries(tax.topics.map((t) => [t.id, t]));
  return DB;
}

// ── 날짜 (모두 한국 시간) ──
export const pad = (n) => String(n).padStart(2, '0');
export const today = () => new Date(Date.now() + 9 * 3600e3).toISOString().slice(0, 10);
export const addDays = (d, n) => { const t = new Date(d + 'T00:00:00Z'); t.setUTCDate(t.getUTCDate() + n); return t.toISOString().slice(0, 10); };
export const diff = (a, b) => Math.round((Date.parse(b + 'T00:00:00Z') - Date.parse(a + 'T00:00:00Z')) / 864e5);
export const dow = (d) => new Date(d + 'T00:00:00Z').getUTCDay();
export const DOW = ['일', '월', '화', '수', '목', '금', '토'];
export const md = (d) => `${+d.slice(5, 7)}.${+d.slice(8)}`;
export const fmtDate = (d) => `${d.slice(0, 4)}.${pad(+d.slice(5, 7))}.${pad(+d.slice(8))}(${DOW[dow(d)]})`;
export const isLong = (e) => diff(e.start, e.end) > 120;
export const range = (e) => (e.start === e.end ? fmtDate(e.start) : isLong(e) ? `상시·장기 운영 · ${fmtDate(e.end)}까지` : `${e.start.slice(0, 4) === e.end.slice(0, 4) ? md(e.start) : fmtDate(e.start)} ~ ${e.start.slice(0, 4) === e.end.slice(0, 4) ? md(e.end) : fmtDate(e.end)} (${diff(e.start, e.end) + 1}일)`);
export const monthStart = (ym) => `${ym}-01`;
export const monthEnd = (ym) => { const [y, m] = ym.split('-').map(Number); return new Date(Date.UTC(y, m, 0)).toISOString().slice(0, 10); };
export const addMonth = (ym, n) => { const [y, m] = ym.split('-').map(Number); const d = new Date(Date.UTC(y, m - 1 + n, 1)); return `${d.getUTCFullYear()}-${pad(d.getUTCMonth() + 1)}`; };

/** live 진행 중 · soon 7일 안에 시작 · up 예정 · end 끝남 */
export function status(e, t = today()) {
  if (e.end < t) return 'end';
  if (e.start <= t) return 'live';
  return diff(t, e.start) <= 7 ? 'soon' : 'up';
}
export function dday(e, t = today()) {
  const s = status(e, t);
  if (s === 'end') return '종료';
  if (s === 'live') return e.end === t ? '오늘 마감' : `D-${diff(t, e.end)} 마감`;
  const n = diff(t, e.start);
  return n === 0 ? '오늘 시작' : `D-${n}`;
}
export const STATUS_LABEL = { live: '진행 중', soon: '곧 시작', up: '예정', end: '종료' };

// ── 내 기록 ──
const KEY = 'fairmate.v1';
const base = () => ({ saved: [], interests: { topics: [], forms: [], regions: [] }, checks: {}, filter: {}, seen: '' });
let mem = null;
export const store = {
  get() { if (!mem) { try { mem = { ...base(), ...JSON.parse(localStorage.getItem(KEY) || '{}') }; } catch { mem = base(); } } return mem; },
  set(patch) { mem = { ...store.get(), ...patch }; try { localStorage.setItem(KEY, JSON.stringify(mem)); } catch { /* 저장할 수 없는 곳 */ } for (const f of subs) f(); },
  reset() { mem = base(); try { localStorage.removeItem(KEY); } catch { /* 같음 */ } for (const f of subs) f(); },
  on(f) { subs.add(f); return () => subs.delete(f); },
};
const subs = new Set();
export const isSaved = (id) => store.get().saved.includes(id);
export function toggleSave(id) { const s = store.get().saved; store.set({ saved: s.includes(id) ? s.filter((x) => x !== id) : [...s, id] }); return isSaved(id); }

// ── 거르기 ──
export const emptyFilter = () => ({ q: '', forms: [], topics: [], regions: [], aud: '', when: 'upcoming', online: false, ended: false });
export function whenRange(w, t = today()) {
  const ym = t.slice(0, 7);
  switch (w) {
    case 'today': return [t, t];
    case 'week': return [t, addDays(t, 6 - ((dow(t) + 6) % 7))];     // 이번 주 일요일까지
    case 'month': return [t, monthEnd(ym)];
    case 'next': return [monthStart(addMonth(ym, 1)), monthEnd(addMonth(ym, 1))];
    case 'd30': return [t, addDays(t, 30)];
    case 'all': return ['0000-01-01', '9999-12-31'];
    default: return [t, '9999-12-31'];                            // upcoming
  }
}
export function filterEvents(f, list = DB.events, t = today()) {
  const [a, b] = whenRange(f.when, t);
  const q = f.q.trim().toLowerCase();
  return list.filter((e) => {
    if (e.end < a || e.start > b) return false;
    if (!f.ended && f.when !== 'all' && e.end < t) return false;
    if (f.forms.length && !f.forms.includes(e.form)) return false;
    if (f.topics.length && !e.topics.some((x) => f.topics.includes(x))) return false;
    if (f.regions.length && !f.regions.includes(e.region)) return false;
    if (f.aud && e.aud !== f.aud) return false;
    if (f.online && !e.online) return false;
    if (q && !`${e.title} ${e.venue} ${e.addr || ''} ${e.host || ''} ${DB.form[e.form].name} ${e.topics.map((x) => DB.topic[x].name).join(' ')} ${e.region}`.toLowerCase().includes(q)) return false;
    return true;
  });
}
export const filterCount = (f) => f.forms.length + f.topics.length + f.regions.length + (f.aud ? 1 : 0) + (f.online ? 1 : 0) + (f.q ? 1 : 0);

// ── 추천 — 관심 분야·형식·지역에 가까운 일정과 이유 ──
export function recommend(n = 12, t = today()) {
  const { interests: I, saved } = store.get();
  const has = I.topics.length + I.forms.length + I.regions.length > 0;
  const savedEv = saved.map((id) => DB.byId.get(id)).filter(Boolean);
  const prefTopics = new Map(), prefForms = new Map();
  for (const e of savedEv) { for (const x of e.topics) prefTopics.set(x, (prefTopics.get(x) || 0) + 1); prefForms.set(e.form, (prefForms.get(e.form) || 0) + 1); }
  const out = [];
  for (const e of DB.events) {
    if (e.end < t || saved.includes(e.id)) continue;
    let s = 0; const why = [];
    const tm = e.topics.filter((x) => I.topics.includes(x));
    if (tm.length) { s += 5 * tm.length; why.push(`관심 분야 ${tm.map((x) => DB.topic[x].name).join('·')}`); }
    if (I.forms.includes(e.form)) { s += 3; why.push(`관심 유형 ${DB.form[e.form].name}`); }
    if (I.regions.includes(e.region)) { s += 3; why.push(`${e.region} 지역`); }
    const st = e.topics.filter((x) => prefTopics.has(x));
    if (st.length) { s += 2 * st.length; why.push('찜한 행사와 비슷해요'); }
    if (prefForms.has(e.form)) s += 1;
    const d = diff(t, e.start);
    if (e.start <= t) { s += 1.5; why.push('지금 진행 중'); } else if (d <= 14) { s += 2; why.push(`${d}일 뒤 시작`); } else if (d <= 45) s += 1;
    s += Math.min(2, (e.srcs.length - 1) * 1.2) + (e.image ? 0.4 : 0) + Math.min(1.2, (diff(e.start, e.end)) / 6);
    if (!has && !savedEv.length) { why.length = 0; if (e.srcs.length > 1) why.push('여러 곳에서 소개된 행사'); else if (diff(e.start, e.end) >= 3) why.push('며칠 동안 이어지는 행사'); }
    out.push({ e, s, why: why.slice(0, 2) });
  }
  out.sort((a, b) => b.s - a.s || a.e.start.localeCompare(b.e.start));
  return { personal: has || savedEv.length > 0, items: out.slice(0, n) };
}

// 같은 날 겹치는 내 일정 · 같은 지역에서 가까운 일정
export function conflicts(list) {
  const out = [];
  for (let i = 0; i < list.length; i++) for (let j2 = i + 1; j2 < list.length; j2++) { const a = list[i], b = list[j2]; if (a.start <= b.end && b.start <= a.end) out.push([a, b]); }
  return out;
}
export function similar(e, n = 4) {
  const t = today();
  return DB.events.filter((x) => x.id !== e.id && x.end >= t && (x.form === e.form || x.topics.some((y) => e.topics.includes(y)))).map((x) => ({ x, s: x.topics.filter((y) => e.topics.includes(y)).length * 2 + (x.form === e.form ? 1 : 0) + (x.region === e.region ? 1 : 0) - Math.min(2, Math.abs(diff(e.start, x.start)) / 60) })).sort((a, b) => b.s - a.s).slice(0, n).map((o) => o.x);
}
export const nearby = (e, days = 3) => DB.events.filter((x) => x.id !== e.id && x.region === e.region && e.region && x.start <= addDays(e.end, days) && x.end >= addDays(e.start, -days) && x.end >= today());

// ── 바깥으로 ──
export const mapUrl = (e) => `https://map.naver.com/p/search/${encodeURIComponent(e.addr || e.venue || e.title)}`;
export const gcalUrl = (e) => `https://calendar.google.com/calendar/render?action=TEMPLATE&text=${encodeURIComponent(e.title)}&dates=${e.start.replace(/-/g, '')}/${addDays(e.end, 1).replace(/-/g, '')}&location=${encodeURIComponent([e.venue, e.addr].filter(Boolean).join(' '))}&details=${encodeURIComponent(e.url)}`;
const icsEsc = (s) => String(s).replace(/\\/g, '\\\\').replace(/;/g, '\;').replace(/,/g, '\\,').replace(/\n/g, '\\n');
export function toIcs(list, name = 'FairMate 내 일정') {
  const stamp = new Date().toISOString().replace(/[-:]|\.\d+/g, '');
  const L = ['BEGIN:VCALENDAR', 'VERSION:2.0', 'PRODID:-//FairMate//KR//', 'CALSCALE:GREGORIAN', `X-WR-CALNAME:${icsEsc(name)}`];
  for (const e of list) L.push('BEGIN:VEVENT', `UID:${e.id}@fairmate.pages.dev`, `DTSTAMP:${stamp}`, `DTSTART;VALUE=DATE:${e.start.replace(/-/g, '')}`, `DTEND;VALUE=DATE:${addDays(e.end, 1).replace(/-/g, '')}`, `SUMMARY:${icsEsc(e.title)}`, `LOCATION:${icsEsc([e.venue, e.addr].filter(Boolean).join(' '))}`, `URL:${e.url}`, 'END:VEVENT');
  L.push('END:VCALENDAR');
  return L.join('\r\n') + '\r\n';
}
export const shareUrl = (id) => `${location.origin}/#/e/${id}`;
