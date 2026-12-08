// 대전컨벤션센터 — 행사 달력이 부르는 월별 JSON(/event/list.json, 날마다 한 줄이라 번호로 묶는다).
// 이 사이트는 https 연결이 안 되어 http 로만 읽힌다.
import { valid } from '../lib/dates.mjs';

const BASE = 'http://www.dcckorea.or.kr';
const CATE = { EX: '전시', CO: '회의', EV: '이벤트·공연' };
const kst = (ms) => (Number.isFinite(+ms) && +ms ? new Date(+ms + 9 * 3600e3).toISOString().slice(0, 10) : '');

export default {
  id: 'dcc',
  label: '대전컨벤션센터',
  group: 'venue',
  home: `${BASE}/event/calendar.do?menuKey=154`,
  async collect({ getJson, today, log }) {
    let y = +today.slice(0, 4), m = +today.slice(5, 7) - 1;
    if (m < 1) { m = 12; y--; }
    const byId = new Map();
    for (let i = 0; i < 14; i++) {
      const data = await getJson(`${BASE}/event/list.json?searchMonth=${y}-${m}-01&searchCategory=`);
      for (const e of data.eventList || []) {
        if (!e.id || e.cnt || !e.eventName || /^대관 행사$/.test(e.eventName.trim())) continue;   // 이름 없는 대관 칸은 버린다
        const cur = byId.get(e.id) || { e, days: [] };
        cur.days.push(String(e.eventDt || '').slice(0, 10));
        byId.set(e.id, cur);
      }
      if (++m > 12) { m = 1; y++; }
    }
    const rows = [];
    for (const { e, days } of byId.values()) {
      const ds = days.filter(valid).sort();
      // 날마다 한 줄로 내려오는 날짜를 믿는다(시작·끝 시각 값은 대관 기간이라 넓게 잡히는 일이 있다)
      const start = ds[0] || kst(e.startDt);
      const end = ds[ds.length - 1] || kst(e.endDt) || start;
      if (!valid(start) || !valid(end)) continue;
      rows.push({
        sid: String(e.id), title: e.eventName, start, end,
        venue: e.eventPlace ? `대전컨벤션센터 ${e.eventPlace}` : '대전컨벤션센터',
        region: '대전',
        url: `${BASE}/event/view.do?id=${e.id}&menuKey=154`,
        image: /^https?:/.test(e.eventImageFile1 || '') ? e.eventImageFile1 : '',
        host: e.eventOrg || '',
        category: CATE[e.eventCategory] || '',
      });
    }
    log(`${rows.length}건`);
    return rows;
  },
};
