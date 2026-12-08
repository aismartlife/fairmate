// 세텍(SETEC) — 전시회 세부일정 목록(GET). 개최기간은 searchSDate · searchEDate, 쪽은 pageIndex.
import { strip, abs } from '../lib/http.mjs';
import { range, addDays } from '../lib/dates.mjs';

const BASE = 'https://www.setec.or.kr/front/schedule/list.do';

export default {
  id: 'setec',
  label: '세텍(SETEC)',
  group: 'venue',
  home: BASE,
  async collect({ get, today, log }) {
    const rows = [];
    const seen = new Set();
    for (let page = 1; page <= 30; page++) {
      const html = await get(`${BASE}?searchSDate=${addDays(today, -30)}&searchEDate=${addDays(today, 365)}&pageIndex=${page}`);
      const items = html.split(/fn_view\('/).slice(1);
      let fresh = 0;
      for (const it of items) {
        const id = (it.match(/^(\d+)/) || [])[1];
        if (!id || seen.has(id)) continue;
        seen.add(id); fresh++;
        const title = strip((it.match(/<strong>([\s\S]*?)<\/strong>/) || [])[1]);
        const [start, end] = range((it.match(/기간\s*:\s*([^<]*)</) || [])[1]);
        if (!title || !start) continue;
        const place = strip((it.match(/장소\s*:\s*([^<]*)</) || [])[1]);
        const img = (it.match(/<img[^>]*\ssrc="([^"]+)"/) || [])[1] || '';
        rows.push({
          sid: id, title, start, end,
          venue: place ? `세텍 ${place}` : '세텍',
          addr: '서울특별시 강남구 남부순환로 3104',
          region: '서울',
          url: `https://www.setec.or.kr/front/schedule/view.do?sIdx=${id}`,
          image: img && !/no_img/.test(img) ? abs(img, BASE) : '',
          category: '전시',
        });
      }
      if (!fresh) break;
    }
    log(`${rows.length}건`);
    return rows;
  },
};
