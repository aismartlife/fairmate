// 한국관광공사 TourAPI 행사·축제 — 공공데이터는 원천을 직접 부르지 않는다. 스마트라이프 공공데이터 수집기(tourapi_festival)가
// 내보낸 공개 묶음을 읽는다: 로컬 원본(PUBLICDATA_DIR, 로컬 worker 수집) → public.pages.kr (Actions 예비 수집).
import { addDays, ymd } from '../lib/dates.mjs';
import { readTable } from '../lib/publicdata.mjs';

async function viaBundle(today) {
  const list = await readTable('tourapi_festival', { keys: ['contentid'] });
  const rows = [];
  for (const it of list) {
    const start = ymd(it.eventstartdate), end = ymd(it.eventenddate) || start;
    if (!start || end < addDays(today, -3)) continue;
    rows.push({
      sid: it.contentid, title: it.title, start, end,
      venue: (it.addr2 || '').trim() || (it.addr1 || '').split(' ').slice(0, 3).join(' '),
      addr: [it.addr1, it.addr2].filter(Boolean).join(' '),
      url: `https://korean.visitkorea.or.kr/search/search_list.do?keyword=${encodeURIComponent(it.title)}`,
      image: it.firstimage || '', lat: it.mapy, lng: it.mapx, category: '지역 축제·행사', host: '',
    });
  }
  return rows;
}
export default {
  id: 'tourapi',
  label: '한국관광공사 TourAPI',
  group: 'api',
  home: 'https://korean.visitkorea.or.kr/kfes/list/wntyFstvlList.do',
  async collect({ today, log }) {
    const rows = await viaBundle(today);
    log(`공개 묶음 ${rows.length}건`);
    return rows;
  },
};
