// 자료 · 날짜(한국 시간) · 내 기록(localStorage) · 거르기 · 추천 · 캘린더 내보내기
import { AI, fetchDaily, applyDaily } from './daily.js';

export const DB = { tax: null, events: [], stats: null, sources: null, updated: '', byId: new Map() };

async function j(url) { const r = await fetch(url, { cache: 'no-cache' }); if (!r.ok) throw new Error(url); return r.json(); }
// 자료는 두 곳 — 저장소에 든 것(배포 때 묶임)과, 로컬 수집이 하루 몇 번 올리는 data.pages.kr/data/fairmate/. 가진 쪽 가운데 새것(updated)을 쓴다.
const LIVE = 'https://data.pages.kr/data/fairmate';
async function newer(name, stamp) {
  const [own, live] = await Promise.all([j(`/data/${name}`).catch(() => null), j(`${LIVE}/${name}`).catch(() => null)]);
  if (!live) return own;
  return !own || String(live[stamp] || '') > String(own[stamp] || '') ? live : own;
}
export async function load() {
  const daily = fetchDaily().catch(() => null);   // 날마다 받는 AI 결과 — 자료와 함께 받는다
  const [tax, ev, st, so] = await Promise.all([j('/data/taxonomy.json'), newer('events.json', 'updated'), newer('stats.json', 'updated'), newer('sources.json', 'updated')]);
  DB.tax = tax; DB.events = ev.events; DB.updated = ev.updated; DB.stats = st; DB.sources = so;
  DB.byId = new Map(ev.events.map((e) => [e.id, e]));
  for (const [from, to] of Object.entries(ev.same || {})) if (DB.byId.has(to) && !DB.byId.has(from)) DB.byId.set(from, DB.byId.get(to));   // 빌드가 합친 행사의 옛 id
  DB.form = Object.fromEntries(tax.forms.map((f) => [f.id, f]));
  DB.topic = Object.fromEntries(tax.topics.map((t) => [t.id, t]));
  // AI 결과는 잠깐만 기다린다 — 늦게 오면 그때 얹고 화면에 알린다(fm:daily)
  let late = false;
  const got = await Promise.race([daily, new Promise((res) => { setTimeout(() => { late = true; res(undefined); }, 2500); })]);
  if (got !== undefined) applyDaily(DB, got, today());
  else daily.then((d) => { if (late && d) { applyDaily(DB, d, today()); window.dispatchEvent(new Event('fm:daily')); } });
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
export const confirmedSpan = (e) => `~ ${e.start.slice(0, 4) === e.end.slice(0, 4) ? md(e.end) : fmtDate(e.end)}${e.form === 'contest' ? ' 마감' : ''} · 최종 확인 ${md(e.lc || e.end)}`;
export const range = (e) => (e.so ? confirmedSpan(e) : e.form === 'contest' ? `접수 ${md(e.start)} ~ ${e.start.slice(0, 4) === e.end.slice(0, 4) ? md(e.end) : fmtDate(e.end)} 마감` : e.start === e.end ? fmtDate(e.start) : isLong(e) ? `상시·장기 운영 · ${fmtDate(e.end)}까지` : `${e.start.slice(0, 4) === e.end.slice(0, 4) ? md(e.start) : fmtDate(e.start)} ~ ${e.start.slice(0, 4) === e.end.slice(0, 4) ? md(e.end) : fmtDate(e.end)} (${diff(e.start, e.end) + 1}일)`);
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

// ── 내 기록 ── 브라우저에만 둔다. saved: 찜(관심) · mine: 내 일정에 담은 것(참여 예정 · 참여 완료 · 참여 취소) · personal: 내가 만든 일정
const KEY = 'fairmate.v1';
const base = () => ({ saved: [], mine: {}, personal: [], interests: { topics: [], forms: [], regions: [] }, checks: {}, filter: {}, seen: '', cal: { show: [], remind: 1, on: true }, recent: [], notify: { on: false, read: [], sent: {} }, view: 'card', known: [], upd: '', gfav: [], goals: [] });
let mem = null;
export const store = {
  get() { if (!mem) { try { mem = { ...base(), ...JSON.parse(localStorage.getItem(KEY) || '{}') }; } catch { mem = base(); } mem.cal = { ...base().cal, ...mem.cal }; mem.notify = { ...base().notify, ...mem.notify }; } return mem; },
  set(patch) { mem = { ...store.get(), ...patch }; try { localStorage.setItem(KEY, JSON.stringify(mem)); } catch { /* 저장할 수 없는 곳 */ } for (const f of subs) f(); },
  reset() { mem = base(); try { localStorage.removeItem(KEY); } catch { /* 같음 */ } for (const f of subs) f(); },
  on(f) { subs.add(f); return () => subs.delete(f); },
};
const subs = new Set();
export const isSaved = (id) => store.get().saved.includes(id);
export function toggleSave(id) { const s = store.get().saved; store.set({ saved: s.includes(id) ? s.filter((x) => x !== id) : [...s, id] }); return isSaved(id); }
/** 내 일정 상태 — going 참여 예정 · done 참여 완료 · skip 참여 취소 · '' 담지 않음 */
export const MINE_LABEL = { going: '참여 예정', done: '참여 완료', skip: '참여 취소' };
export const mineOf = (id) => (store.get().mine[id] || {}).st || '';
export function setMine(id, st, patch = {}) {
  const m = { ...store.get().mine };
  if (!st) delete m[id]; else m[id] = { ...(m[id] || { at: Date.now() }), ...patch, st };
  store.set({ mine: m });
}
export const mineList = (sts = ['going', 'done']) => Object.entries(store.get().mine).filter(([, v]) => sts.includes(v.st)).map(([id, v]) => ({ e: DB.byId.get(id), v })).filter((x) => x.e);
export function addPersonal(p) { const list = store.get().personal.slice(); const id = p.id || `p${Date.now().toString(36)}${Math.random().toString(36).slice(2, 5)}`; const i = list.findIndex((x) => x.id === id); const v = { ...p, id }; if (i >= 0) list[i] = v; else list.push(v); store.set({ personal: list }); return v; }
export const removePersonal = (id) => store.set({ personal: store.get().personal.filter((x) => x.id !== id) });

// ── 거르기 ──
export const emptyFilter = () => ({ q: '', forms: [], topics: [], regions: [], aud: '', when: 'upcoming', online: false, ended: false, sort: 'start' });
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
export const SORTS = [['start', '개최 임박순'], ['date', '시작일순'], ['pop', '추천순'], ['name', '이름순']];
export function sortEvents(list, by = 'start', t = today()) {
  const a = list.slice();
  if (by === 'name') return a.sort((x, y) => x.title.localeCompare(y.title, 'ko'));
  if (by === 'date') return a.sort((x, y) => x.start.localeCompare(y.start) || x.end.localeCompare(y.end));
  const rk = (e) => (AI.rank.has(e.id) ? AI.rank.get(e.id) : 99);   // 눈여겨볼 행사로 고른 것이 먼저
  if (by === 'pop') return a.sort((x, y) => rk(x) - rk(y) || (y.srcs.length - x.srcs.length) || (+!!y.image - +!!x.image) || x.start.localeCompare(y.start));
  const key = (e) => (e.end < t ? 2 : e.start <= t ? 0 : 1);
  return a.sort((x, y) => key(x) - key(y) || (key(x) === 1 ? x.start.localeCompare(y.start) : x.end.localeCompare(y.end)));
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
const icsEsc = (s) => String(s).replace(/\\/g, '\\\\').replace(/;/g, '\\;').replace(/,/g, '\\,').replace(/\n/g, '\\n');
export function toIcs(list, name = 'FairMate 내 일정') {
  const stamp = new Date().toISOString().replace(/[-:]|\.\d+/g, '');
  const L = ['BEGIN:VCALENDAR', 'VERSION:2.0', 'PRODID:-//FairMate//KR//', 'CALSCALE:GREGORIAN', `X-WR-CALNAME:${icsEsc(name)}`];
  for (const e of list) L.push('BEGIN:VEVENT', `UID:${e.id}@fair.pages.kr`, `DTSTAMP:${stamp}`, `DTSTART;VALUE=DATE:${e.start.replace(/-/g, '')}`, `DTEND;VALUE=DATE:${addDays(e.end, 1).replace(/-/g, '')}`, `SUMMARY:${icsEsc(e.title)}`, `LOCATION:${icsEsc([e.venue, e.addr].filter(Boolean).join(' '))}`, `URL:${e.url}`, 'END:VEVENT');
  L.push('END:VCALENDAR');
  return L.join('\r\n') + '\r\n';
}
export const shareUrl = (id) => `${location.origin}/e/${id}`;

// ── 검색 도우미 — 자동완성 · 인기 검색어(많이 모인 분야·지역·형식) · 최근 검색어 ──
export function popularTerms(n = 8, t = today()) {
  const c = new Map();
  for (const e of DB.events) { if (e.end < t) continue; for (const x of e.topics) { const k = DB.topic[x].name; c.set(k, (c.get(k) || 0) + 1); } if (e.region) c.set(e.region, (c.get(e.region) || 0) + 1); }
  return [...c].sort((a, b) => b[1] - a[1]).slice(0, n).map((x) => x[0]);
}
export function suggest(q, n = 7) {
  q = q.trim().toLowerCase(); if (!q) return [];
  const out = [], seen = new Set();
  const add = (kind, text, extra) => { const k = kind + text; if (!seen.has(k) && out.length < n) { seen.add(k); out.push({ kind, text, ...extra }); } };
  for (const f of DB.tax.forms) if (f.name.toLowerCase().includes(q)) add('형식', f.name, { f: f.id });
  for (const x of DB.tax.topics) if (x.name.toLowerCase().includes(q)) add('분야', x.name, { t: x.id });
  for (const r of DB.tax.regions) if (r.toLowerCase().includes(q)) add('지역', r, { r });
  for (const e of DB.events) { if (e.end >= today() && e.title.toLowerCase().includes(q)) add('행사', e.title, { id: e.id }); if (out.length >= n) break; }
  return out;
}
export function rememberSearch(q) { q = q.trim(); if (!q) return; const r = [q, ...store.get().recent.filter((x) => x !== q)].slice(0, 8); store.set({ recent: r }); }

// ── 알림 시각 · 일정 겹침 ──
export const ALARMS = [[1, '하루 전'], [2, '이틀 전'], [7, '일주일 전'], [0, '알림 없음']];
export const alarmMinutes = (days) => (days > 0 ? days * 1440 - 540 : 0);   // 시작 하루 전 오전 9시 = 900분
export const alarmOf = (id) => { const m = store.get().mine[id]; return m && m.alarm != null ? m.alarm : store.get().cal.remind; };

/** 자연어에 가까운 검색어 → 조건. '이번 달 서울 디자인 전시회' → 기간 · 지역 · 분야 · 형식 + 남은 글자 */
export function parseQuery(q) {
  const out = { forms: [], topics: [], regions: [], when: '', rest: '', hints: [] };
  let s = ' ' + q.trim() + ' ';
  const take = (word, fn, label) => { if (s.includes(word)) { s = s.replace(word, ' '); fn(); if (label) out.hints.push(label); return true; } return false; };
  for (const [w, id, n] of [['이번 주', 'week', '이번 주'], ['이번주', 'week', '이번 주'], ['이번 달', 'month', '이번 달'], ['이번달', 'month', '이번 달'], ['다음 달', 'next', '다음 달'], ['다음달', 'next', '다음 달'], ['오늘', 'today', '오늘']]) if (!out.when) take(w, () => { out.when = id; }, n);
  for (const r of DB.tax.regions) take(` ${r} `, () => out.regions.push(r), r) || take(r, () => out.regions.push(r), r);
  for (const f of DB.tax.forms) for (const part of [f.name, ...f.name.split('·')].map((x) => x.trim()).filter((x) => x.length >= 2)) if (!out.forms.includes(f.id)) take(part, () => out.forms.push(f.id), f.name);
  for (const x of DB.tax.topics) if (x.id !== 'etc') for (const part of [x.name, ...x.name.split('·')].map((y) => y.trim()).filter((y) => y.length >= 2)) if (!out.topics.includes(x.id)) take(part, () => out.topics.push(x.id), x.name);
  out.rest = s.replace(/\s+/g, ' ').replace(/(에서|열리는|하는|찾아줘|찾아|보여줘|행사|일정)/g, ' ').replace(/\s+/g, ' ').trim();
  return out;
}
