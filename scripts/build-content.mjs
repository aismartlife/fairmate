#!/usr/bin/env node
// 원천(public/data/src/*.json)을 합쳐 화면용 자료를 만든다 — 같은 입력이면 같은 출력(시각은 원천의 수집 시각만 쓴다).
//   public/data/events.json  public/data/sources.json  public/data/stats.json  public/data/history.json
//   public/events.ics  public/feed.xml  public/sitemap.xml  public/ai-material.json('매일 만들기'의 재료 — scripts/lib/aimat.mjs)
import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';
import { fileURLToPath } from 'node:url';
import { classify, regionOf, isNoise, TAX } from './lib/classify.mjs';
import { addDays, kstToday } from './lib/dates.mjs';
import { mergeClear, markClear, buildMaterial } from './lib/aimat.mjs';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
// 로컬 worker 는 FAIRMATE_OUT(데이터 볼륨 fairmate/)에 쓴다 — 저장소 public/ 은 건드리지 않는다
const OUT = process.env.FAIRMATE_OUT || '';
const D = (p) => OUT ? path.join(OUT, p) : path.join(ROOT, 'public/data', p);
const F = (p) => OUT ? path.join(OUT, p) : path.join(ROOT, 'public', p);
const today = process.env.FAIR_TODAY || kstToday();
const SITE = 'https://fair.pages.kr';
const KEEP_PAST = 60;      // 끝난 지 60일까지 둔다
const BAN_G = new RegExp('\\s*[\\[(]?(?:무료|유료|비영리|비상업|입장료|참가비|할인|상용|판매가|결제|구독|요금|가격)[\\])]?\\s*', 'g');
const cleanTitle = (t) => { const c = t.replace(BAN_G, ' ').replace(/\s+/g, ' ').trim(); return c.length >= 2 ? c : t; };
const BAN = /무료|유료|가격|결제|구독|요금|입장료|참가비|할인|비영리|비상업|상용|판매가/;   // 외부 노출 원칙 — 소개 글에서는 빼 둔다

const files = fs.readdirSync(D('src')).filter((f) => f.endsWith('.json')).sort();
const srcs = files.map((f) => JSON.parse(fs.readFileSync(D(`src/${f}`), 'utf8')));

const norm = (s) => String(s).toLowerCase().replace(/\([^)]*\)|\[[^\]]*\]/g, ' ').replace(/제?\s*\d+\s*(회|차|th|nd|rd|st)\b/gi, ' ').replace(/20\d\d\s*(년|년도)?/g, ' ').replace(/[^\p{L}\p{N}]+/gu, '');
const score = (r) => (r.image ? 2 : 0) + (r.venue ? 2 : 0) + (r.summary ? 2 : 0) + (r.lat ? 1 : 0) + (r.addr ? 1 : 0) + (r.host ? 1 : 0);

// 공모전은 포털마다 시작일이 달라도 접수 마감이 같으니 (제목 + 마감일)로 겹침을 합친다. 시작일을 모르는 원천은 처음 본 날로 고정해 두고(seen.json) 날마다 바뀌지 않게 한다
const isContest = (r) => /^(공모전|대외활동)/.test(r.category || '');
const seenFile = D('seen.json');
const seen = fs.existsSync(seenFile) ? JSON.parse(fs.readFileSync(seenFile, 'utf8')) : {};
const KEEP_SEEN = addDays(today, -400);
const keyOf = (r) => (isContest(r) ? `${norm(r.title)}|c|${r.end}` : `${norm(r.title)}|${r.start}`);
const byKey = new Map();
for (const s of srcs) {
  for (const r of s.rows) {
    if (isNoise(r.title) || r.end < addDays(today, -KEEP_PAST)) continue;
    if (r.startOpen) { const k = keyOf(r); seen[k] = seen[k] || today; r.start = seen[k] < r.end ? seen[k] : r.end; }
    const key = keyOf(r);
    const ref = { id: s.id, label: s.label, url: r.url };
    const cur = byKey.get(key);
    if (!cur) byKey.set(key, { ...r, srcs: [ref] });
    else {
      cur.srcs.push(ref);
      const first = r.start < cur.start ? r.start : cur.start;
      if (score(r) > score(cur)) { const keep = cur.srcs; Object.assign(cur, r, { srcs: keep }); }
      else for (const k of ['image', 'venue', 'addr', 'summary', 'host', 'lat', 'lng']) if (!cur[k] && r[k]) cur[k] = r[k];
      cur.start = first;
    }
  }
}

for (const k of Object.keys(seen)) if (k.split('|').pop() < KEEP_SEEN) delete seen[k];   // 마감이 오래 지난 기록은 버린다
fs.writeFileSync(seenFile, JSON.stringify(Object.fromEntries(Object.entries(seen).sort())) + '\n');

const rows = [...byKey.values()].map((r) => {
  const c = classify(r);
  const region = r.region && TAX.regions.includes(r.region) ? r.region : (regionOf(r.addr, r.venue, r.title) || (r.category === '해외' ? '해외' : ''));
  const e = { id: 'e' + crypto.createHash('sha1').update(keyOf(r)).digest('hex').slice(0, 9), title: cleanTitle(r.title), start: r.start, end: r.end, venue: r.venue || '', region: r.category === '해외' || r.region === '해외' ? '해외' : region, form: c.form, aud: c.audience, topics: c.topics, url: r.url, srcs: r.srcs.slice(0, 4) };
  for (const k of ['addr', 'image', 'host']) if (r[k]) e[k] = r[k];
  if (r.summary && !BAN.test(r.summary)) e.summary = r.summary;
  if (r.lat) { e.lat = r.lat; e.lng = r.lng; }
  if (r.online) e.online = true;
  if (r.startOpen) { e.so = 1; e.lc = today; }   // 시작일을 모르는 원천 — start 는 처음 본 날로 두고 화면에는 최종 확인한 날만 보인다
  return e;
}).sort((a, b) => a.start.localeCompare(b.start) || a.end.localeCompare(b.end) || a.title.localeCompare(b.title, 'ko'));
// 제목 글자만 다른 분명한 겹침은 하나로(남는 쪽의 id 는 그대로 · 사라진 id 는 same 으로 이어 준다), 기간이 분명히 이상한 행사는 chk 로 표시한다
const { events, same } = mergeClear(rows);
markClear(events);
events.sort((a, b) => a.start.localeCompare(b.start) || a.end.localeCompare(b.end) || a.title.localeCompare(b.title, 'ko'));

const updated = srcs.map((s) => s.fetchedAt).filter(Boolean).sort().pop() || '';
fs.writeFileSync(D('events.json'), JSON.stringify({ updated, today, count: events.length, events, same }) + '\n');

// AI 재료 — 곧 열리는 행사 · 형식/분야 안내와, 글자 · 날짜로 고른 같은 행사 후보 짝 · 일정 의심 후보(애매한 것만)
const material = buildMaterial(events, { today, at: updated || `${today}T00:00:00Z`, tax: TAX });
fs.writeFileSync(F('ai-material.json'), JSON.stringify(material) + '\n');

// 원천 현황
const srcInfo = srcs.map((s) => ({ id: s.id, label: s.label, group: s.group, home: s.home, count: s.count, fetchedAt: s.fetchedAt, stale: s.stale || null, kept: events.filter((e) => e.srcs.some((x) => x.id === s.id)).length }));
fs.writeFileSync(D('sources.json'), JSON.stringify({ updated, sources: srcInfo }, null, 1) + '\n');

// 통계 · 누적 기록(달별로 본 행사 수 — 지난 달은 줄지 않게 최댓값을 둔다)
const month = (d) => d.slice(0, 7);
const histFile = D('history.json');
const hist = fs.existsSync(histFile) ? JSON.parse(fs.readFileSync(histFile, 'utf8')) : { months: {} };
const cur = {};
for (const e of events) cur[month(e.start)] = (cur[month(e.start)] || 0) + 1;
for (const [m, n] of Object.entries(cur)) hist.months[m] = Math.max(hist.months[m] || 0, n);
fs.writeFileSync(histFile, JSON.stringify({ months: Object.fromEntries(Object.entries(hist.months).sort()) }) + '\n');
const tally = (f) => { const o = {}; for (const e of events) for (const v of [].concat(f(e))) if (v) o[v] = (o[v] || 0) + 1; return o; };
const stats = { updated, total: events.length, upcoming: events.filter((e) => e.end >= today).length, byForm: tally((e) => e.form), byTopic: tally((e) => e.topics), byRegion: tally((e) => e.region), byAud: tally((e) => e.aud), bySource: tally((e) => e.srcs.map((s) => s.id)), months: hist.months };
fs.writeFileSync(D('stats.json'), JSON.stringify(stats) + '\n');

// ICS — 앞으로 180일 안에 시작하거나 진행 중인 행사
const ics = (s) => String(s).replace(/\\/g, '\\\\').replace(/;/g, '\;').replace(/,/g, '\\,').replace(/\n/g, '\\n');
const dt = (d) => d.replace(/-/g, '');
const upcoming = events.filter((e) => e.end >= today && e.start <= addDays(today, 180));
const cal = ['BEGIN:VCALENDAR', 'VERSION:2.0', 'PRODID:-//FairMate//KR//', 'CALSCALE:GREGORIAN', 'X-WR-CALNAME:FairMate 행사 일정', 'X-WR-TIMEZONE:Asia/Seoul'];
for (const e of upcoming) cal.push('BEGIN:VEVENT', `UID:${e.id}@fair.pages.kr`, `DTSTAMP:${dt(e.start)}T000000Z`, `DTSTART;VALUE=DATE:${dt(e.start)}`, `DTEND;VALUE=DATE:${dt(addDays(e.end, 1))}`, `SUMMARY:${ics(e.title)}`, `LOCATION:${ics([e.venue, e.addr].filter(Boolean).join(' '))}`, `URL:${e.url}`, 'END:VEVENT');
cal.push('END:VCALENDAR');
fs.writeFileSync(F('events.ics'), cal.join('\r\n') + '\r\n');

// RSS — 사이트의 쪽(사이트맵과 같은 주소 · 분류 '메뉴')과 곧 시작하는 행사(가까운 순 60건) — 행사의 주소는 사이트 안의 행사 주소(/e/<id>)
const esc = (s) => String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
const PAGES = [['/', 'FairMate — 박람회 · 전시 · 축제 · 공모전 일정', '형식 · 분야 · 지역으로 찾는 행사 일정과 달력, 내 일정과 준비 계획'], ['/about', 'FairMate 소개', '서비스 안내와 자료를 모으는 방법']];
const soon = upcoming.filter((e) => e.start >= today).slice(0, 60);
fs.writeFileSync(F('feed.xml'), `<?xml version="1.0" encoding="UTF-8"?>\n<rss version="2.0"><channel><title>FairMate — 곧 열리는 행사</title><link>${SITE}/</link><description>박람회 · 전시회 · 학술 · 축제 일정</description><language>ko</language>\n${PAGES.map(([p, t, d]) => `<item><title>${esc(t)}</title><link>${SITE}${p}</link><guid>${SITE}${p}</guid><category>메뉴</category><description>${esc(d)}</description></item>`).join('\n')}\n${soon.map((e) => `<item><title>${esc(e.title)}</title><link>${SITE}/e/${e.id}</link><guid>${SITE}/e/${e.id}</guid><category>${esc((TAX.forms.find((x) => x.id === e.form) || {}).name || '행사')}</category><description>${esc(`${e.start}~${e.end} ${e.venue || ''}`.trim())}</description></item>`).join('\n')}\n</channel></rss>\n`);

// 사이트맵 — 화면 경로(해시 라우터라 대표 주소 하나와 안내 쪽)
if (!OUT) fs.writeFileSync(path.join(ROOT, 'public/sitemap.xml'), `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n${PAGES.map(([p]) => `<url><loc>${SITE}${p}</loc></url>`).join('\n')}\n</urlset>\n`);

console.log(`행사 ${events.length}건 (진행·예정 ${stats.upcoming}) · 원천 ${srcs.length}개 · 갱신 ${updated || '-'} · 겹침 합침 ${Object.keys(same).length} · AI 재료 ${material.items.length}건(같은 행사 후보 ${material.cases.same.length} · 일정 의심 ${material.cases.dates.length})`);
