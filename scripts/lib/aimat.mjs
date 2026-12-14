// '매일 만들기'의 재료(/ai-material.json)와 그 전에 빌드가 스스로 정하는 것 — 계약은 pages.kr 저장소 workers/STRUCTURE.md "매일 만들기".
// 같은 행사 · 일정이 의심되는 행사는 글자와 날짜로 후보만 고른다. 분명한 것은 여기서 정하고(합치기 · 표시), 애매한 것만 AI 에 묻는다(cases).
import { addDays } from './dates.mjs';

export const LIMIT = { bytes: 120000, items: 400, cases: 200, d: 160 };
const diff = (a, b) => Math.round((Date.parse(b + 'T00:00:00Z') - Date.parse(a + 'T00:00:00Z')) / 864e5);
const cut = (s, n) => { const t = String(s || '').replace(/\s+/g, ' ').trim(); return t.length > n ? t.slice(0, n - 1) + '…' : t; };
const bytes = (o) => Buffer.byteLength(JSON.stringify(o));

/** 견주기용 제목 — 괄호 · 회차 · 연도 · 기호를 뺀 글자만 */
export const plain = (s) => String(s).toLowerCase().replace(/\([^)]*\)|\[[^\]]*\]|<[^>]*>/g, ' ').replace(/제?\s*\d+\s*(회|차)(?![\p{L}\p{N}])/gu, ' ').replace(/20\d\d\s*(년도|년)?/g, ' ').replace(/[^\p{L}\p{N}]+/gu, '');
const grams = (s) => { const g = new Set(); for (let i = 0; i < s.length - 1; i++) g.add(s.slice(i, i + 2)); return g; };
const jaccard = (a, b) => { let k = 0; for (const x of a) if (b.has(x)) k++; return k / (a.size + b.size - k || 1); };
/** 제목의 숫자(연도 · 회차는 빼고) — 기수 · 차수가 다르면 다른 모집이다 */
const nums = (s) => String(s).replace(/20\d\d/g, ' ').replace(/제?\s*\d+\s*(회|차)(?![\p{L}\p{N}])/gu, ' ').match(/\d+/g) || [];
const sameNums = (a, b) => { const x = nums(a), y = nums(b); return !x.length || !y.length || x.join() === y.join(); };
const rich = (e) => e.srcs.length * 3 + (e.image ? 2 : 0) + (e.venue ? 2 : 0) + (e.summary ? 2 : 0) + (e.addr ? 1 : 0) + (e.host ? 1 : 0) + (e.lat ? 1 : 0);
/** 둘 가운데 남길 쪽 — 내용이 풍부한 쪽, 같으면 id 가 앞선 쪽(화면도 같은 규칙: public/js/daily.js) */
export const keeper = (a, b) => (rich(a) > rich(b) || (rich(a) === rich(b) && a.id < b.id) ? [a, b] : [b, a]);
const isContest = (e) => e.form === 'contest';
const regionOk = (a, b) => !a.region || !b.region || a.region === b.region;

/**
 * 분명히 같은 행사를 합친다 — 괄호 · 회차 · 연도를 뺀 제목이 같고, 공모전은 마감일이, 그 밖은 시작일이 같고, 지역이 어긋나지 않을 때.
 * 남는 쪽의 id 는 그대로 두고(행사 주소 · 담아 둔 기록이 이어지게), 사라진 id → 남은 id 를 same 으로 돌려준다.
 */
export function mergeClear(events) {
  const by = new Map(), same = {}, gone = new Set();
  for (const e of events) {
    const p = plain(e.title);
    if (p.length < 4) continue;
    const k = isContest(e) ? `${p}|c|${e.end}` : `${p}|${e.start}`;
    const cur = by.get(k);
    if (!cur) { by.set(k, e); continue; }
    if (isContest(cur) !== isContest(e) || !regionOk(cur, e)) continue;
    const [keep, drop] = keeper(cur, e);
    absorb(keep, drop);
    same[drop.id] = keep.id; gone.add(drop.id); by.set(k, keep);
  }
  for (const [from, to] of Object.entries(same)) if (same[to]) same[from] = same[to];
  return { events: events.filter((e) => !gone.has(e.id)), same };
}
/** drop 의 출처 · 빈 칸을 keep 에 옮긴다. 공모전의 시작일은 이른 쪽(포털마다 다르다) */
export function absorb(keep, drop) {
  for (const s of drop.srcs) if (keep.srcs.length < 4 && !keep.srcs.some((x) => x.url === s.url)) keep.srcs.push(s);
  for (const k of ['image', 'venue', 'addr', 'summary', 'host', 'region']) if (!keep[k] && drop[k]) keep[k] = drop[k];
  if (!keep.lat && drop.lat) { keep.lat = drop.lat; keep.lng = drop.lng; }
  if (isContest(keep) && drop.start < keep.start) keep.start = drop.start;
  return keep;
}

// 며칠 안에 끝나는 것이 보통인 형식만 기간을 본다 — 축제 · 전시 · 공모전의 긴 기간은 흔하고, 화면이 '상시·장기 운영'으로 따로 보인다
const LONG = { trade: 21, fair: 21, expo: 60, conference: 21, convention: 21, show: 30 };
const CLEAR_LONG = 3650;   // 십 년을 넘는 기간은 묻지 않고 표시한다
/** 일정이 분명히 이상한 행사에 chk 를 단다(고치지 않는다 — 원천 값 그대로 두고 화면이 '확인 필요'로 보인다) */
export function markClear(events) {
  for (const e of events) { if (diff(e.start, e.end) > CLEAR_LONG) e.chk = 'long'; else delete e.chk; }
  return events;
}
/** 일정이 의심되는 까닭(없으면 '') — 애매한 것만. 분명한 것은 markClear 가 맡는다 */
export function doubt(e) {
  if (e.chk) return '';
  const span = diff(e.start, e.end), ys = [...new Set(e.title.match(/20\d\d/g) || [])], y0 = e.start.slice(0, 4), y1 = e.end.slice(0, 4);
  if (ys.length && !ys.some((y) => y >= y0 && y <= y1)) {
    // 다음 해 이름을 단 연말 행사 · 모집(2027 신춘문예, 2027학년도 입학 박람회)은 흔하다
    const next = ys.every((y) => +y === +y1 + 1) && (isContest(e) || +e.start.slice(5, 7) >= 10 || /학년도|모집|공모|선발/.test(e.title));
    if (!next) return `제목의 연도(${ys.join(' · ')})와 일정의 연도(${y0 === y1 ? y0 : `${y0}~${y1}`})가 다름`;
  }
  const mm = e.title.match(/(?<!\d)(1[0-2]|[1-9])월/);
  if (mm && !isContest(e) && span < 300) {
    const m = +mm[1]; let ok = false;
    for (let d = e.start.slice(0, 7); d <= e.end.slice(0, 7); d = addDays(`${d}-28`, 7).slice(0, 7)) if (+d.slice(5) === m) { ok = true; break; }
    if (!ok) return `제목의 달(${m}월)이 일정에 없음`;
  }
  if (LONG[e.form] && span > LONG[e.form] && !/상시|수시|연중|상설|오픈런|open ?run/i.test(e.title)) return `기간이 ${span + 1}일로 이 형식치고 아주 김`;
  return '';
}

const line = (e, formName) => [cut(e.title, 44), e.start === e.end ? e.start : `${e.start}~${e.end}`, cut([e.region, e.venue].filter(Boolean).join(' '), 22) || '장소 미상', formName(e.form), cut(e.srcs.map((s) => s.label).join('+'), 16)].join(' · ');

/** 같은 행사 후보 짝 — 기간이 겹치고 제목이 닮았는데 mergeClear 가 합치지 못한 것. id 는 두 행사 id 를 정렬해 a~b */
export function samePairs(list, formName) {
  const N = list.map((e) => { const p = plain(e.title); return { e, p, g: grams(p) }; }).filter((x) => x.p.length >= 4);
  const out = [];
  for (let i = 0; i < N.length; i++) for (let j = i + 1; j < N.length; j++) {
    const a = N[i], b = N[j];
    if (a.e.start > b.e.end || b.e.start > a.e.end || !regionOk(a.e, b.e) || !sameNums(a.e.title, b.e.title)) continue;
    const eq = a.p === b.p, inc = !eq && Math.min(a.p.length, b.p.length) >= 6 && (a.p.includes(b.p) || b.p.includes(a.p));
    const s = eq ? 1 : jaccard(a.g, b.g);
    if (!eq && !inc && (s < 0.55 || isContest(a.e) !== isContest(b.e))) continue;
    const [x, y] = a.e.id < b.e.id ? [a.e, b.e] : [b.e, a.e];
    out.push({ id: `${x.id}~${y.id}`, text: `A: ${line(x, formName)} / B: ${line(y, formName)}`, s: s + (inc ? 0.3 : 0), at: x.start < y.start ? x.start : y.start });
  }
  return out.sort((p, q) => q.s - p.s || p.at.localeCompare(q.at) || p.id.localeCompare(q.id)).map(({ id, text }) => ({ id, text }));
}

/**
 * 재료 — items: 곧 열리거나 열리고 있는 행사(g soon) + 형식 · 분야 안내(g type) + 행사 용어(g term), cases: same(같은 행사 후보 짝) · dates(일정 의심 후보)
 * @param {object[]} events 화면용 행사(합치기 · 표시가 끝난 것)
 */
export function buildMaterial(events, { today, at, tax }) {
  const formName = (id) => (tax.forms.find((f) => f.id === id) || {}).name || '행사';
  const topicName = (id) => (tax.topics.find((t) => t.id === id) || {}).name || '';
  const up = events.filter((e) => e.end >= today);
  // 곧: 14일 안에 시작하거나, 진행 중이면서 14일 안에 끝나는 행사(공모전은 마감 14일 안). 여러 곳에 소개된 것 · 그림 있는 것 먼저
  const near = up.filter((e) => !e.chk && diff(e.start, e.end) <= 120 && (isContest(e) ? diff(today, e.end) <= 14 : (e.start > today ? diff(today, e.start) <= 14 : diff(today, e.end) <= 14)));
  const soon = near.sort((a, b) => rich(b) - rich(a) || a.start.localeCompare(b.start) || a.id.localeCompare(b.id)).slice(0, 160)
    .sort((a, b) => a.start.localeCompare(b.start) || a.id.localeCompare(b.id))
    .map((e) => ({ id: e.id, t: cut(e.title, 60), d: cut([isContest(e) ? `접수 마감 ${e.end}` : e.start === e.end ? e.start : `${e.start}~${e.end}`, [e.region, e.venue].filter(Boolean).join(' '), formName(e.form), e.topics.map(topicName).filter(Boolean).join('·'), e.srcs.length > 1 ? `${e.srcs.length}곳에 소개` : ''].filter(Boolean).join(' · '), LIMIT.d), u: `/e/${e.id}`, g: 'soon' }));
  const d30 = up.filter((e) => e.start <= addDays(today, 30));
  const type = [
    ...tax.forms.map((f) => ({ id: `form-${f.id}`, t: `${f.name} 일정`, d: cut(`${f.desc} 30일 안 ${d30.filter((e) => e.form === f.id).length}건`, LIMIT.d), u: `/#/explore?f=${f.id}`, g: 'type' })),
    ...tax.topics.filter((t) => t.id !== 'etc').map((t) => ({ id: `topic-${t.id}`, t: `${t.name} 행사`, d: `분야 ${t.name} · 30일 안 ${d30.filter((e) => e.topics.includes(t.id)).length}건`, u: `/#/explore?t=${t.id}`, g: 'type' })),
    { id: 'guide-check', t: '준비 체크리스트', d: '관람 · 부스 참가 · 학술 발표를 앞두고 챙길 것을 단계별로 점검', u: '/#/guide?tab=check', g: 'type' },
    { id: 'guide-terms', t: '행사 용어 사전', d: '사전 등록 · 바이어 · 초록 · 포스터 발표처럼 행사에서 쓰는 말 풀이', u: '/#/guide?tab=terms', g: 'type' },
    { id: 'calendar', t: '행사 달력', d: '월 · 주 · 일 · 타임라인으로 보는 행사 일정과 내 일정', u: '/#/calendar', g: 'type' },
  ];
  // 행사 용어 풀이의 재료 — 가이드의 용어 사전(taxonomy glossary) 그대로(g term, 글 한 편에 16개까지)
  const term = (tax.glossary || []).slice(0, 16).map((g, i) => ({ id: `term-${i + 1}`, t: cut(g.t, 40), d: cut(g.d, LIMIT.d), u: '/#/guide?tab=terms', g: 'term' }));
  const near90 = up.filter((e) => e.start <= addDays(today, 90));
  const dates = near90.map((e) => ({ e, why: doubt(e) })).filter((x) => x.why).sort((a, b) => a.e.start.localeCompare(b.e.start) || a.e.id.localeCompare(b.e.id))
    .map(({ e, why }) => ({ id: e.id, text: `${line(e, formName)} — 의심: ${why}` }));
  const mat = { at, items: [...soon, ...type, ...term].slice(0, LIMIT.items), cases: { same: samePairs(near90, formName).slice(0, LIMIT.cases), dates: dates.slice(0, LIMIT.cases) } };
  // 크기 한도 — 넘치면 뒤쪽(덜 급한 것)부터 덜어 낸다
  while (bytes(mat) > LIMIT.bytes) {
    const big = [mat.cases.same, mat.cases.dates].sort((a, b) => b.length - a.length)[0];
    if (big.length > 20) big.length -= 10;
    else { const i = mat.items.findLastIndex((x) => x.g === 'soon'); if (i < 0) break; mat.items.splice(i, 1); }
  }
  return mat;
}
