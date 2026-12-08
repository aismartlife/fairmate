// 날짜 — 모두 한국 시간(KST) 기준 'YYYY-MM-DD' 글자로 다룬다.
export const pad = (n) => String(n).padStart(2, '0');
export const kstToday = () => new Date(Date.now() + 9 * 3600e3).toISOString().slice(0, 10);
export const addDays = (d, n) => { const t = new Date(d + 'T00:00:00Z'); t.setUTCDate(t.getUTCDate() + n); return t.toISOString().slice(0, 10); };
export const valid = (s) => /^\d{4}-\d{2}-\d{2}$/.test(s || '') && !Number.isNaN(Date.parse(s + 'T00:00:00Z')) && new Date(s + 'T00:00:00Z').toISOString().slice(0, 10) === s;
/** '2026.12.08' · '2026-12-08' · '20261208' · '2026년 12월 8일' → '2026-12-08' (못 읽으면 '') */
export function ymd(s) {
  const t = String(s || '').trim();
  let m = t.match(/(20\d{2})\s*[.\-/년]\s*(\d{1,2})\s*[.\-/월]\s*(\d{1,2})/) || t.match(/^(20\d{2})(\d{2})(\d{2})/);
  if (!m) return '';
  const out = `${m[1]}-${pad(+m[2])}-${pad(+m[3])}`;
  return valid(out) ? out : '';
}
/** '2026.12.08 ~ 2026.12.10' · '2026-12-08~2026-12-10' · '12.08~12.10'(연도 기준) → [start, end] */
export function range(s, year = +kstToday().slice(0, 4)) {
  const t = String(s || '');
  const full = [...t.matchAll(/(20\d{2})\s*[.\-/년]\s*(\d{1,2})\s*[.\-/월]\s*(\d{1,2})/g)].map((m) => `${m[1]}-${pad(+m[2])}-${pad(+m[3])}`).filter(valid);
  if (full.length >= 2) return [full[0], full[1]];
  if (full.length === 1) {
    const rest = t.slice(t.indexOf(full[0].slice(0, 4)) + 4).match(/[~\-–]\s*(?:(20\d{2})\s*[.\-/년]\s*)?(\d{1,2})\s*[.\-/월]\s*(\d{1,2})/);
    if (rest) { const e = `${rest[1] || full[0].slice(0, 4)}-${pad(+rest[2])}-${pad(+rest[3])}`; if (valid(e)) return [full[0], e < full[0] ? full[0] : e]; }
    return [full[0], full[0]];
  }
  const md = [...t.matchAll(/(\d{1,2})\s*[.\-/월]\s*(\d{1,2})/g)].map((m) => `${year}-${pad(+m[1])}-${pad(+m[2])}`).filter(valid);
  if (md.length >= 2) return [md[0], md[1]];
  if (md.length === 1) return [md[0], md[0]];
  return ['', ''];
}
