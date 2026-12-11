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
  if (!/^[\w-]+$/.test(e.id)) bad(`id 글자 ${e.id}`);   // 행사 주소 /e/<id> 에 그대로 쓰인다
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
  // 머리 태그 표준 — 방문 수집 · 광고 불러오기 두 줄이 <head> 안에 한 번씩, 이 순서로(광고 태그는 쪽에 직접 적지 않는다)
  const head = h.slice(0, h.indexOf('</head>')), iLog = head.indexOf(TAG), iAd = head.indexOf('<script src="/js/pages-ad.js" data-in="fm_u" async></script>');
  if (iLog < 0 || iAd < iLog || h.split('web-log.pages.dev/t.js').length !== 2 || h.split('/js/pages-ad.js').length !== 2 || /adsbygoogle/.test(h)) bad(`머리 태그 표준(방문 수집 · 광고 불러오기 줄) ${f}`);
  if (!/user-scalable=no/.test(h)) bad(`핀치 확대 허용 ${f}`);
}
if (!/web-log\.pages\.dev/.test(rd('_headers'))) bad('CSP 에 web-log.pages.dev 없음');
for (const f of fs.readdirSync(P('js'))) if (/\b(alert|confirm|prompt)\s*\(/.test(rd('js/' + f).replace(/ev\['prompt'\]/g, ''))) bad(`네이티브 대화상자 ${f}`);

// 화면 표준 — 화면에 RSS · 사이트맵 링크와 자료를 받은 날 · 갱신한 날을 두지 않는다(머리 태그 · robots.txt 는 무방). 기본 주소 넘기기는 쪽마다 host.js
for (const f of ['index.html', 'about.html', '404.html', ...fs.readdirSync(P('js')).map((x) => 'js/' + x)]) {
  const body = rd(f).replace(/<head>[\s\S]*?<\/head>/i, '');
  if (/<a\b[^>]*href="\/(feed\.xml|rss(\.xml)?|sitemap\.xml)"/.test(body)) bad(`화면의 RSS · 사이트맵 링크 ${f}`);
  if (/앱으로 설치<\/(a|button)>\s*<\/footer>/.test(body)) bad(`바닥글의 설치 링크 ${f}`);
  if (/자료 갱신 \$\{|fetchedAt \? esc|\.slice\(0, 10\)\} 기준/.test(body)) bad(`자료를 받은 날 · 갱신한 날 표기 ${f}`);
}
for (const f of ['index.html', 'about.html', '404.html']) if (!rd(f).includes('<script src="/js/host.js"></script>')) bad(`host.js 없음 ${f}`);
// 피드 — 사이트맵의 쪽이 모두 들어 있고, /rss 가 같은 파일로 열린다
const feed = rd('feed.xml');
for (const m of fs.readFileSync(path.join(ROOT, 'public/sitemap.xml'), 'utf8').matchAll(/<loc>([^<]+)<\/loc>/g)) if (!feed.includes(`<link>${m[1]}</link>`)) bad(`피드에 없는 쪽 ${m[1]}`);
if (!/^\/rss\s+\/feed\.xml\s+200$/m.test(rd('_redirects'))) bad('/rss 넘김 없음');
// 피드의 주소는 모두 이 사이트의 것 — 행사는 /e/<id>(첫 화면이 그 행사 창을 연다)
for (const m of feed.matchAll(/<(link|guid)[^>]*>([^<]*)<\/\1>/g)) if (!m[2].startsWith('https://fair.pages.kr/')) bad(`피드의 바깥 주소 ${m[2].slice(0, 80)}`);
for (const m of feed.matchAll(/<link>https:\/\/fair\.pages\.kr\/e\/([^<]*)<\/link>/g)) if (!/^[\w-]+$/.test(m[1])) bad(`피드의 행사 주소 ${m[1]}`);
if (!/^\/e\/\*\s+\/\s+200$/m.test(rd('_redirects'))) bad('/e/* 넘김 없음');   // 받는 쪽은 / — /index.html 로 적으면 Pages 가 그 줄을 버린다
// 로그인 — 구글로 직접 가지 않는다(공통 로그인 · 토큰 중개)
for (const f of ['src/services/account.js', 'src/lib/auth.js', 'functions/api/_middleware.js']) if (/accounts\.google\.com|oauth2\.googleapis\.com|GOOGLE_CLIENT/.test(fs.readFileSync(path.join(ROOT, f), 'utf8'))) bad(`구글 직접 로그인 코드 ${f}`);
const wr = fs.readFileSync(path.join(ROOT, 'wrangler.toml'), 'utf8');
if (!/binding = "DB"[\s\S]*smartlifeai_db/.test(wr) || !/binding = "SLA"\s+service = "backend"/.test(wr)) bad('wrangler.toml 에 공통 D1 · SLA 바인딩 없음');

// 서비스 워커 · 설치 키트 버전
const vs = new Set([...rd('index.html').matchAll(/pages-install\.js\?v=(\w+)/g)].map((m) => m[1]));
if (vs.size !== 1) bad(`설치 키트 ?v= 가 하나가 아님 ${[...vs]}`);

const man = js('manifest.webmanifest');
if (!man.description || !(man.screenshots || []).length) bad('매니페스트 description · screenshots 없음(설치 시트에 쓰인다)');
for (const s of man.screenshots || []) if (!fs.existsSync(P(s.src.slice(1)))) bad(`스크린샷 파일 없음 ${s.src}`);
for (const f of ['events.ics', 'feed.xml', 'sitemap.xml', 'data/stats.json', 'data/sources.json', 'data/history.json']) if (!fs.existsSync(P(f))) bad(`파일 없음 ${f}`);

if (errs.length) { console.error(errs.slice(0, 40).join('\n')); console.error(`검사 실패 ${errs.length}건`); process.exit(1); }
console.log(`검사 통과 — 행사 ${ev.events.length}건`);
