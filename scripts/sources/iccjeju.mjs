// ICC 제주 — 월별 행사 일정(GET: year · month · size). 지난 1개월부터 12개월 뒤까지 달마다 가져온다.
import { strip, abs } from '../lib/http.mjs';
import { range } from '../lib/dates.mjs';

const BASE = 'https://www.iccjeju.co.kr/schedule/01.php';

export default {
  id: 'iccjeju',
  label: 'ICC 제주',
  group: 'venue',
  home: BASE,
  async collect({ get, today, log }) {
    let y = +today.slice(0, 4), m = +today.slice(5, 7) - 1;
    if (m < 1) { m = 12; y--; }
    const rows = [];
    const seen = new Set();
    for (let i = 0; i < 14; i++) {
      const html = await get(`${BASE}?search=&type=&year=${y}&month=${m}&date=&size=100&page=1`);
      const list = html.slice(html.indexOf('event_slide'));
      for (const box of list.split(/<div class="box">/).slice(1)) {
        const id = (box.match(/01_view\.php\?id=(\d+)/) || [])[1];
        if (!id || seen.has(id)) continue;
        seen.add(id);
        const title = strip((box.match(/<strong class="txt_b">([\s\S]*?)<\/strong>/) || [])[1]);
        const [start, end] = range((box.match(/<span class="date[^"]*">([^<]*)</) || [])[1]);
        if (!title || !start) continue;
        const cate = strip((box.match(/<strong class="txt_a">([\s\S]*?)<\/strong>/) || [])[1]) || strip((box.match(/<\/span>([^<]*)<\/p>/) || [])[1]);
        const img = (box.match(/<img[^>]*src="([^"]+)"/) || [])[1] || '';
        rows.push({
          sid: id, title, start, end,
          venue: 'ICC 제주',
          addr: '제주특별자치도 서귀포시 중문관광로 224',
          region: '제주',
          url: `https://www.iccjeju.co.kr/schedule/01_view.php?id=${id}`,
          image: img && !/\/img\/main\/|no_/.test(img) ? abs(img, BASE) : '',
          category: cate,
        });
      }
      if (++m > 12) { m = 1; y++; }
    }
    log(`${rows.length}건`);
    return rows;
  },
};
