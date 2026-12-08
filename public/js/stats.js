import { esc } from './ui.js';
import { DB, today, addMonth, dow, DOW, diff } from './data.js';
import { donut, hbars, months } from './charts.js';

export function stats(root) {
  const t = today(), ym = t.slice(0, 7), ev = DB.events, st = DB.stats || { months: {} };
  const up = ev.filter((e) => e.end >= t);
  const hist = st.months || {};
  const keys = [];
  for (let i = -8; i <= 5; i++) keys.push(addMonth(ym, i));
  const mrows = keys.map((k) => ({ k, v: hist[k] || ev.filter((e) => e.start.slice(0, 7) === k).length, now: k === ym }));
  const cur = mrows.find((m) => m.now).v, prev = (mrows.find((m) => m.k === addMonth(ym, -1)) || {}).v || 0;
  const tally = (f) => { const o = {}; for (const e of up) for (const v of [].concat(f(e))) if (v) o[v] = (o[v] || 0) + 1; return o; };
  const form = tally((e) => e.form), topic = tally((e) => e.topics), region = tally((e) => e.region), aud = tally((e) => e.aud);
  const wd = Array(7).fill(0); for (const e of up) wd[dow(e.start)]++;
  const long = up.filter((e) => diff(e.start, e.end) >= 6).length;
  const srcs = (DB.sources && DB.sources.sources) || [];
  root.innerHTML = `<h1>통계</h1><p class="lead">모은 일정이 어떻게 분포하는지 한눈에 봐요. 앞으로 열리거나 진행 중인 ${up.length}건 기준이에요.</p>
  <div class="grid g4"><div class="tile hot"><b>${up.length}</b><span>진행·예정 행사</span></div><div class="tile"><b>${cur}</b><span>이번 달 시작 ${prev ? `(지난달 ${prev})` : ''}</span></div><div class="tile"><b>${long}</b><span>일주일 넘게 열려요</span></div><div class="tile"><b>${srcs.length}</b><span>수집 원천</span></div></div>
  <div class="sec"><div class="hd"><h2>달별 행사 수</h2><span class="muted small">막대: 달별 시작 건수 · 선: 추이</span></div><div class="card">${months(mrows)}<p class="note">지난 달 값은 수집 때마다 가장 많았던 값을 남겨 줄어들지 않아요. 아직 모으지 못한 먼 달은 적게 보일 수 있어요.</p></div></div>
  <div class="sec"><div class="hd"><h2>형식</h2></div><div class="card">${donut(DB.tax.forms.map((f) => ({ t: f.name, v: form[f.id] || 0, c: `var(--f-${f.id})` })).filter((x) => x.v), { center: String(up.length) })}</div></div>
  <div class="sec"><div class="hd"><h2>분야</h2></div><div class="card">${hbars(DB.tax.topics.map((x) => ({ t: x.name, emoji: x.emoji, v: topic[x.id] || 0 })).filter((x) => x.v).sort((a, b) => b.v - a.v))}</div></div>
  <div class="sec"><div class="hd"><h2>지역</h2></div><div class="card">${hbars(DB.tax.regions.map((r) => ({ t: r, v: region[r] || 0 })).filter((x) => x.v).sort((a, b) => b.v - a.v))}<p class="note">${up.filter((e) => !e.region).length}건은 지역을 알 수 없어 뺐어요.</p></div></div>
  <div class="grid gm2" style="grid-template-columns:1fr"><div class="sec"><div class="hd"><h2>시작하는 요일</h2></div><div class="card">${hbars(wd.map((v, i) => ({ t: `${DOW[i]}요일`, v })), {})}</div></div>
  <div class="sec"><div class="hd"><h2>대상</h2></div><div class="card">${hbars(DB.tax.audiences.map((a) => ({ t: a.name, v: aud[a.id] || 0 })))}</div></div></div>
  <div class="sec"><div class="hd"><h2>수집 원천 현황</h2></div><div class="card">${srcs.length ? srcs.map((s) => `<div style="display:flex;gap:8px;justify-content:space-between;padding:7px 0;border-bottom:1px solid var(--line);font-size:13.5px"><span><a href="${esc(s.home || '#')}" target="_blank" rel="noopener noreferrer">${esc(s.label)}</a> ${s.stale ? '<span class="tag soon">직전 자료</span>' : ''}</span><span class="muted">${s.kept}건 · ${s.fetchedAt ? esc(new Date(s.fetchedAt).toLocaleDateString('ko-KR', { timeZone: 'Asia/Seoul' })) : '-'}</span></div>`).join('') : '<p class="muted">원천 정보가 없어요.</p>'}</div></div>`;
}
