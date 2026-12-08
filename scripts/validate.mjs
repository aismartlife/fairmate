// 검사 — 배포 전 한 번. 어긋나면 종료 코드 1.
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { valid } from './lib/dates.mjs';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const OUT = process.env.FAIRMATE_OUT || '';   // 로컬 worker 산출물 검사 — 자료 파일만 그쪽에서 읽는다
const P = (f) => OUT && /^(data\/(events|stats|sources|history)\.json|events\.ics|feed\.xml)$/.test(f) ? path.join(OUT, f.replace(/^data\//, '')) : path.join(ROOT, 'public', f);
const errs = [];
const bad = (m) => errs.push(m);
const rd = (f) => fs.readFileSync(P(f), 'utf8');
const js = (f) => JSON.parse(rd(f));

const tax = js('data/taxonomy.json');
const forms = new Set(tax.forms.map((x) => x.id));
const topics = new Set(tax.topics.map((x) => x.id));
const ev = js('data/events.json');
const ids = new Set();
for (const e of ev.events) {
  if (ids.has(e.id)) bad(`id 중복 ${e.id}`);
  ids.add(e.id);
  if (!e.title) bad(`제목 없음 ${e.id}`);
  if (!valid(e.start) || !valid(e.end) || e.end < e.start) bad(`날짜 ${e.id} ${e.start}~${e.end}`);
  if (!forms.has(e.form)) bad(`형식 ${e.id} ${e.form}`);
  for (const t of e.topics) if (!topics.has(t)) bad(`분야 ${e.id} ${t}`);
  if (!/^https?:\/\//.test(e.url || '')) bad(`주소 ${e.id}`);
}
if (!ev.events.length) bad('행사 0건');

// 영리 표현 금지 — 화면 글과 자료
const BANNED = /유료|무료|가격|결제|구독|요금|입장료|참가비|참가 ?신청비|할인|티켓 ?판매|상용|비영리|비상업/;
for (const f of ['index.html', 'about.html', '404.html', 'manifest.webmanifest', ...fs.readdirSync(P('js')).map((x) => 'js/' + x), 'data/taxonomy.json']) {
  const m = rd(f).match(BANNED);
  if (m) bad(`영리 표현 '${m[0]}' → ${f}`);
}
for (const e of ev.events) if (BANNED.test(`${e.title} ${e.summary || ''}`)) bad(`요약 영리 표현 ${e.id}`);

// 모든 쪽의 방문 수집 한 줄 · 네이티브 대화상자 금지 · 핀치 확대 금지
const TAG = '<script src="https://web-log.pages.dev/t.js" defer></script>';
for (const f of ['index.html', 'about.html', '404.html']) {
  const h = rd(f);
  if (!h.includes(TAG)) bad(`web-log 한 줄 없음 ${f}`);
  if (!/user-scalable=no/.test(h)) bad(`핀치 확대 허용 ${f}`);
}
if (!/web-log\.pages\.dev/.test(rd('_headers'))) bad('CSP 에 web-log.pages.dev 없음');
for (const f of fs.readdirSync(P('js'))) if (/\b(alert|confirm|prompt)\s*\(/.test(rd('js/' + f).replace(/ev\['prompt'\]/g, ''))) bad(`네이티브 대화상자 ${f}`);

// 서비스 워커 · 설치 키트 버전
const vs = new Set([...rd('index.html').matchAll(/pages-install\.js\?v=(\w+)/g)].map((m) => m[1]));
if (vs.size !== 1) bad(`설치 키트 ?v= 가 하나가 아님 ${[...vs]}`);

const man = js('manifest.webmanifest');
if (!man.description || !(man.screenshots || []).length) bad('매니페스트 description · screenshots 없음(설치 시트에 쓰인다)');
for (const s of man.screenshots || []) if (!fs.existsSync(P(s.src.slice(1)))) bad(`스크린샷 파일 없음 ${s.src}`);
for (const f of ['events.ics', 'feed.xml', 'sitemap.xml', 'data/stats.json', 'data/sources.json', 'data/history.json']) if (!fs.existsSync(P(f))) bad(`파일 없음 ${f}`);

if (errs.length) { console.error(errs.slice(0, 40).join('\n')); console.error(`검사 실패 ${errs.length}건`); process.exit(1); }
console.log(`검사 통과 — 행사 ${ev.events.length}건`);
