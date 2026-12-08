// 해외 주요 박람회 — 각 공식 사이트가 첫 화면에 알리는 '다음 개최일'만 읽는다(날짜를 못 읽은 곳은 버린다).
// 위키·목록 사이트는 쓰지 않는다. 구조가 바뀌어 못 읽으면 그 박람회만 빠진다.
import net from 'node:net';
import { pad, valid } from '../lib/dates.mjs';

// 일부 독일 사이트는 IPv6 가 막힌 환경에서 기본 250ms 대기로는 연결이 안 된다 — 넉넉히 기다린다
try { net.setDefaultAutoSelectFamilyAttemptTimeout(3000); } catch { /* 구버전 Node */ }

const FAIRS = [
  { id: 'ces', title: 'CES', url: 'https://www.ces.tech/', venue: 'Las Vegas, 미국', yearFrom: /CES\s+(20\d\d)/, cityAfter: /Las Vegas/ },
  { id: 'mwc-barcelona', title: 'MWC Barcelona', url: 'https://www.mwcbarcelona.com/', venue: 'Fira Gran Via, Barcelona, 스페인' },
  { id: 'ifa-berlin', title: 'IFA Berlin', url: 'https://www.ifa-berlin.com/', venue: 'Messe Berlin, Berlin, 독일' },
  { id: 'computex', title: 'COMPUTEX Taipei', url: 'https://www.computex.biz/', venue: 'Taipei, 대만' },
  { id: 'hannover-messe', title: 'HANNOVER MESSE', url: 'https://www.hannovermesse.de/en/', venue: 'Hannover, 독일' },
  { id: 'frankfurter-buchmesse', title: 'Frankfurter Buchmesse', url: 'https://www.buchmesse.de/en', venue: 'Frankfurt am Main, 독일' },
  { id: 'gamescom', title: 'gamescom', url: 'https://www.gamescom.global/en', venue: 'Cologne, 독일' },
  { id: 'itb-berlin', title: 'ITB Berlin', url: 'https://www.itb.com/en/', venue: 'Messe Berlin, Berlin, 독일' },
  { id: 'medica', title: 'MEDICA', url: 'https://www.medica-tradefair.com/', venue: 'Düsseldorf, 독일' },
  { id: 'bologna-childrens-book-fair', title: "Bologna Children's Book Fair", url: 'https://www.bolognachildrensbookfair.com/', venue: 'Bologna, 이탈리아' },
];

const MONTHS = { jan: 1, feb: 2, mar: 3, apr: 4, may: 5, jun: 6, jul: 7, aug: 8, sep: 9, oct: 10, nov: 11, dec: 12, gen: 1, mag: 5, giu: 6, lug: 7, ago: 8, set: 9, ott: 10, dic: 12 };
const mnum = (s) => MONTHS[String(s).slice(0, 3).toLowerCase()] || 0;
const MON = '(?:Jan|Feb|Mar|Apr|May|Jun|Jul|Aug|Sep|Oct|Nov|Dec|Gen|Mag|Giu|Lug|Ago|Set|Ott|Dic)[a-z]*';
const DASH = '\\s*[-–—]\\s*';
const iso = (y, m, d) => { const s = `${y}-${pad(m)}-${pad(d)}`; return m && valid(s) ? s : ''; };

/** 글에서 '날짜 범위'를 나온 차례대로 모두 읽는다. year 가 없는 모양('January 6-9')은 yearHint 가 있을 때만 */
function findRanges(text, yearHint) {
  const out = [];
  const add = (idx, s, e) => { if (s && e && e >= s) out.push({ idx, s, e }); };
  for (const m of text.matchAll(new RegExp(`(\\d{1,2})\\.?${DASH}(\\d{1,2})\\.?\\s+(${MON}),?\\s+(20\\d\\d)`, 'g'))) add(m.index, iso(m[4], mnum(m[3]), m[1]), iso(m[4], mnum(m[3]), m[2]));
  for (const m of text.matchAll(new RegExp(`(${MON})\\.?\\s+(\\d{1,2})${DASH}(\\d{1,2}),?\\s+(20\\d\\d)`, 'g'))) add(m.index, iso(m[4], mnum(m[1]), m[2]), iso(m[4], mnum(m[1]), m[3]));
  for (const m of text.matchAll(new RegExp(`(\\d{1,2})\\s+(${MON})${DASH}(\\d{1,2})\\s+(${MON})\\s+(20\\d\\d)`, 'g'))) add(m.index, iso(m[5], mnum(m[2]), m[1]), iso(m[5], mnum(m[4]), m[3]));
  if (yearHint) for (const m of text.matchAll(new RegExp(`(${MON})\\.?\\s+(\\d{1,2})${DASH}(\\d{1,2})(?!\\d|,?\\s+20)`, 'g'))) add(m.index, iso(yearHint, mnum(m[1]), m[2]), iso(yearHint, mnum(m[1]), m[3]));
  return out.sort((a, b) => a.idx - b.idx);
}

export default {
  id: 'global',
  label: '해외 주요 박람회(공식 사이트)',
  group: 'portal',
  home: 'https://www.ces.tech/',
  async collect({ get, today, log }) {
    const rows = [];
    for (const f of FAIRS) {
      try {
        const html = await get(f.url);
        const metas = [...html.matchAll(/<meta[^>]+content="([^"]{10,400})"/gi)].map((m) => m[1]).join(' . ');
        const body = html.replace(/<script[\s\S]*?<\/script>|<style[\s\S]*?<\/style>/gi, ' ').replace(/<[^>]+>/g, ' ').replace(/&nbsp;/g, ' ').replace(/&#8211;|&ndash;/g, '–').replace(/\s+/g, ' ');
        const text = `${metas} . ${body}`;
        let yearHint = '';
        if (f.yearFrom) { const ys = [...text.matchAll(new RegExp(f.yearFrom.source, 'g'))].map((m) => +m[1]); yearHint = ys.length ? String(Math.max(...ys)) : ''; }
        // 오늘 이후에 끝나는 첫 범위(사이트가 지난 회 · 먼 훗날 일정을 함께 적어도 가장 가까운 다음 개최일)
        const hit = findRanges(text, yearHint).find((r) => r.e >= today && r.s <= `${+today.slice(0, 4) + 2}-12-31`);
        if (!hit) { log(`${f.id}: 날짜를 못 읽어 건너뜀`); continue; }
        rows.push({
          sid: `${f.id}-${hit.s.slice(0, 4)}`,
          title: `${f.title} ${hit.s.slice(0, 4)}`,
          start: hit.s, end: hit.e,
          venue: f.venue, region: '해외',
          url: f.url, category: '해외',
          summary: '공식 사이트에 안내된 다음 개최일',
        });
      } catch (e) { log(`${f.id}: ${e.message}`); }
    }
    log(`${rows.length}건`);
    return rows;
  },
};
