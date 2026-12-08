// 엑스코(대구) — 전체 행사 일정 표(연도별 서버 렌더링, 쪽 없음). 열: 번호 · 구분 · 행사명 · 주최 · 문의 · 기간. 상세 쪽이 따로 없어 목록 주소로 잇는다.
// robots.txt 는 /Develop/ · /data/ 등만 막는다. 공연(콘서트 · 뮤지컬)은 행사 일정 성격이 달라 뺀다.
import { strip } from '../lib/http.mjs';
import { valid } from '../lib/dates.mjs';

const BASE = 'https://www.exco.co.kr/schedule/schedule_list.html';
const SKIP = /콘서트|뮤지컬|공연|연극|팬미팅/;

export default {
  id: 'exco',
  label: '엑스코',
  group: 'venue',
  home: BASE,
  async collect({ get, today, log }) {
    const y = +today.slice(0, 4);
    const rows = [];
    for (const year of [y, y + 1]) {
      const html = await get(`${BASE}?syear=${year}`);
      for (const tr of html.split('<tr>').slice(1)) {
        const td = [...tr.matchAll(/<td[^>]*>([\s\S]*?)<\/td>/g)].map((m) => strip(m[1].replace(/<EndAnd>/g, ' ')));
        if (td.length < 6) continue;
        const [, cate, title, host, , period] = td;
        const m = /(\d{4}-\d\d-\d\d)\s*~\s*(\d{4}-\d\d-\d\d)/.exec(period.replace(/\s+/g, ' '));
        if (!title || !m || !valid(m[1]) || !valid(m[2]) || SKIP.test(cate) || SKIP.test(title)) continue;
        rows.push({
          sid: `${m[1]}-${title}`, title, start: m[1], end: m[2],
          venue: '엑스코', addr: '대구광역시 북구 엑스코로 10', region: '대구',
          url: `${BASE}?syear=${year}`, host: host.replace(/\s+/g, ' ').trim(), category: cate,
        });
      }
    }
    log(`${rows.length}건`);
    return rows;
  },
};
