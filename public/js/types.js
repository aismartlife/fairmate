import { $, esc, icon, overlay } from './ui.js';
import { DB, today, addDays, emptyFilter } from './data.js';
import { FS } from './parts.js';

export function types(root) {
  const t = today(), n30 = DB.events.filter((e) => e.end >= t && e.start <= addDays(t, 30));
  const cnt = (fn) => n30.filter(fn).length;
  const TOPS = DB.tax.topics;
  root.innerHTML = `<h1>유형 가이드</h1><p class="lead">박람회·전시회·컨벤션은 이름이 비슷해도 성격이 달라요. 가려는 목적(관람 · 참가)에 맞는 유형을 먼저 고르면 준비가 쉬워집니다.</p>
  <div class="sec"><div class="hd"><h2>행사 형식</h2><span class="muted small">앞으로 30일 건수</span></div><div class="grid g3">${DB.tax.forms.map((f) => `<button class="card" data-f="${f.id}" style="text-align:left;border-left:4px solid var(--f-${f.id})"><div style="font-size:26px">${f.emoji}</div><b>${esc(f.name)}</b><div class="muted small">${esc(f.en)} · ${esc(DB.tax.audiences.find((a) => a.id === f.aud).name)}</div><div class="small" style="margin-top:4px;color:var(--pri);font-weight:700">${cnt((e) => e.form === f.id)}건 열려요</div></button>`).join('')}</div></div>
  <div class="sec"><div class="hd"><h2>누구를 위한 행사인가요</h2></div><div class="grid g3">${DB.tax.audiences.map((a) => `<div class="card"><b>${esc(a.name)}</b><p class="muted small" style="margin:4px 0 0">${esc(a.desc)}</p><button class="btn sm line" style="margin-top:8px" data-a="${a.id}">${cnt((e) => e.aud === a.id)}건 보기</button></div>`).join('')}</div></div>
  <div class="sec"><div class="hd"><h2>분야</h2></div><div class="chips wrap">${TOPS.map((x) => `<button class="chip" data-t="${x.id}"><span aria-hidden="true">${x.emoji}</span>${esc(x.name)}<i>${cnt((e) => e.topics.includes(x.id))}</i></button>`).join('')}</div></div>
  <div class="sec"><div class="hd"><h2>상황별로 고르기</h2></div><div class="card">${[['해외 업계 행사를 찾을 때', 'Trade Show · Exhibition'], ['요즘 이름의 대형 소비자 행사', 'Expo · Fest'], ['플리마켓·굿즈·라이프스타일', 'Market · Showcase'], ['강연과 네트워킹이 중심', 'Summit · Conference'], ['팬덤·대규모 모임', 'Convention (Con)'], ['고급 취향·전문가 교류', 'Salon']].map(([a, b]) => `<div style="display:flex;justify-content:space-between;gap:10px;padding:8px 0;border-bottom:1px solid var(--line)"><span>${esc(a)}</span><b style="text-align:right">${esc(b)}</b></div>`).join('')}<p class="note">영문 사이트에서 검색할 때, 또는 행사 이름을 지을 때 쓰는 키워드 길잡이예요.</p></div></div>
  <div class="sec"><div class="hd"><h2>용어 사전</h2></div><div class="acc card">${DB.tax.glossary.map((g, i) => `<button data-g="${i}" aria-expanded="false"><span>${esc(g.t)}</span>${icon('right')}</button><div hidden>${esc(g.d)}</div>`).join('')}</div></div>
  <p class="note">전시·박람회 용어는 업계에서 섞어 쓰는 경우가 많아, 이 분류는 이해를 돕는 기준이에요. 행사의 실제 성격은 원문에서 확인하세요.</p>`;
  root.addEventListener('click', (e) => {
    const f = e.target.closest('[data-f]'), a = e.target.closest('[data-a]'), tp = e.target.closest('[data-t]'), g = e.target.closest('[data-g]');
    if (f) {
      const fm = DB.form[f.dataset.f];
      const l = overlay({ title: `${fm.emoji} ${fm.name}`, body: `<p class="muted" style="margin-top:0">${esc(fm.desc)}</p><dl class="kv"><dt>영문</dt><dd>${esc(fm.en)}</dd><dt>예시</dt><dd>${esc(fm.examples)}</dd><dt>방문 팁</dt><dd>${esc(fm.visit)}</dd><dt>참가 팁</dt><dd>${esc(fm.join)}</dd></dl>`, foot: '<button class="btn pri" data-go>이 유형 행사 보기</button>' });
      l.el.querySelector('[data-go]').addEventListener('click', () => { FS.f = { ...emptyFilter(), forms: [fm.id] }; l.close(); location.hash = '#/explore'; });
    } else if (a) { FS.f = { ...emptyFilter(), aud: a.dataset.a, when: 'd30' }; location.hash = '#/explore'; }
    else if (tp) { FS.f = { ...emptyFilter(), topics: [tp.dataset.t] }; location.hash = '#/explore'; }
    else if (g) { const d = g.nextElementSibling; d.hidden = !d.hidden; g.setAttribute('aria-expanded', !d.hidden); }
  });
}
