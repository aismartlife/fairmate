// 송도컨벤시아 — 일정 달력이 부르는 JSON(/schedule/list.do). 유형: 1 전시 · 2 컨벤션 · 3 이벤트 · 4 주관전시회.
import { valid, addDays } from '../lib/dates.mjs';

const TYPE = { 1: '전시', 2: '컨벤션', 3: '이벤트', 4: '주관전시회' };
const BASE = 'https://www.songdoconvensia.com';
const compact = (d) => d.replace(/-/g, '');

export default {
  id: 'songdo',
  label: '송도컨벤시아',
  group: 'venue',
  home: `${BASE}/page/schedule.do`,
  async collect({ getJson, today, log }) {
    const list = await getJson(`${BASE}/schedule/list.do?startDt=${compact(addDays(today, -30))}&endDt=${compact(addDays(today, 365))}&type=1,2,3,4`);
    if (!Array.isArray(list)) throw new Error('목록 형식 변경');
    const rows = [];
    for (const e of list) {
      const start = String(e.orgStartDt || e.startDt || '').slice(0, 10);
      const end = String(e.orgEndDt || e.endDt || start).slice(0, 10);
      if (!e.title || !valid(start) || !valid(end)) continue;
      rows.push({
        sid: e.eventCd || e.addNo,
        title: e.title,
        start, end,
        venue: e.place ? `송도컨벤시아 ${e.place}` : '송도컨벤시아',
        addr: '인천광역시 연수구 센트럴로 123',
        region: '인천',
        url: `${BASE}/page/schedule.do?ac=view&addNo=${encodeURIComponent(e.addNo || '')}&eventCd=${encodeURIComponent(e.eventCd || '')}`,
        host: e.hostCompHome || e.organizerCompHome || '',
        category: TYPE[e.evtSchdulType] || '',
      });
    }
    log(`${rows.length}건`);
    return rows;
  },
};
