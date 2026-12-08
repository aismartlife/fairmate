// 여러 화면이 같이 쓰는 조각 — 행사 카드 · 거르기 창 · 상세 창
import { $, $$, esc, h, icon, overlay, toast, chips, download } from './ui.js';
import { DB, store, isSaved, toggleSave, status, dday, range, STATUS_LABEL, emptyFilter, filterCount, mapUrl, gcalUrl, toIcs, shareUrl, similar, nearby, fmtDate, diff, today } from './data.js';

export const fc = (e) => `var(--f-${e.form})`;
const formName = (id) => DB.form[id].name;

export function evCard(e, { why = '' } = {}) {
  const f = DB.form[e.form], s = status(e), saved = isSaved(e.id);
  const place = [e.region, e.venue].filter(Boolean).join(' · ');
  return `<div class="ev" data-ev="${e.id}" role="button" tabindex="0" style="--fc:${fc(e)}">
  <div class="th"><span aria-hidden="true">${f.emoji}</span>${e.image ? `<img src="${esc(e.image)}" alt="" loading="lazy" referrerpolicy="no-referrer">` : ''}</div>
  <div class="bd"><div class="tt">${esc(e.title)}</div>
   <div class="mt">${esc(range(e))}</div><div class="mt">${esc(place || '장소 확인 필요')}</div>
   ${why ? `<div class="mt" style="color:var(--pri);font-weight:600">${esc(why)}</div>` : ''}
   <div class="tg"><span class="tag ${s}">${esc(s === 'end' ? '종료' : dday(e))}</span><span class="tag f" style="background:${fc(e)}">${esc(f.name)}</span>${e.topics.slice(0, 1).map((x) => `<span class="tag">${DB.topic[x].emoji} ${esc(DB.topic[x].name)}</span>`).join('')}</div></div>
  <span class="hb"><button type="button" class="heart${saved ? ' on' : ''}" data-save="${e.id}" aria-label="${saved ? '내 일정에서 빼기' : '내 일정에 담기'}" aria-pressed="${saved}">${icon('heart')}</button></span></div>`;
}

/** 카드 · 하트 클릭을 한 번에 받는다(목록을 다시 그려도 그대로) */
export function bindCards(root, { onSave } = {}) {
  root.addEventListener('click', (ev) => {
    const sv = ev.target.closest('[data-save]');
    if (sv) { ev.stopPropagation(); const on = toggleSave(sv.dataset.save); toast(on ? '내 일정에 담았어요' : '내 일정에서 뺐어요', 1600); $$(`[data-save="${sv.dataset.save}"]`, root).forEach((b) => { b.classList.toggle('on', on); b.setAttribute('aria-pressed', on); }); if (onSave) onSave(); return; }
    const c = ev.target.closest('[data-ev]');
    if (c) openEvent(c.dataset.ev);
  });
  root.addEventListener('keydown', (ev) => { if ((ev.key === 'Enter' || ev.key === ' ') && ev.target.matches('[data-ev]')) { ev.preventDefault(); openEvent(ev.target.dataset.ev); } });
}

export function openEvent(id, layer) {
  const e = DB.byId.get(id);
  if (!e) { toast('이 행사를 찾을 수 없어요'); return; }
  const f = DB.form[e.form], s = status(e);
  const body = () => {
    const near = nearby(e).slice(0, 4), sim = similar(e);
    return `<div class="hero" style="--fc:${fc(e)}"><span aria-hidden="true">${f.emoji}</span>${e.image ? `<img src="${esc(e.image)}" alt="" referrerpolicy="no-referrer">` : ''}</div>
    <div style="display:flex;gap:6px;flex-wrap:wrap;margin-bottom:8px"><span class="tag ${s}">${STATUS_LABEL[s]} · ${esc(dday(e))}</span><span class="tag f" style="background:${fc(e)}">${f.emoji} ${esc(f.name)}</span><span class="tag">${esc(DB.tax.audiences.find((a) => a.id === e.aud).name)}</span>${e.online ? '<span class="tag">온라인 병행</span>' : ''}</div>
    <h2 style="font-size:19px;margin:0 0 4px">${esc(e.title)}</h2>
    ${e.summary ? `<p class="muted" style="margin:4px 0 0">${esc(e.summary)}</p>` : ''}
    <dl class="kv"><dt>기간</dt><dd>${esc(fmtDate(e.start))}${e.start === e.end ? '' : ` ~ ${esc(fmtDate(e.end))}`}</dd>
    <dt>장소</dt><dd>${esc([e.venue, e.addr].filter(Boolean).join(' · ') || '원문에서 확인하세요')}</dd>
    ${e.region ? `<dt>지역</dt><dd>${esc(e.region)}</dd>` : ''}${e.host ? `<dt>주최</dt><dd>${esc(e.host)}</dd>` : ''}
    <dt>분야</dt><dd>${e.topics.map((x) => `<span class="tag" style="margin-right:4px">${DB.topic[x].emoji} ${esc(DB.topic[x].name)}</span>`).join('')}</dd>
    <dt>출처</dt><dd>${e.srcs.map((x) => `<a href="${esc(x.url)}" target="_blank" rel="noopener noreferrer">${esc(x.label)}</a>`).join(' · ')}</dd></dl>
    <div class="warn">일정·장소는 바뀔 수 있어요. 가기 전에 <b>원문(공식 안내)</b>에서 꼭 다시 확인하세요.</div>
    <div class="acts">
     <a class="btn pri" href="${esc(e.url)}" target="_blank" rel="noopener noreferrer">${icon('ext')}원문 보기</a>
     <button type="button" class="btn line" data-sv>${icon('heart')}<span>${isSaved(e.id) ? '내 일정에서 빼기' : '내 일정에 담기'}</span></button>
     <a class="btn" href="${esc(gcalUrl(e))}" target="_blank" rel="noopener noreferrer">${icon('cal')}구글 캘린더</a>
     <button type="button" class="btn" data-ics>${icon('down')}캘린더 파일</button>
     <a class="btn" href="${esc(mapUrl(e))}" target="_blank" rel="noopener noreferrer">${icon('pin')}지도</a>
     <button type="button" class="btn" data-share>${icon('share')}공유</button></div>
    <div class="card" style="margin-top:14px"><b>${esc(f.name)} 가이드</b><p class="muted small" style="margin:6px 0 0"><b>방문</b> ${esc(f.visit)}</p><p class="muted small" style="margin:4px 0 0"><b>참가</b> ${esc(f.join)}</p>
     <a class="small" href="#/plan?e=${e.id}" data-close>이 행사로 준비 계획 짜기 →</a></div>
    ${near.length ? `<h3 style="margin:16px 0 8px">같은 지역 · 앞뒤 3일에 열리는 행사</h3><div class="list">${near.map((x) => evCard(x)).join('')}</div>` : ''}
    ${sim.length ? `<h3 style="margin:16px 0 8px">비슷한 행사</h3><div class="list">${sim.map((x) => evCard(x)).join('')}</div>` : ''}`;
  };
  const l = layer || overlay({ title: '행사 정보', body: '' });
  const paint = () => {
    l.body.innerHTML = body();
    l.body.scrollTop = 0;
  };
  paint();
  if (!l.bound) {
    l.bound = true;
    l.body.addEventListener('click', (ev) => {
      const c = ev.target.closest('[data-ev]');
      const sv = ev.target.closest('[data-save]');
      if (sv) { ev.stopPropagation(); const on = toggleSave(sv.dataset.save); sv.classList.toggle('on', on); toast(on ? '내 일정에 담았어요' : '내 일정에서 뺐어요', 1600); return; }
      if (c) { openEvent(c.dataset.ev, l); return; }
      if (ev.target.closest('[data-close]')) { l.close(); return; }
      if (ev.target.closest('[data-sv]')) { const on = toggleSave(e.id); $('[data-sv] span', l.body).textContent = on ? '내 일정에서 빼기' : '내 일정에 담기'; toast(on ? '내 일정에 담았어요' : '내 일정에서 뺐어요', 1600); return; }
      if (ev.target.closest('[data-ics]')) { download(`${e.id}.ics`, toIcs([e], e.title), 'text/calendar'); return; }
      if (ev.target.closest('[data-share]')) { const url = shareUrl(e.id); if (navigator.share) navigator.share({ title: e.title, url }).catch(() => {}); else navigator.clipboard.writeText(url).then(() => toast('링크를 복사했어요'), () => toast(url, 5000)); }
    });
  }
  return l;
}

/** 거르기 창 — 형식 · 분야 · 지역 · 대상 · 기간. 적용하면 onApply(필터) */
export function openFilter(cur, onApply, { showWhen = true } = {}) {
  const f = JSON.parse(JSON.stringify(cur));
  const multi = (list, key) => `<div class="chips wrap">${list.map((x) => `<button type="button" class="chip${f[key].includes(x.id) ? ' on' : ''}" data-m="${key}" data-v="${esc(x.id)}" aria-pressed="${f[key].includes(x.id)}">${x.emoji ? `<span aria-hidden="true">${x.emoji}</span>` : ''}${esc(x.name)}</button>`).join('')}</div>`;
  const WHEN = [['upcoming', '앞으로'], ['today', '오늘'], ['week', '이번 주'], ['month', '이번 달'], ['next', '다음 달'], ['d30', '30일 안'], ['all', '지난 것 포함']];
  const draw = () => `${showWhen ? `<h3 style="margin:0 0 8px">기간</h3><div class="chips wrap">${WHEN.map(([id, n]) => `<button type="button" class="chip${f.when === id ? ' on' : ''}" data-when="${id}">${n}</button>`).join('')}</div>` : ''}
    <h3 style="margin:14px 0 8px">행사 형식</h3>${multi(DB.tax.forms, 'forms')}
    <h3 style="margin:14px 0 8px">분야</h3>${multi(DB.tax.topics.filter((t) => t.id !== 'etc').concat(DB.tax.topics.filter((t) => t.id === 'etc')), 'topics')}
    <h3 style="margin:14px 0 8px">지역</h3>${multi(DB.tax.regions.map((r) => ({ id: r, name: r })), 'regions')}
    <h3 style="margin:14px 0 8px">대상</h3><div class="chips wrap">${[{ id: '', name: '전체' }, ...DB.tax.audiences].map((a) => `<button type="button" class="chip${f.aud === a.id ? ' on' : ''}" data-aud="${a.id}">${esc(a.name)}</button>`).join('')}</div>
    <h3 style="margin:14px 0 8px">그 밖에</h3><div class="chips wrap"><button type="button" class="chip${f.online ? ' on' : ''}" data-online>온라인 병행</button></div>`;
  const l = overlay({ title: '거르기', body: draw(), foot: '<button type="button" class="btn" data-reset>초기화</button><button type="button" class="btn pri" data-ok>적용</button>' });
  const repaint = () => { const y = l.body.scrollTop; l.body.innerHTML = draw(); l.body.scrollTop = y; };
  l.el.addEventListener('click', (ev) => {
    const m = ev.target.closest('[data-m]'); const w = ev.target.closest('[data-when]'); const a = ev.target.closest('[data-aud]');
    if (m) { const arr = f[m.dataset.m], v = m.dataset.v; f[m.dataset.m] = arr.includes(v) ? arr.filter((x) => x !== v) : [...arr, v]; repaint(); }
    else if (w) { f.when = w.dataset.when; repaint(); }
    else if (a) { f.aud = a.dataset.aud; repaint(); }
    else if (ev.target.closest('[data-online]')) { f.online = !f.online; repaint(); }
    else if (ev.target.closest('[data-reset]')) { Object.assign(f, emptyFilter(), { q: f.q }); repaint(); }
    else if (ev.target.closest('[data-ok]')) { onApply(f); l.close(); }
  });
  return l;
}

export const filterSummary = (f) => {
  const p = [];
  f.forms.forEach((x) => p.push(formName(x))); f.topics.forEach((x) => p.push(DB.topic[x].name)); f.regions.forEach((x) => p.push(x));
  if (f.aud) p.push(DB.tax.audiences.find((a) => a.id === f.aud).name); if (f.online) p.push('온라인 병행');
  return p;
};
export { filterCount };

/** 달력 · 찾기가 같이 쓰는 거르기 상태(주소 이동에도 유지) */
export const FS = { f: emptyFilter() };
