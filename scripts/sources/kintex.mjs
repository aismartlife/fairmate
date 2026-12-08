// 킨텍스 — 행사 일정 목록(GET). 검색 기간은 searchStartDt · searchEndDt, 한 쪽에 몰려 나온다.
import { strip, abs } from '../lib/http.mjs';
import { range, addDays } from '../lib/dates.mjs';

const BASE = 'https://www.kintex.com/web/ko/event/list.do';

export default {
  id: 'kintex',
  label: '킨텍스',
  group: 'venue',
  home: BASE,
  async collect({ get, today, log }) {
    const rows = [];
    const seen = new Set();
    for (let page = 1; page <= 20; page++) {
      const html = await get(`${BASE}?pageIndex=${page}&pageUnit=9&searchStartDt=${addDays(today, -30)}&searchEndDt=${addDays(today, 365)}&searchType=`);
      const cells = html.split('grid-frame-cell').slice(1).filter((c) => /fnView\('\.\/view\.do'/.test(c));
      let fresh = 0;
      for (const c of cells) {
        const seq = (c.match(/fnView\('\.\/view\.do',\s*(\d+)/) || [])[1];
        if (!seq || seen.has(seq)) continue;
        seen.add(seq); fresh++;
        const title = strip((c.match(/item-subject">([\s\S]*?)<\/div>/) || [])[1]);
        const [start, end] = range((c.match(/item-date">([^<]*)</) || [])[1]);
        if (!title || !start) continue;
        const halls = strip((c.match(/item-client">([\s\S]*?)<\/div>/) || [])[1]).replace(/\s*,\s*/g, ', ').replace(/,\s*$/, '');
        const img = (c.match(/<img[^>]*\ssrc="([^"]+)"/) || [])[1] || '';
        rows.push({
          sid: seq, title, start, end,
          venue: halls ? `킨텍스 ${halls}` : '킨텍스',
          addr: '경기도 고양시 일산서구 킨텍스로 217-60',
          region: '경기',
          url: abs(`./view.do?seq=${seq}`, BASE),
          image: img && !/tmp\/thum_/.test(img) ? abs(img, BASE) : '',
          category: strip((c.match(/event-label-ko">([^<]*)</) || [])[1]),
        });
      }
      if (!fresh) break;
    }
    log(`${rows.length}건`);
    return rows;
  },
};
