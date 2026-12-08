// 경주화백컨벤션센터(HICO) — 사이트 행사 일정이 부르는 JSON(/include_new/events_list.asp), 종료일 기준 하한 evt_st.
import { addDays, valid } from '../lib/dates.mjs';

const BASE = 'https://www.hico.or.kr';
const CATE = { exhibition: '전시', convention: '컨벤션·회의', event: '이벤트' };
const day = (v) => String(v || '').replace(/\./g, '-').slice(0, 10);

export default {
  id: 'hico',
  label: '경주화백컨벤션센터',
  group: 'venue',
  home: `${BASE}/events/all/`,
  async collect({ getJson, today, log }) {
    const rows = [];
    const limit = addDays(today, 365);
    for (let page = 1, count = 1; page <= count && page <= 20; page++) {
      const data = await getJson(`${BASE}/include_new/events_list.asp?page=${page}&pageSize=200&confirmed_only=1&lang=ko&evt_st=${addDays(today, -30)}`);
      if (!data || !data.ok) throw new Error('목록 응답 오류');
      count = +data.pageCount || 1;
      for (const e of data.items || []) {
        const cate = CATE[String(e.hp_cate || '').toLowerCase()];
        const shown = String(e.hp_show_yn || '').toUpperCase();
        if (!cate || !(shown === '' || shown === 'Y' || shown === '1')) continue;
        const start = day(e.event_st_date) || day(e.rent_st_date);
        const end = day(e.event_ed_date) || start;
        if (!e.name_ko || !valid(start) || !valid(end) || start > limit) continue;
        const place = String(e.hp_place_nm || e.facility_summary || '').trim();
        const hosts = (Array.isArray(e.hosts) ? e.hosts : []).filter((v) => v && !/^\d+$/.test(v)).join(' · ') || e.organizers_1 || '';
        rows.push({
          sid: String(e.idx), title: e.name_ko, start, end,
          venue: place ? `경주화백컨벤션센터 ${place}` : '경주화백컨벤션센터',
          region: '경북',
          url: `${BASE}/events/detail/?idx=${encodeURIComponent(e.idx)}`,
          image: e.poster_file_idx ? `${BASE}/include_new/events_poster.asp?idx=${encodeURIComponent(e.poster_file_idx)}` : '',
          host: hosts, category: cate,
        });
      }
    }
    log(`${rows.length}건`);
    return rows;
  },
};
