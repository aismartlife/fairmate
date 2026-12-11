// 날마다 받는 AI 결과를 자료에 얹는다 — 같은 행사 합치기 · 일정 확인 표시 · 눈여겨볼 행사 차례 · 읽을거리.
// 계약은 pages.kr 저장소 workers/STRUCTURE.md "매일 만들기". 받지 못하면 아무것도 바꾸지 않고 화면의 자리도 숨는다. 받은 글은 화면에 textContent 로만 넣는다.
export const AI = { at: '', note: '', picks: null, articles: [], rank: new Map() };

const COPY = 'https://data.pages.kr/data/daily/fair.json';   // 로컬 worker 가 하루 몇 번 받아 올리는 사본(정적 파일)
const LIVE = 'https://sla.pages.kr/ai/fair.json';            // 사본이 없거나 오래됐을 때만 한 번
const FRESH = 36 * 3600e3;
const good = (x) => !!x && typeof x === 'object' && x.site === 'fair' && Array.isArray(x.items);
async function get(url, ms = 3500) {
  const c = new AbortController(), t = setTimeout(() => c.abort(), ms);
  try { const r = await fetch(url, { signal: c.signal, cache: 'no-cache' }); return r.ok ? await r.json() : null; } catch { return null; } finally { clearTimeout(t); }
}
export async function fetchDaily(now = Date.now()) {
  let d = await get(COPY);
  if (!good(d) || !(now - Date.parse(d.at) < FRESH)) { const live = await get(LIVE); if (good(live) && (!good(d) || String(live.at) > String(d.at))) d = live; }
  return good(d) ? d : null;
}

const txt = (s, n) => String(s == null ? '' : s).replace(/\s+/g, ' ').trim().slice(0, n);
const inner = (u) => (typeof u === 'string' && /^\/(?!\/)/.test(u) ? u : '');   // 이 사이트 안의 경로일 때만 링크로 쓴다
const days = (a, b) => Math.round((Date.parse(b + 'T00:00:00Z') - Date.parse(a + 'T00:00:00Z')) / 864e5);
const rich = (e) => e.srcs.length * 3 + (e.image ? 2 : 0) + (e.venue ? 2 : 0) + (e.summary ? 2 : 0) + (e.addr ? 1 : 0) + (e.host ? 1 : 0) + (e.lat ? 1 : 0);
/** 둘 가운데 남길 쪽 — 내용이 풍부한 쪽, 같으면 id 가 앞선 쪽(빌드와 같은 규칙: scripts/lib/aimat.mjs) */
export const keeper = (a, b) => (rich(a) > rich(b) || (rich(a) === rich(b) && a.id < b.id) ? [a, b] : [b, a]);
const span = (e) => (e.start === e.end ? e.start : `${e.start} ~ ${e.end}`);

/** 일정 확인이 필요한 까닭 한 줄(없으면 '') */
export function chkText(e) {
  if (e.chk === 'long') return '기간이 아주 길게 올라와 있어요.';
  if (e.chk === 'differ') return `다른 출처에는 ${e.alt} 로 올라와 있어요.`;
  if (e.chk === 'ai') return e.chkWhy || '제목과 일정이 어긋나 보여요.';
  return '';
}

function article(x) {
  const a = { id: txt(x.id, 60), kind: txt(x.kind, 20), label: txt(x.label, 30), title: txt(x.title, 90), lead: txt(x.lead, 300),
    sections: (Array.isArray(x.sections) ? x.sections : []).slice(0, 5).map((s) => ({ h: txt(s && s.h, 80), p: txt(s && s.p, 1200) })).filter((s) => s.p),
    tips: (Array.isArray(x.tips) ? x.tips : []).slice(0, 6).map((t) => txt(t, 160)).filter(Boolean),
    refs: (Array.isArray(x.refs) ? x.refs : []).slice(0, 4).map((r) => ({ t: txt(r && r.t, 60), u: inner(r && r.u) })).filter((r) => r.t && r.u) };
  return /^[\w-]+$/.test(a.id) && a.title && a.sections.length ? a : null;
}

/**
 * 결과를 자료(DB)에 얹는다.
 * - verdicts.same 이 yes 인 짝은 한 행사로: 풍부한 쪽을 남기고 출처 · 빈 칸을 옮긴다. 사라진 id 는 남은 행사로 이어진다(담아 둔 기록 · 행사 주소). 두 쪽의 날짜가 다르면 '일정 확인 필요'
 * - verdicts.dates 가 yes 인 행사는 '일정 확인 필요'(원천 값은 그대로 둔다)
 * - 가장 새 picks(사흘 안)의 차례가 눈여겨볼 행사 · 달력 칸의 우선순위가 된다
 */
export function applyDaily(DB, d, today) {
  AI.at = ''; AI.note = ''; AI.picks = null; AI.articles = []; AI.rank = new Map();
  if (!good(d)) return AI;
  const V = d.verdicts && typeof d.verdicts === 'object' ? d.verdicts : {};
  const gone = new Set();
  for (const [pair, v] of Object.entries(V.same || {})) {
    if (!v || v.yes !== true) continue;
    const ids = pair.split('~');
    if (ids.length !== 2) continue;
    const a = DB.byId.get(ids[0]), b = DB.byId.get(ids[1]);
    if (!a || !b || a === b) continue;
    const [keep, drop] = keeper(a, b), contest = keep.form === 'contest';
    if (drop.end !== keep.end || (!contest && drop.start !== keep.start)) { if (!keep.chk) { keep.chk = 'differ'; keep.alt = span(drop); } }
    for (const s of drop.srcs) if (keep.srcs.length < 4 && !keep.srcs.some((x) => x.url === s.url)) keep.srcs.push(s);
    for (const k of ['image', 'venue', 'addr', 'summary', 'host', 'region']) if (!keep[k] && drop[k]) keep[k] = drop[k];
    if (contest && drop.start < keep.start) keep.start = drop.start;
    gone.add(drop.id);
    for (const [id, e] of DB.byId) if (e === drop) DB.byId.set(id, keep);
  }
  if (gone.size) DB.events = DB.events.filter((e) => !gone.has(e.id));
  for (const [id, v] of Object.entries(V.dates || {})) {
    const e = v && v.yes === true ? DB.byId.get(id) : null;
    if (e && !e.chk) { e.chk = 'ai'; e.chkWhy = txt(v.why, 120); }
  }
  const p = d.items.find((x) => x && x.type === 'picks' && Array.isArray(x.list));
  if (p && /^\d{4}-\d{2}-\d{2}$/.test(p.day || '') && Math.abs(days(p.day, today)) <= 2) {
    const seen = new Set(), list = [];
    for (const x of p.list) { const e = x && DB.byId.get(x.id); if (e && !seen.has(e.id) && e.end >= today && !e.chk) { seen.add(e.id); list.push({ e, why: txt(x.why, 80) }); } }
    if (list.length) { AI.picks = { label: txt(p.label || p.title, 30) || '눈여겨볼 행사', list }; AI.rank = new Map(list.map((x, i) => [x.e.id, i])); }
  }
  AI.articles = d.items.filter((x) => x && x.type === 'article').map(article).filter(Boolean);
  AI.note = txt(d.note, 120); AI.at = String(d.at || '');
  return AI;
}
