// 위비티 — 공모전 · 대외활동 목록(robots 허용). 목록의 D-day 와 상세의 접수기간으로 기간을 만든다.
import { addDays, valid } from '../lib/dates.mjs';
import { strip } from '../lib/http.mjs';

const BASE = 'https://www.wevity.com/';
const PAGES = 14;   // 한 쪽 15건, 쪽 번호는 gp
export default {
  id: 'wevity',
  label: '위비티',
  group: 'portal',
  home: 'https://www.wevity.com/?c=find&s=1',
  async collect({ get, today, log }) {
    const rows = [];
    const seen = new Set();
    const gub = 1;
    {
      for (let pg = 1; pg <= PAGES; pg++) {
        const html = await get(`${BASE}?c=find&s=1&gub=${gub}&gp=${pg}`, { gapMs: 900 });
        const items = html.split(/<li[^>]*>\s*(?:<!--[^>]*-->)?\s*<div class="tit">/).slice(1).filter((x) => /ix=\d+/.test(x));
        let fresh = 0;
        for (const it of items) {
          const ix = (it.match(/ix=(\d+)/) || [])[1];
          if (!ix || seen.has(ix)) continue;
          seen.add(ix); fresh++;
          const title = strip((it.match(/<a [^>]*>([\s\S]*?)<\/a>/) || [])[1] || '').replace(/\s*(SPECIAL|IDEA|HOT|NEW)\b/g, '').trim();
          const fields = strip((it.match(/class="sub-tit">([\s\S]*?)<\/div>/) || [])[1] || '').replace(/^분야\s*:\s*/, '');
          const host = strip((it.match(/class="organ">([\s\S]*?)<\/div>/) || [])[1] || '');
          const d = (it.match(/D-(\d+)/) || [])[1];
          let start = today, end = d != null ? addDays(today, +d) : '';
          let site = '';
          try {
            const v = await get(`${BASE}?c=find&s=1&gub=${gub}&gbn=viewok&ix=${ix}`, { gapMs: 900 });
            const t = strip(v);
            const m = t.match(/접수기간\s*(\d{4}-\d\d-\d\d)\s*~\s*(\d{4}-\d\d-\d\d)/);
            if (m) { start = m[1]; end = m[2]; }
            site = (t.match(/홈페이지\s*(https?:\/\/\S+)/) || [])[1] || '';
          } catch { /* 상세가 막히면 목록의 D-day 만으로 */ }
          if (!end || !valid(start) || !valid(end)) continue;
          if (end < addDays(today, -3)) continue;
          rows.push({
            sid: ix, title, start, end, venue: '온라인·주최처 안내', addr: '', host, online: true,
            url: `${BASE}?c=find&s=1&gub=${gub}&gbn=view&gp=1&ix=${ix}`, summary: fields, category: /^분야\s*:?\s*대외활동\/서포터즈$|^대외활동\/서포터즈$/.test(fields) ? '대외활동' : '공모전',
          });
        }
        log(`${pg}쪽: ${items.length}건 (새 ${fresh})`);
        if (!fresh) break;
      }
    }
    return rows;
  },
};
