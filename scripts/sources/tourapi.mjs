// 한국관광공사 TourAPI 행사·축제 — 스마트라이프 공공데이터 수집기(tourapi_festival)가 내보낸 공개 묶음에서 읽는다.
// 로컬 원본(PUBLICDATA_DIR) → public.pages.kr 순. 둘 다 안 되고 키(DATA_SERVICE_KEY)가 있으면 공공데이터포털을 바로 부른다.
import { addDays, ymd } from '../lib/dates.mjs';
import { readTable } from '../lib/publicdata.mjs';

const PAGE = 500;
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
  async collect({ getJson, today, env, log }) {
    try {
      const rows = await viaBundle(today);
      if (rows.length) { log(`공개 묶음 ${rows.length}건`); return rows; }
    } catch (e) { log(`공개 묶음 실패 — ${e.message}`); }
    if (!env.DATA_SERVICE_KEY) throw new Error('공개 묶음도 키도 없다');
    const key = encodeURIComponent(env.DATA_SERVICE_KEY.replace(/%/g, (m) => m));
    const from = addDays(today, -45).replace(/-/g, '');
    const rows = [];
    for (let page = 1; page <= 12; page++) {
      const url = `https://apis.data.go.kr/B551011/KorService2/searchFestival2?serviceKey=${env.DATA_SERVICE_KEY.includes('%') ? env.DATA_SERVICE_KEY : key}&MobileOS=ETC&MobileApp=fairmate&_type=json&numOfRows=${PAGE}&pageNo=${page}&eventStartDate=${from}&arrange=A`;
      const j = await getJson(url, { gapMs: 600 });
      const body = j && j.response && j.response.body;
      if (!body) throw new Error('응답 모양이 다르다');
      let items = body.items && body.items.item;
      if (!items) break;
      if (!Array.isArray(items)) items = [items];
      for (const it of items) {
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
      log(`쪽 ${page}: ${items.length}건`);
      if (items.length < PAGE) break;
    }
    return rows;
  },
};
