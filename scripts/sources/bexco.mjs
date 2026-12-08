// 벡스코(부산) — 행사일정 목록(서버 렌더링 GET, 쪽 번호 page). 지금 열리고 있거나 앞으로 열릴 행사부터 나온다. 유형: 전시 · 회의 · 이벤트.
import { strip, abs } from '../lib/http.mjs';
import { valid } from '../lib/dates.mjs';

const BASE = 'https://www.bexco.co.kr';
const LIST = `${BASE}/kor/CMS/EventScheduleMgr/list.do?mCode=MN214`;

export default {
  id: 'bexco',
  label: '벡스코',
  group: 'venue',
  home: LIST,
  async collect({ get, log }) {
    const rows = [], seen = new Set();
    for (let page = 1; page <= 40; page++) {
      const html = await get(`${LIST}&page=${page}`);
      const items = html.split(/<li>\s*<a href="\/kor\/CMS\/EventScheduleMgr\/view\.do/).slice(1);
      let fresh = 0;
      for (const it of items) {
        const seq = (/event_seq=(\d+)/.exec(it) || [])[1];
        const title = strip((/<span class="subject">([\s\S]*?)<\/span>/.exec(it) || [])[1]);
        const m = /<span class="date">\s*(\d{4}-\d\d-\d\d)\s*~\s*(\d{4}-\d\d-\d\d)/.exec(it);
        if (!seq || !title || !m || !valid(m[1]) || !valid(m[2]) || seen.has(seq)) continue;
        seen.add(seq); fresh++;
        const img = (/<img src="([^"]+)"/.exec(it) || [])[1] || '';
        rows.push({
          sid: seq, title, start: m[1], end: m[2],
          venue: `벡스코 ${strip((/<span class="place">([\s\S]*?)<\/span>/.exec(it) || [])[1])}`.trim(),
          addr: '부산광역시 해운대구 APEC로 55', region: '부산',
          url: `${BASE}/kor/CMS/EventScheduleMgr/view.do?mCode=MN214&event_seq=${seq}`,
          image: /noimg/.test(img) ? '' : abs(img, BASE),
          category: strip((/<span class="eventIcon[^"]*">([\s\S]*?)<\/span>/.exec(it) || [])[1]),
        });
      }
      if (!fresh) break;
    }
    log(`${rows.length}건`);
    return rows;
  },
};
