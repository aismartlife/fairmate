// 일정의 원천 — 이름표(화면의 출처)와 묶음을 읽는 법. 이 저장소는 원천을 직접 부르지 않는다: 스마트라이프 수집기가 모아 공개한 묶음만 읽는다.
//   전시장 · 공모전 · 문화포털 = fair_event 한 표(원천마다 src) — 읽는 법 · 켜고 끄기 · 새 원천은 그 수집기 설정에서. 새 원천은 여기에 이름표 한 줄을 더한다
//   group: venue(전시장·컨벤션) | portal(포털·협회) | api(공공데이터) | festival(축제·지역)
import { addDays, valid, ymd } from './lib/dates.mjs';
import { readTable } from './lib/publicdata.mjs';

const date = (s) => { const v = String(s || '').trim().slice(0, 10).replace(/\./g, '-').replace(/\//g, '-'); return valid(v) ? v : ''; };

async function tourapi(today) {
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

async function culturefest(today) {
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
  return rows;
}

/** read 가 없는 것은 fair_event 에서 src 가 id 와 같은 행 */
export const SOURCES = [
  { id: 'bexco', label: '벡스코', group: 'venue', home: 'https://www.bexco.co.kr/kor/CMS/EventScheduleMgr/list.do?mCode=MN214' },
  { id: 'ceco', label: '창원컨벤션센터', group: 'venue', home: 'https://www.ceco.co.kr/bbx/board.php?bx_table=01_01' },
  { id: 'coex', label: '코엑스', group: 'venue', home: 'https://www.coex.co.kr/event/full-schedules/' },
  { id: 'dcc', label: '대전컨벤션센터', group: 'venue', home: 'http://www.dcckorea.or.kr/event/calendar.do?menuKey=154' },
  { id: 'exco', label: '엑스코', group: 'venue', home: 'https://www.exco.co.kr/schedule/schedule_list.html' },
  { id: 'global', label: '해외 주요 박람회(공식 사이트)', group: 'portal', home: 'https://www.ces.tech/' },
  { id: 'hico', label: '경주화백컨벤션센터', group: 'venue', home: 'https://www.hico.or.kr/events/all/' },
  { id: 'iccjeju', label: 'ICC 제주', group: 'venue', home: 'https://www.iccjeju.co.kr/schedule/01.php' },
  { id: 'kintex', label: '킨텍스', group: 'venue', home: 'https://www.kintex.com/web/ko/event/list.do' },
  { id: 'linkareer', label: '링커리어', group: 'portal', home: 'https://linkareer.com/list/contest' },
  { id: 'seoulculture', label: '서울문화포털', group: 'festival', home: 'https://culture.seoul.go.kr/culture/culture/cultureEvent/list.do?searchCate=EXHIBITION&menuNo=200009' },
  { id: 'setec', label: '세텍(SETEC)', group: 'venue', home: 'https://www.setec.or.kr/front/schedule/list.do' },
  { id: 'songdo', label: '송도컨벤시아', group: 'venue', home: 'https://www.songdoconvensia.com/page/schedule.do' },
  { id: 'wevity', label: '위비티', group: 'portal', home: 'https://www.wevity.com/?c=find&s=1' },
  { id: 'culturefest', label: '전국문화축제표준데이터', group: 'api', home: 'https://www.data.go.kr/data/15013104/standard.do', read: culturefest },
  { id: 'tourapi', label: '한국관광공사 TourAPI', group: 'api', home: 'https://korean.visitkorea.or.kr/kfes/list/wntyFstvlList.do', read: tourapi },
];
