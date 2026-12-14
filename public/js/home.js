// 홈 — 개인화 대시보드: 환영 배너 · 내 숫자 · 지금 진행 중 · 눈여겨볼 행사(AI 가 고른 차례) · 곧 시작 · 맞춤 추천 · 새 읽을거리(AI 글) · 한눈에 · 빠른 실행 · (오른쪽) 미니 달력 · 오늘의 일정
import { esc, icon, $, $$ } from './ui.js';
import { DB, store, today, addDays, addMonth, monthStart, monthEnd, dow, DOW, diff, status, isLong, fmtDate, md, recommend, mineList, dday, confirmedSpan } from './data.js';
import { evCard, bindCards, fillWhy, fc, openEvent } from './parts.js';
import { AI } from './daily.js';
import { me } from './account.js';
import { gather, loadGoogle, clashes } from './agenda.js';
import { donut, hbars } from './charts.js';

const pad = (n) => String(n).padStart(2, '0');
const head = (t, more) => `<div class="hd"><h2>${t}</h2>${more ? `<a class="more" href="${more[0]}">${more[1]}</a>` : ''}</div>`;

export function home(root) {
  const t = today(), S = store.get();
  const nonLong = (e) => !isLong(e);
  const isContest = (e) => e.form === 'contest';
  const low = (e) => (e.chk ? 1 : 0);   // 일정 확인이 필요한 행사는 뒤로
  const live = DB.events.filter((e) => status(e, t) === 'live' && nonLong(e) && !isContest(e)).sort((a, b) => low(a) - low(b) || a.end.localeCompare(b.end));
  const soon = DB.events.filter((e) => e.start > t && diff(t, e.start) <= 45 && !isContest(e)).sort((a, b) => low(a) - low(b) || a.start.localeCompare(b.start));
  const due = DB.events.filter((e) => isContest(e) && e.end >= t && diff(t, e.end) <= 30).sort((a, b) => a.end.localeCompare(b.end));   // 접수 마감이 가까운 공모전·대회
  const rec = recommend(8, t);
  const monthCount = DB.events.filter((e) => e.end >= monthStart(t.slice(0, 7)) && e.start <= monthEnd(t.slice(0, 7)) && nonLong(e)).length;
  const dt = new Date(Date.now() + 9 * 3600e3);
  const greet = me.user ? `${esc((me.user.name || '').split(' ')[0] || '회원')}님, 어서 오세요` : '가고 싶은 행사를 찾아보세요';
  // 배너 — 환영 한 장 + 눈에 띄는 행사 몇 장(그림이 있는 진행 중 · 곧 시작)
  const feat = [...live, ...soon].filter((e) => e.image && !e.chk).slice(0, 3);
  const slides = [{ k: 'hi' }, ...feat.map((e) => ({ k: 'ev', e }))];
  let cur = 0, timer = 0;
  const slideHtml = (s) => {
    if (s.k === 'hi') return `<div class="hd"><div class="dt">${icon('cal')} ${dt.getUTCFullYear()}.${pad(dt.getUTCMonth() + 1)}.${pad(dt.getUTCDate())} ${DOW[dt.getUTCDay()]}요일</div>
      <h1>${me.user ? greet.replace(/^(.+?)님/, '<em>$1</em>님') : '<em>행사</em>를 발견하고<br>내 일정으로'}</h1>
      <p>박람회 · 전시 · 축제 · 공모전 ${live.length + soon.length}건을 한곳에서. 마음에 드는 행사는 내 캘린더에 담아 두세요.</p>
      <a class="btn pri" href="#/explore">행사 둘러보기 ${icon('right')}</a></div>
      <div class="poster"><div class="em" aria-hidden="true">🎪</div></div>
      <div class="fl" style="pointer-events:none"><span class="ico">${icon('target')}</span><span><small>지금 진행 중</small><b>${live.length}건</b></span></div>`;
    const e = s.e, f = DB.form[e.form];
    return `<div class="hd"><div class="dt"><span class="tag ${status(e, t)}">${esc(dday(e))}</span> ${f.emoji} ${esc(f.name)}</div>
      <h1 style="font-size:clamp(22px,5.4vw,32px)">${esc(e.title)}</h1><p>${esc(range2(e))}${e.region ? ` · ${esc(e.region)}` : ''}${e.venue ? ` · ${esc(e.venue)}` : ''}</p>
      <button type="button" class="btn pri" data-open="${e.id}">자세히 보기 ${icon('right')}</button></div>
      <div class="poster"><img src="${esc(e.image)}" alt="" referrerpolicy="no-referrer"></div>
      <div class="fl" style="pointer-events:none"><span class="ico">${icon('pin')}</span><span><small>${esc(e.region || '장소')}</small><b>${e.so ? esc(confirmedSpan(e)) : `${esc(md(e.start))}${e.start === e.end ? '' : `~${esc(md(e.end))}`}`}</b></span></div>`;
  };
  const range2 = (e) => e.so ? confirmedSpan(e) : `${fmtDate(e.start)}${e.start === e.end ? '' : ` ~ ${md(e.end)}`}`;

  root.innerHTML = `<div class="hgrid"><div style="min-width:0">
    <section class="hero" id="hero" aria-roledescription="carousel" aria-label="추천 배너"><div id="slide">${slideHtml(slides[0])}</div><div class="dots" role="tablist">${slides.map((_, i) => `<button type="button" role="tab" data-s="${i}" aria-label="${i + 1}번째 배너" class="${i === 0 ? 'on' : ''}"></button>`).join('')}</div></section>
    <div class="stats" id="stats"></div>
    <section class="sec">${head('지금 진행 중', ['#/explore?when=today', '전체 보기'])}${live.length ? `<div class="hrow">${live.slice(0, 10).map((e) => evCard(e)).join('')}</div>` : '<div class="empty"><b>지금 진행 중인 행사가 없어요</b>곧 시작하는 행사를 둘러보세요.</div>'}</section>
    ${due.length ? `<section class="sec">${head('마감 임박 공모전·대회', ['#/explore?f=contest', `전체 ${DB.events.filter(isContest).length}건`])}<div class="hrow">${due.slice(0, 12).map((e) => evCard(e)).join('')}</div></section>` : ''}
    <section class="sec" id="aipicks" hidden></section>
    <section class="sec">${head('곧 시작해요', ['#/explore?when=d30', '전체 보기'])}${soon.length ? `<div class="hrow">${soon.slice(0, 12).map((e) => evCard(e)).join('')}</div>` : '<div class="empty"><b>45일 안에 시작하는 행사가 없어요</b></div>'}</section>
    <section class="sec">${head(rec.personal ? '나를 위한 추천' : '이런 행사는 어때요', ['#/settings', rec.personal ? '관심 분야 바꾸기' : '관심 분야 고르기'])}
     ${rec.items.length ? `<div class="hrow">${rec.items.map((x) => evCard(x.e, { why: x.why.join(' · ') })).join('')}</div>` : '<div class="empty"><b>추천할 행사가 아직 없어요</b></div>'}
     ${rec.personal ? '' : '<p class="note">관심 분야를 고르거나 행사를 담으면 이유와 함께 맞춤 추천이 나와요.</p>'}</section>
    <section class="sec" id="airead" hidden></section>
    <section class="sec">${head('행사 한눈에', ['#/stats', '통계 더 보기'])}<div class="grid gm2" id="ins"></div></section>
    <section class="sec">${head('빠른 실행')}<div class="quick"><a href="#/explore?focus=1">${icon('search')}행사 검색하기</a><a href="#/mine">${icon('heart')}내 일정 확인</a><a href="#/mine?tab=saved">${icon('star')}관심 행사 보기</a><a href="#/stats">${icon('chart')}통계 확인</a></div></section>
   </div>
   <aside class="side-col" aria-label="달력과 오늘 일정"><div class="card mini" id="mini"></div><div class="insight"><small>이번 달</small><b>${monthCount}건의 행사가 열려요.<br>${me.calendar ? '담은 행사는 내 캘린더에 함께 보여요.' : '구글 캘린더와 이으면 내 일정과 함께 볼 수 있어요.'}</b><a class="btn sm" href="${me.calendar ? '#/calendar' : '#/settings'}">${me.calendar ? '달력 보기' : '연동하러 가기'}</a></div></aside></div>`;
  bindCards(root, { onSave: paintStats });

  // AI 가 날마다 싣는 것 — 눈여겨볼 행사(고른 차례 · 까닭 한 줄)와 새 읽을거리 한 편. 받지 못했으면 자리를 숨긴다. 글은 textContent 로 넣는다
  function paintDaily() {
    const ps = $('#aipicks', root), rd = $('#airead', root), a = AI.articles[0];
    ps.hidden = !AI.picks; rd.hidden = !a;
    ps.innerHTML = AI.picks ? `${head(esc(AI.picks.label), ['#/calendar', '달력에서 보기'])}<div class="hrow">${AI.picks.list.map((x) => evCard(x.e, { pick: true })).join('')}</div><p class="note" data-note></p>` : '';
    rd.innerHTML = a ? `${head('새 읽을거리', ['#/guide?tab=read', '모아 보기'])}<a class="card rd" href="/?d=${encodeURIComponent(a.id)}" data-read="${esc(a.id)}"><span class="tag my" data-l></span><b data-t></b><span class="muted small" data-s></span><span class="go">읽기 ${icon('right')}</span></a><p class="note" data-note></p>` : '';
    if (AI.picks) fillWhy(ps);
    if (a) { $('[data-l]', rd).textContent = a.label; $('[data-t]', rd).textContent = a.title; $('[data-s]', rd).textContent = a.lead || a.sections[0].p; }
    for (const n of $$('[data-note]', root)) { if (AI.note) n.textContent = AI.note; else n.remove(); }
  }
  paintDaily();
  const onDaily = () => { if (root.isConnected) paintDaily(); else window.removeEventListener('fm:daily', onDaily); };
  window.addEventListener('fm:daily', onDaily);
  root.addEventListener('click', (e) => { const r = e.target.closest('[data-read]'); if (r && !e.metaKey && !e.ctrlKey && !e.shiftKey) { e.preventDefault(); import('./guide.js').then((m) => m.openArticle(r.dataset.read)); } });

  // 배너 넘기기 — 눈에 띄는 움직임을 줄이는 설정이면 자동으로 넘기지 않는다
  const calm = matchMedia('(prefers-reduced-motion:reduce)').matches;
  const show = (i, dir = 0) => {
    cur = (i + slides.length) % slides.length;
    const el = $('#slide', root); el.innerHTML = slideHtml(slides[cur]);
    $$('.dots button', root).forEach((b, k) => b.classList.toggle('on', k === cur));
    if (dir && !calm && el.animate) el.animate([{ transform: `translateX(${dir * 36}px)`, opacity: 0 }, { transform: 'none', opacity: 1 }], { duration: 220, easing: 'ease-out' });
  };
  $('.dots', root).addEventListener('click', (e) => { const b = e.target.closest('[data-s]'); if (b) { show(+b.dataset.s); restart(); } });
  root.addEventListener('click', (e) => { const o = e.target.closest('[data-open]'); if (o) openEvent(o.dataset.open); });
  const restart = () => { clearInterval(timer); if (slides.length > 1 && !matchMedia('(prefers-reduced-motion:reduce)').matches) timer = setInterval(() => { if (!root.isConnected) clearInterval(timer); else if (!document.hidden) show(cur + 1); }, 6500); };
  restart();
  const hero = $('#hero', root); hero.addEventListener('mouseenter', () => clearInterval(timer)); hero.addEventListener('mouseleave', restart);
  // 끌어서 넘기기 — 옆으로 끌면 이전 · 다음 배너(세로로 끄는 것은 그대로 쪽 스크롤). 끈 뒤에는 눌림으로 치지 않는다
  let sx = 0, dx = 0, drag = false, moved = false;
  const slideEl = $('#slide', root);
  hero.style.touchAction = 'pan-y';
  hero.addEventListener('pointerdown', (e) => { if (slides.length < 2 || e.target.closest('.dots') || (e.pointerType === 'mouse' && e.button)) return; sx = e.clientX; dx = 0; drag = true; moved = false; clearInterval(timer); });
  hero.addEventListener('pointermove', (e) => {
    if (!drag) return;
    dx = e.clientX - sx;
    if (!moved && Math.abs(dx) > 8) { moved = true; try { hero.setPointerCapture(e.pointerId); } catch { /* 캡처 없이도 동작 */ } }
    if (moved) { slideEl.style.transform = `translateX(${dx * 0.6}px)`; slideEl.style.opacity = String(1 - Math.min(0.5, Math.abs(dx) / 400)); }
  });
  const endDrag = () => {
    if (!drag) return;
    drag = false;
    slideEl.style.transform = ''; slideEl.style.opacity = '';
    if (moved && Math.abs(dx) > 45) show(cur + (dx < 0 ? 1 : -1), dx < 0 ? 1 : -1);
    restart();
  };
  hero.addEventListener('pointerup', endDrag); hero.addEventListener('pointercancel', endDrag);
  hero.addEventListener('click', (e) => { if (moved) { e.stopPropagation(); e.preventDefault(); moved = false; } }, true);
  hero.addEventListener('dragstart', (e) => e.preventDefault());

  // 내 숫자 · 오늘의 일정 · 미니 달력 — 구글 일정은 나중에 와서 다시 그린다
  let ym = t.slice(0, 7), gItems = [];
  function paintStats() {
    const going = mineList(['going']).length, done = mineList(['done']).length, saved = store.get().saved.length;
    const myToday = gather(t, addDays(t, 30), { only: true, g: gItems }).filter((x) => x.end >= t);
    $('#stats', root).innerHTML = [
      ['', 'cal', going + done, '참여 행사', '#/mine?tab=going'], ['v', 'heart', saved, '관심 행사', '#/mine?tab=saved'], ['y', 'star', monthCount, '이번 달 행사', '#/calendar'], ['g', 'clock', myToday.length, '앞으로 30일 내 일정', '#/mine?tab=agenda'],
    ].map(([c, ic, n, l, href]) => `<a class="sc ${c}" href="${href}"><span class="ic0">${icon(ic)}</span><span><b>${n}</b><span>${l}</span></span><span class="arr">${icon('right')}</span></a>`).join('');
  }
  function paintMini() {
    const first = monthStart(ym), start = addDays(first, -dow(first)), cells = [], items = gather(start, addDays(start, 41), { only: true, g: gItems });
    const has = new Set(); items.forEach((x) => { for (let d = x.start; d <= x.end && d <= addDays(start, 41); d = addDays(d, 1)) has.add(d); });
    const live = new Set(); DB.events.forEach((e) => { if (!isLong(e) && e.start >= start && e.start <= addDays(start, 41)) live.add(e.start); });
    for (let i = 0; i < 42; i++) { const d = addDays(start, i); cells.push(`<button type="button" data-d="${d}" class="${d.slice(0, 7) !== ym ? 'o ' : ''}${d === t ? 't ' : ''}${has.has(d) || live.has(d) ? 'h' : ''}" aria-label="${fmtDate(d)}">${+d.slice(8)}</button>`); }
    const todays = gather(t, t, { only: true, g: gItems });
    const fallback = DB.events.filter((e) => e.start <= t && e.end >= t && !isLong(e)).slice(0, 3);
    const cl = clashes(todays).length;
    $('#mini', root).innerHTML = `<div class="mh"><button type="button" class="ib" data-mm="-1" aria-label="이전 달">${icon('left')}</button><h3>${ym.slice(0, 4)}년 ${+ym.slice(5)}월</h3><button type="button" class="ib" data-mm="1" aria-label="다음 달">${icon('right')}</button></div>
     <div class="g">${DOW.map((d) => `<b>${d}</b>`).join('')}${cells.join('')}</div>
     <div class="today-box"><h4>오늘의 일정 · ${md(t)}</h4>${todays.length ? todays.slice(0, 4).map((x) => `<button type="button" class="ti" style="--fc:${x.k === 'fair' ? fc(x.e) : x.k === 'g' ? '#4285f4' : 'var(--pri)'}" ${x.k === 'fair' ? `data-open="${x.e.id}"` : ''}><i></i><span><b>${esc(x.title)}</b><small>${x.k === 'g' ? '구글 캘린더' : x.k === 'me' ? '내 일정' : '담은 행사'}${x.time ? ` · ${esc(x.time)}` : ''}</small></span></button>`).join('') + (cl ? `<p class="note" style="margin:6px 0 0">겹치는 일정이 ${cl}건 있어요</p>` : '')
       : fallback.length ? `<p class="note" style="margin:0 0 4px">담은 일정은 없어요. 오늘 열리는 행사예요.</p>${fallback.map((e) => `<button type="button" class="ti" style="--fc:${fc(e)}" data-open="${e.id}"><i></i><span><b>${esc(e.title)}</b><small>${esc(e.region || '')} ${esc(e.venue || '')}</small></span></button>`).join('')}` : '<p class="note" style="margin:0">오늘 담은 일정이 없어요.</p>'}</div>`;
  }
  root.addEventListener('click', (e) => {
    const m = e.target.closest('[data-mm]'); if (m) { ym = addMonth(ym, +m.dataset.mm); paintMini(); return; }
    const d = e.target.closest('#mini [data-d]'); if (d) location.hash = `#/calendar?d=${d.dataset.d}`;
  });
  // 인사이트 — 이번 달 형식 비율 · 지역 상위
  const up = DB.events.filter((e) => e.end >= t && !isLong(e)), tally = (f) => { const o = {}; for (const e of up) for (const v of [].concat(f(e))) if (v) o[v] = (o[v] || 0) + 1; return o; };
  const form = tally((e) => e.form), region = tally((e) => e.region);
  $('#ins', root).innerHTML = `<div class="card"><h3 style="margin-bottom:10px">형식별 분포</h3>${donut(DB.tax.forms.map((f) => ({ t: f.name, v: form[f.id] || 0, c: `var(--f-${f.id})` })).filter((x) => x.v), { center: String(up.length) })}</div>
    <div class="card"><h3 style="margin-bottom:6px">지역별 상위</h3>${hbars(Object.entries(region).sort((a, b) => b[1] - a[1]).slice(0, 6).map(([k, v]) => ({ t: k, v })))}</div>`;
  paintStats(); paintMini();
  store.on(() => { if (root.isConnected) { paintStats(); paintMini(); } });
  if (me.calendar && store.get().cal.on) {
    const from = addDays(monthStart(t.slice(0, 7)), -7), to = addDays(t, 40);
    loadGoogle(from, to).then((g) => { if (root.isConnected) { gItems = g; paintStats(); paintMini(); } });
  }
}
