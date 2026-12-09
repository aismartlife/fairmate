// 링커리어 — 공모전 · 대외활동 목록. 목록 쪽의 __NEXT_DATA__ 에 든 Activity 를 읽는다. 시작일은 알려 주지 않아 오늘부터 마감까지로 둔다.
import { addDays, ymd } from '../lib/dates.mjs';

const LISTS = [['contest', '공모전'], ['activity', '대외활동']];
const PAGES = 8;
const kst = (ms) => new Date(+ms + 9 * 3600e3).toISOString().slice(0, 10);
export default {
  id: 'linkareer',
  label: '링커리어',
  group: 'portal',
  home: 'https://linkareer.com/list/contest',
  async collect({ get, today, log }) {
    const rows = [];
    const seen = new Set();
    for (const [path, kind] of LISTS) {
      for (let page = 1; page <= PAGES; page++) {
        const html = await get(`https://linkareer.com/list/${path}?filterType=CATEGORY&orderBy_direction=DESC&orderBy_field=CREATED_AT&page=${page}`, { gapMs: 1200 });
        const m = html.match(/<script id="__NEXT_DATA__"[^>]*>([\s\S]*?)<\/script>/);
        if (!m) break;
        const cache = ((JSON.parse(m[1]).props || {}).pageProps || {}).__APOLLO_STATE__ || {};
        const acts = Object.values(cache).filter((o) => o && o.__typename === 'Activity' && o.title && o.recruitCloseAt);
        let fresh = 0;
        for (const a of acts) {
          if (seen.has(a.id)) continue;
          seen.add(a.id); fresh++;
          const end = kst(a.recruitCloseAt);
          if (end < addDays(today, -3)) continue;
          const img = a.thumbnailImage && a.thumbnailImage.__ref ? (cache[a.thumbnailImage.__ref] || {}).url : '';
          rows.push({ sid: a.id, title: a.title, start: today, end, venue: '온라인·주최처 안내', host: a.organizationName || '', online: true, startOpen: true, url: `https://linkareer.com/activity/${a.id}`, image: img || '', category: kind });
        }
        log(`${kind} ${page}쪽: ${acts.length}건 (새 ${fresh})`);
        if (!fresh) break;
      }
    }
    return rows;
  },
};
