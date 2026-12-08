// 전국문화축제표준데이터 — 스마트라이프 공공데이터 수집기(fstvl_cultural, 활용신청 뒤 켜짐)의 공개 묶음에서 읽는다. 묶음이 없으면 0건(건너뜀).
import { addDays, valid } from '../lib/dates.mjs';
import { readTable } from '../lib/publicdata.mjs';

const date = (s) => { const v = String(s || '').trim().slice(0, 10).replace(/\./g, '-').replace(/\//g, '-'); return valid(v) ? v : ''; };
export default {
  id: 'culturefest',
  label: '전국문화축제표준데이터',
  group: 'api',
  home: 'https://www.data.go.kr/data/15013104/standard.do',
  async collect({ today, log }) {
    const list = await readTable('fstvl_cultural', { keys: ['fstvl_nm', 'fstvl_start_date', 'opar'] });
    const rows = [];
    for (const it of list) {
      const start = date(it.fstvl_start_date), end = date(it.fstvl_end_date) || start;
      if (!start || end < addDays(today, -3)) continue;
      const url = /^https?:\/\//.test(it.homepage_url || '') ? it.homepage_url : `https://www.google.com/search?q=${encodeURIComponent(it.fstvl_nm)}`;
      rows.push({
        sid: `${it.fstvl_nm}|${start}`, title: it.fstvl_nm, start, end, venue: it.opar || '', addr: it.rdnmadr || it.lnmadr || '',
        url, summary: it.fstvl_co || '', host: it.mnnst_nm || it.auspc_instt_nm || '', category: '지역 축제·행사', lat: it.latitude, lng: it.longitude,
      });
    }
    log(`${rows.length}건`);
    return rows;
  },
};
