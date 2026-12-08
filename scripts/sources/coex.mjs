// 코엑스 — 행사 일정 목록(서버 렌더링 GET). 기간은 search_start_date · search_end_date, 쪽은 var_page.
import { strip, abs } from '../lib/http.mjs';
import { range, addDays } from '../lib/dates.mjs';

const BASE = 'https://www.coex.co.kr/event/full-schedules/';
const dot = (d) => d.replace(/-/g, '.');

export default {
  id: 'coex',
  label: '코엑스',
  group: 'venue',
  home: BASE,
  async collect({ get, today, log }) {
    const qs = (page) => `?search_keyword=&search_type=&search_start_date=${dot(addDays(today, -30))}&search_end_date=${dot(addDays(today, 365))}&search_dept=&list_type=LIST&var_page=${page}`;
    const rows = [];
    const seen = new Set();
    for (let page = 1; page <= 40; page++) {
      const html = await get(BASE + qs(page));
      const items = html.split(/<li class=['"]BlogPost-item/).slice(1);
      let fresh = 0;
      for (const it of items) {
        const href = (it.match(/<a[^>]*href=['"]([^'"]+)['"]/) || [])[1];
        if (!href || !/\/exhibitions\//.test(href)) continue;
        const url = abs(href, BASE).split('?')[0];
        if (seen.has(url)) continue;
        seen.add(url); fresh++;
        const title = strip((it.match(/BlogEventItemCont-tit['"]>([\s\S]*?)<\/h4>/) || [])[1]);
        const dateTxt = strip((it.match(/BlogEventItemCont-date['"]>([\s\S]*?)<\/div>/) || [])[1]);
        const [start, end] = range(dateTxt);
        if (!title || !start) continue;
        const hall = strip((it.match(/BlogEventItemCont-hall['"]>([\s\S]*?)<\/div>/) || [])[1]);
        const image = (it.match(/<img[^>]*src=['"](https?:[^'"]+)['"]/) || [])[1] || '';
        rows.push({
          sid: decodeURIComponent(url.replace(/\/$/, '').split('/').pop()),
          title, start, end,
          venue: hall ? (hall.startsWith('코엑스') ? hall : `코엑스 ${hall}`) : '코엑스',
          addr: '서울특별시 강남구 영동대로 513', region: '서울', url, image,
          category: strip((it.match(/BlogEventItemCont-cate[^>]*>([\s\S]*?)<\/p>/) || [])[1]),
        });
      }
      if (!fresh) break;
    }
    log(`${rows.length}건`);
    return rows;
  },
};
