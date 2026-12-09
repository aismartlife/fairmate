// 차트 — 순수 SVG 글자를 돌려준다(의존성 없음).
import { esc } from './ui.js';

export function donut(slices, { size = 120, center = '' } = {}) {
  const total = slices.reduce((a, s) => a + s.v, 0), R = 40, C = 2 * Math.PI * R; let acc = 0;
  const arcs = total ? slices.filter((s) => s.v > 0).map((s) => { const len = (s.v / total) * C; const e = `<circle cx="50" cy="50" r="${R}" fill="none" stroke="${s.c}" stroke-width="14" stroke-dasharray="${len.toFixed(2)} ${(C - len).toFixed(2)}" stroke-dashoffset="${(-acc).toFixed(2)}" transform="rotate(-90 50 50)"/>`; acc += len; return e; }).join('') : '';
  const lg = slices.filter((s) => s.v > 0).map((s) => `<li><i style="background:${s.c}"></i>${esc(s.t)} <b>${s.v}</b></li>`).join('');
  return `<div style="display:flex;gap:14px;align-items:center"><svg width="${size}" height="${size}" viewBox="0 0 100 100" role="img" aria-label="${esc(slices.map((s) => `${s.t} ${s.v}`).join(', '))}" style="flex:none"><circle cx="50" cy="50" r="${R}" fill="none" stroke="#eef0f7" stroke-width="14"/>${arcs}<text x="50" y="55" text-anchor="middle" font-size="16" font-weight="800" fill="#1b1e2b">${esc(center)}</text></svg><ul class="legend" style="flex-direction:column;gap:4px;margin:0;padding:0;list-style:none">${lg}</ul></div>`;
}

export function hbars(rows, { max } = {}) {
  const m = max || Math.max(1, ...rows.map((r) => r.v));
  return rows.map((r) => `<div class="hbar"><span class="t">${r.emoji ? `${r.emoji} ` : ''}${esc(r.t)}</span><span class="tr"><i style="width:${Math.max(r.v ? 3 : 0, (r.v / m) * 100)}%;--c:${r.c || 'var(--pri)'}"></i></span><b>${r.v}</b></div>`).join('');
}

/** 달별 막대 + 선 (시계열). rows: [{k:'2026-12', v, now?}] */
export function months(rows, { height = 170 } = {}) {
  const W = 320, H = height, L = 28, B = 22, T = 10, iw = W - L - 6, ih = H - T - B, n = rows.length;
  if (!n) return '';
  const max = Math.max(1, ...rows.map((r) => r.v));
  const nice = (() => { const p = 10 ** Math.floor(Math.log10(max)); const x = max / p; return (x <= 1 ? 1 : x <= 2 ? 2 : x <= 5 ? 5 : 10) * p; })();
  const bw = iw / n, y = (v) => T + ih - (v / nice) * ih;
  const bars = rows.map((r, i) => `<g><rect x="${(L + i * bw + bw * 0.18).toFixed(1)}" y="${y(r.v).toFixed(1)}" width="${(bw * 0.64).toFixed(1)}" height="${(T + ih - y(r.v)).toFixed(1)}" rx="3" fill="${r.now ? '#5b5bd6' : '#b8b8ee'}"><title>${esc(r.k)} ${r.v}건</title></rect>${i % Math.max(1, Math.ceil(n / 8)) === 0 ? `<text x="${(L + i * bw + bw / 2).toFixed(1)}" y="${H - 6}" text-anchor="middle" font-size="9" fill="#8a91a5">${esc(r.k.slice(2).replace('-', '.'))}</text>` : ''}</g>`).join('');
  const line = rows.map((r, i) => `${i ? 'L' : 'M'}${(L + i * bw + bw / 2).toFixed(1)} ${y(r.v).toFixed(1)}`).join(' ');
  const grid = [0, 0.5, 1].map((t) => `<line x1="${L}" x2="${W - 6}" y1="${(T + ih - t * ih).toFixed(1)}" y2="${(T + ih - t * ih).toFixed(1)}" stroke="#e8ebf5"/><text x="${L - 4}" y="${(T + ih - t * ih + 3).toFixed(1)}" text-anchor="end" font-size="9" fill="#8a91a5">${Math.round(nice * t)}</text>`).join('');
  return `<div class="chart"><svg viewBox="0 0 ${W} ${H}" role="img" aria-label="달별 행사 수">${grid}${bars}<path d="${line}" fill="none" stroke="#ff7a59" stroke-width="2" stroke-linejoin="round"/></svg></div>`;
}
