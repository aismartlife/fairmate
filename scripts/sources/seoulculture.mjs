// 서울문화포털(culture.seoul.go.kr) — 문화행사 목록(쪽마다 POST, 기간은 sdate · edate). 전시 · 축제만 가져온다(공연 · 교육은 행사 일정 성격이 달라 뺀다).
// robots.txt 가 /culture/culture/ 를 허용한다. 서울시 자료라 지역은 서울로 둔다.
import { strip, abs } from '../lib/http.mjs';
import { addDays, valid } from '../lib/dates.mjs';

const BASE = 'https://culture.seoul.go.kr';
const CATES = [['EXHIBITION', '전시', 200009], ['FESTIVAL', '축제', 200010]];

export default {
  id: 'seoulculture',
  label: '서울문화포털',
  group: 'festival',
  home: `${BASE}/culture/culture/cultureEvent/list.do?searchCate=EXHIBITION&menuNo=200009`,
  async collect({ get, today, log }) {
    const rows = [], seen = new Set();
    for (const [cate, name, menu] of CATES) {
      for (let page = 1; page <= 60; page++) {
        const body = new URLSearchParams({ viewType: 'CONTBODY', searchCate: cate, pageIndex: String(page), menuNo: String(menu), sdate: addDays(today, -3), edate: addDays(today, 270) });
        const html = await get(`${BASE}/culture/culture/cultureEvent/eventList.do`, { method: 'POST', body: body.toString(), headers: { 'content-type': 'application/x-www-form-urlencoded', 'x-requested-with': 'XMLHttpRequest' }, gapMs: 1000 });
        const items = html.split(/<li>\s*<a href="\/culture\/culture\/cultureEvent\/view\.do/).slice(1);
        let fresh = 0;
        for (const it of items) {
          const id = (/cultcode=(\d+)/.exec(it) || [])[1];
          const title = strip((/<p class="tit">([\s\S]*?)<\/p>/.exec(it) || [])[1]);
          const m = /<span>(\d{4}-\d\d-\d\d)<\/span>\s*~\s*<span>(\d{4}-\d\d-\d\d)<\/span>/.exec(it);
          if (!id || !title || !m || !valid(m[1]) || !valid(m[2]) || seen.has(id)) continue;
          seen.add(id); fresh++;
          const img = (/<img src="([^"]+)"/.exec(it) || [])[1] || '';
          rows.push({
            sid: id, title, start: m[1], end: m[2],
            venue: strip((/<p class="place">([\s\S]*?)<\/p>/.exec(it) || [])[1]), region: '서울',
            url: `${BASE}/culture/culture/cultureEvent/view.do?cultcode=${id}&menuNo=${menu}`,
            image: img ? abs(img.replace(/&amp;/g, '&'), BASE) : '', category: name,
          });
        }
        if (!fresh) break;
      }
    }
    log(`${rows.length}건`);
    return rows;
  },
};
