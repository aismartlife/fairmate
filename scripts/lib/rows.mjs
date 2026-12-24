// 원천이 준 행을 한 모양으로 다듬는다 — 수집(collect) · 내놓기(emit)가 함께 쓴다.
import { valid } from './dates.mjs';

const t = (s, n = 200) => (s == null ? '' : String(s).replace(/\s+/g, ' ').trim().slice(0, n));
export function clean(r) {
  const o = { sid: t(r.sid, 80), title: t(r.title, 140), start: t(r.start, 10), end: t(r.end || r.start, 10), venue: t(r.venue, 80), addr: t(r.addr, 120), region: t(r.region, 12), url: t(r.url, 400), image: t(r.image, 400), summary: t(r.summary, 110), host: t(r.host, 80), category: t(r.category, 60) };
  if (Number.isFinite(+r.lat) && Number.isFinite(+r.lng) && +r.lat && +r.lng) { o.lat = +(+r.lat).toFixed(5); o.lng = +(+r.lng).toFixed(5); }
  if (r.online) o.online = true;
  if (r.startOpen) o.startOpen = true;   // 시작일을 알려 주지 않는 원천 — 빌더가 처음 본 날로 고정한다
  return o;
}
/** 날짜 · 주소가 없는 것과 겹친 것을 뺀다 */
export function cleanRows(list) {
  const seen = new Set();
  return list.map(clean).filter((r) => r.title && valid(r.start) && valid(r.end) && r.end >= r.start && r.url)
    .filter((r) => { const k = `${r.sid || r.title}|${r.start}`; if (seen.has(k)) return false; seen.add(k); return true; });
}
