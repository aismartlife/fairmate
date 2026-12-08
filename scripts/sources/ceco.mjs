// 창원컨벤션센터(CECO) — 행사안내 게시판(GET). 기간은 sdate · edate, 쪽은 page.
import { strip, abs } from '../lib/http.mjs';
import { range, addDays } from '../lib/dates.mjs';

const BASE = 'https://www.ceco.co.kr/bbx/board.php';

export default {
  id: 'ceco',
  label: '창원컨벤션센터',
  group: 'venue',
  home: `${BASE}?bx_table=01_01`,
  async collect({ get, today, log }) {
    const rows = [];
    const seen = new Set();
    for (let page = 1; page <= 40; page++) {
      const html = await get(`${BASE}?bx_table=01_01&sdate=${addDays(today, -30)}&edate=${addDays(today, 365)}&page=${page}`);
      const items = html.split(/<li class="gall_li/).slice(1);
      let fresh = 0;
      for (const it of items) {
        const id = (it.match(/wr_id=(\d+)/) || [])[1];
        if (!id || seen.has(id)) continue;
        seen.add(id); fresh++;
        const title = strip((it.match(/class="bo_tit">([\s\S]*?)<\/div>/) || [])[1]);
        const [start, end] = range((it.match(/gall_ev_date">([^<]*)</) || [])[1]);
        if (!title || !start) continue;
        const place = strip((it.match(/gall_place">([\s\S]*?)<\/div>/) || [])[1]);
        const img = (it.match(/<img[^>]*src="([^"]+)"/) || [])[1] || '';
        rows.push({
          sid: id, title, start, end,
          venue: place ? `창원컨벤션센터 ${place}` : '창원컨벤션센터',
          addr: '경상남도 창원시 성산구 원이대로 362',
          region: '경남',
          url: `${BASE}?bx_table=01_01&wr_id=${id}`,
          image: img && !/no_image/.test(img) ? abs(img, BASE) : '',
          category: strip((it.match(/bo_cate_link">([^<]*)</) || [])[1]),
        });
      }
      if (!fresh) break;
    }
    log(`${rows.length}건`);
    return rows;
  },
};
