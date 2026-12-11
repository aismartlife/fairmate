// FairMate — 해시 라우터 · 틀(왼쪽 메뉴 · 위 줄 · 아래 탭) · 로그인 · 알림 · 첫 화면
import { $, $$, esc, icon, h, toast, closeAll, overlay, GLOGO, LOGO } from './ui.js';
import { load, DB, store, popularTerms, suggest, rememberSearch, diff, today } from './data.js';
import { openEvent } from './parts.js';
import { me, loadMe, onMe, login, logout, takeLoginResult, initials } from './account.js';
import { unread, notes, markRead, settle, pushDue } from './notify.js';
import { syncUp } from './agenda.js';

const MENU = [['home', '홈', 'home'], ['calendar', '달력', 'cal'], ['explore', '찾기', 'search'], ['mine', '내 일정', 'heart']];
const MORE = [['guide', '유용 가이드', 'book'], ['plan', '전체 계획', 'list'], ['stats', '통계', 'chart'], ['about', '소개', 'info']];
const TITLE = { calendar: '달력', explore: '행사 찾기', mine: '내 일정', guide: '유용 가이드', plan: '전체 계획', stats: '통계', about: '소개', settings: '설정' };
const ROUTES = {
  home: () => import('./home.js').then((m) => m.home), calendar: () => import('./calendar.js').then((m) => m.calendar), explore: () => import('./explore.js').then((m) => m.explore),
  mine: () => import('./mine.js').then((m) => m.mine), guide: () => import('./guide.js').then((m) => m.guide), plan: () => import('./plan.js').then((m) => m.plan),
  stats: () => import('./stats.js').then((m) => m.stats), about: () => import('./about.js').then((m) => m.about), settings: () => import('./settings.js').then((m) => m.settings),
};
const ALIAS = { types: 'guide' };

const accountBtn = () => {
  if (!me.loaded || !me.ready) return me.loaded && !me.ready ? '' : '<span class="ib"></span>';
  if (!me.user) return `<button type="button" class="gbtn" data-login aria-label="구글로 로그인">${GLOGO}<span>로그인</span></button>`;
  return `<button type="button" class="me" data-acc aria-haspopup="menu" aria-expanded="false" aria-label="내 계정 메뉴"><span class="av">${me.user.picture ? `<img src="${esc(me.user.picture)}" alt="" referrerpolicy="no-referrer">` : esc(initials(me.user))}</span></button>`;
};
const bell = () => { const n = unread().length; return `<button type="button" class="ib w" data-bell aria-label="알림${n ? ` ${n}건` : ''}">${icon('bell')}${n ? `<span class="dot">${n > 9 ? '9+' : n}</span>` : ''}</button>`; };

function shell() {
  const app = $('#app');
  app.innerHTML = `<aside class="side" aria-label="주 메뉴"><a class="logo" href="/">${LOGO}FairMate</a>
   ${[...MENU, ...MORE].map(([id, n, ic]) => `<a class="nv" href="${id === 'home' ? '/' : `#/${id}`}" data-r="${id}">${icon(ic)}${n}</a>`).join('')}
   <a class="nv" href="#/settings" data-r="settings">${icon('gear')}설정</a>
   <span class="gap"></span>
   <div class="promo" id="promo"></div>
   <small>일정·장소는 바뀔 수 있어요. 가기 전에 공식 안내를 꼭 확인하세요.</small></aside>
  <div class="wrap"><header class="top"><a class="logo" href="/">${LOGO}FairMate</a>
   <div class="sbox" id="sbox" role="search"><div class="sin">${icon('search')}<input id="gq" type="search" placeholder="행사명 · 장소 · 주최 · 분야로 검색" autocomplete="off" aria-label="행사 검색" enterkeyhint="search"></div><div class="sug" id="sug" hidden></div></div>
   <span class="sp"></span><a class="ib w" id="msearch" href="#/explore?focus=1" aria-label="검색">${icon('search')}</a><span id="bellw">${bell()}</span><span id="accw" style="position:relative">${accountBtn()}</span></header>
  <main id="main" tabindex="-1"></main></div>
  <nav class="tabs" aria-label="하단 메뉴">${MENU.map(([id, n, ic]) => `<a href="${id === 'home' ? '/' : `#/${id}`}" data-r="${id}">${icon(ic)}<span>${n}</span></a>`).join('')}<button type="button" id="morebtn" aria-label="더보기">${icon('more')}<span>더보기</span></button></nav>`;
  $('#msearch').style.display = 'none';
  const mq = matchMedia('(max-width:1023px)'); const fit = () => { $('#msearch').style.display = mq.matches ? '' : 'none'; }; fit(); mq.addEventListener('change', fit);
  paintPromo();
  $('#morebtn').addEventListener('click', () => {
    const l = overlay({ title: '더보기', small: true, body: `<div>${[...MORE, ['settings', '설정', 'gear']].map(([id, n, ic]) => `<a class="chk" href="#/${id}" style="align-items:center;gap:14px">${icon(ic)}<span class="t" style="font-weight:700">${n}</span></a>`).join('')}</div>` });
    l.body.addEventListener('click', (e) => { if (e.target.closest('a')) l.close(true); });
  });
  document.addEventListener('error', (e) => { const t = e.target; if (t && t.tagName === 'IMG' && t.closest('.pc,.dhero,.hero,.poster')) t.remove(); }, true);   // 그림 주소가 깨지면 이모지 바탕만
  wireSearch(); wireAccount();
  onMe(() => { paintAccount(); paintPromo(); });
  store.on(() => { $('#bellw').innerHTML = bell(); });
}
function paintAccount() { $('#accw').innerHTML = accountBtn(); $('#bellw').innerHTML = bell(); }
function paintPromo() {
  const el = $('#promo'); if (!el) return;
  el.innerHTML = `<svg class="big" viewBox="0 0 64 64" aria-hidden="true"><rect x="8" y="12" width="48" height="44" rx="10" fill="#fff"/><rect x="8" y="12" width="48" height="14" rx="8" fill="#6a4cf5"/><circle cx="22" cy="42" r="5" fill="#ffb86b"/><rect x="32" y="36" width="16" height="4" rx="2" fill="#c9d8ff"/><rect x="32" y="44" width="11" height="4" rx="2" fill="#dcd6ff"/></svg>
   ${me.calendar ? '구글 캘린더와 이어져 있어요<br><span class="muted small" style="font-weight:500">행사를 담으면 내 캘린더에 바로 들어가요</span><a class="btn sm pri" href="#/settings" style="margin-top:10px">연동 설정</a>' : '관심 행사를 내 캘린더에 담아 보세요<br><span class="muted small" style="font-weight:500">구글로 로그인하면 읽기 · 쓰기 권한을 한 번에 받아요</span>' + (me.ready ? '<button type="button" class="btn sm pri" data-login style="margin-top:10px">로그인하고 연동</button>' : '')}`;
}

// ── 검색 상자 ──
function wireSearch() {
  const inp = $('#gq'), box = $('#sug');
  let items = [], hl = -1;
  const go = (q) => { if (q.trim()) rememberSearch(q); box.hidden = true; location.hash = `#/explore?q=${encodeURIComponent(q.trim())}`; };
  const paint = () => {
    const q = inp.value.trim(), S = store.get();
    items = [];
    let html = '';
    if (q) { const s = suggest(q); html += s.map((x) => { items.push(x); return `<button type="button" data-i="${items.length - 1}"><span class="tag">${x.kind}</span>${esc(x.text)}</button>`; }).join(''); items.push({ kind: '검색', text: q }); html += `<button type="button" data-i="${items.length - 1}">${icon('search')} ‘${esc(q)}’ 검색</button>`; }
    else {
      if (S.recent.length) html += `<h4>최근 검색어</h4>${S.recent.slice(0, 5).map((r) => { items.push({ kind: '검색', text: r }); return `<button type="button" data-i="${items.length - 1}">${icon('clock')}${esc(r)}</button>`; }).join('')}`;
      html += `<h4>인기 검색어</h4>${popularTerms(6).map((r) => { items.push({ kind: '검색', text: r }); return `<button type="button" data-i="${items.length - 1}">${icon('star')}${esc(r)}</button>`; }).join('')}`;
    }
    box.innerHTML = html; box.hidden = false; hl = -1;
  };
  const pick = (x) => { if (x.id) { box.hidden = true; inp.value = ''; openEvent(x.id); } else go(x.text); };
  inp.addEventListener('focus', paint);
  inp.addEventListener('input', paint);
  inp.addEventListener('keydown', (e) => {
    const bs = $$('button', box);
    if (e.key === 'ArrowDown' || e.key === 'ArrowUp') { e.preventDefault(); hl = (hl + (e.key === 'ArrowDown' ? 1 : -1) + bs.length) % Math.max(bs.length, 1); bs.forEach((b, i) => b.classList.toggle('hl', i === hl)); }
    else if (e.key === 'Enter') { e.preventDefault(); if (hl >= 0 && bs[hl]) pick(items[+bs[hl].dataset.i]); else go(inp.value); }
    else if (e.key === 'Escape') { box.hidden = true; inp.blur(); }
  });
  box.addEventListener('mousedown', (e) => { const b = e.target.closest('[data-i]'); if (b) { e.preventDefault(); pick(items[+b.dataset.i]); } });
  document.addEventListener('click', (e) => { if (!e.target.closest('#sbox')) box.hidden = true; });
  window.addEventListener('hashchange', () => { if (!location.hash.startsWith('#/explore')) inp.value = ''; });
}

// ── 계정 · 알림 단추 ──
function wireAccount() {
  document.addEventListener('click', async (e) => {
    const lg = e.target.closest('[data-login]');
    if (lg) { e.preventDefault(); login(); return; }
    const old = $('.pop');
    const acc = e.target.closest('[data-acc]');
    if (old && !e.target.closest('.pop')) old.remove();
    if (acc) {
      if (old) { old.remove(); return; }
      const u = me.user;
      const pop = h(`<div class="pop" role="menu"><div class="who"><span class="av">${u.picture ? `<img src="${esc(u.picture)}" alt="" referrerpolicy="no-referrer">` : esc(initials(u))}</span><div style="min-width:0"><b>${esc(u.name || '내 계정')}</b><small>${esc(u.email || '')}</small></div></div>
        <a href="#/mine" role="menuitem">${icon('heart')}내 일정</a><a href="#/settings" role="menuitem">${icon('gear')}설정 · 구글 캘린더 연동</a>
        <button type="button" class="mi" data-out role="menuitem">${icon('logout')}로그아웃</button></div>`);
      acc.parentElement.appendChild(pop);
      pop.addEventListener('click', async (ev) => { if (ev.target.closest('[data-out]')) { await logout(); pop.remove(); toast('로그아웃했어요'); } else if (ev.target.closest('a')) pop.remove(); });
      return;
    }
    if (e.target.closest('[data-bell]')) openBell();
  });
  document.addEventListener('keydown', (e) => { if (e.key === 'Escape') { const p = $('.pop'); if (p) p.remove(); } });
}
function openBell() {
  const list = notes(), read = new Set(store.get().notify.read);
  const l = overlay({ title: '알림', small: true, body: list.length ? list.map((n) => `<a class="nt${read.has(n.id) ? '' : ' un'}" href="${esc(n.href)}" data-n="${esc(n.id)}"><span class="ni">${icon(n.icon)}</span><span><small>${esc(n.kind)}</small><b>${esc(n.title)}</b><small>${esc(n.text)}</small></span></a>`).join('') : '<div class="empty"><b>새 알림이 없어요</b>담은 행사의 시작 · 마감과 관심 분야의 새 행사를 알려 드려요.</div>', foot: '<a class="btn" href="#/settings">알림 설정</a>' + (list.length ? '<button type="button" class="btn pri" data-all>모두 읽음</button>' : '') });
  markRead([]);
  l.body.addEventListener('click', (e) => { const a = e.target.closest('[data-n]'); if (a) { markRead([a.dataset.n]); l.close(true); } });
  const all = $('[data-all]', l.el); if (all) all.addEventListener('click', () => { markRead(list.map((n) => n.id)); l.close(); });
  $('.wf a', l.el).addEventListener('click', () => l.close(true));
}

// ── 라우터 ──
let token = 0;
// 마지막으로 그린 주소 — 창을 닫는 뒤로 가기처럼 주소가 그대로인 popstate 는 다시 그리지 않는다(쪽이 맨 위로 튀지 않게)
const here = () => location.pathname + location.search + location.hash;
let drawn = '';
// 행사 주소 /e/<id> — 홈 위에 그 행사 창을 연다(#/e/<id> 와 같은 화면). 창이 떠 있는 동안만 주소 · 제목 · 대표 주소가 그 행사를 가리키고, 닫으면 첫 화면(/)으로 돌아온다
const EV_PATH = /^\/e\/([^/]+)\/?$/;
const HOME_TITLE = 'FairMate · 박람회 · 전시 · 축제 · 공모전 일정';
function openEventPage(id) {
  const e = DB.byId.get(id), l = openEvent(id);
  if (!l) return;
  const link = $('link[rel="canonical"]'), url = `/e/${encodeURIComponent(id)}`;
  try { history.replaceState(history.state, '', url); } catch { /* 막힌 곳 */ }
  document.title = `${e.title} — FairMate`;
  if (link) link.href = `https://fair.pages.kr${url}`;
  const close = l.close;
  l.close = (p) => { document.title = HOME_TITLE; if (link) link.href = 'https://fair.pages.kr/'; close(p); };
}
async function route() {
  const my = ++token;
  // 길은 해시로 간다 — 행사 주소로 들어왔으면 바닥 칸을 첫 화면(/)으로 바꿔 두고, 해시가 없을 때만 그 행사 창을 연다
  const pe = EV_PATH.exec(location.pathname);
  let pathId = '';
  if (pe) {
    if (!location.hash) { try { pathId = decodeURIComponent(pe[1]); } catch { /* 깨진 주소 */ } }
    try { history.replaceState(null, '', '/' + location.search + location.hash); } catch { /* 막힌 곳 */ }
  }
  // 글 주소 /?d=<id> — 바닥 칸에서는 ?d 를 떼어 두고, 화면을 그린 뒤 그 글 창을 연다(행사 주소와 같은 방식)
  const sp = new URLSearchParams(location.search), readId = sp.get('d') || '';
  if (readId) { sp.delete('d'); const rest = sp.toString(); try { history.replaceState(null, '', location.pathname + (rest ? `?${rest}` : '') + location.hash); } catch { /* 막힌 곳 */ } }
  drawn = here();
  closeAll();
  const raw = location.hash.replace(/^#\/?/, '') || 'home';
  const [path, qs] = raw.split('?');
  const parts = path.split('/');
  let name = ALIAS[parts[0]] || parts[0] || 'home';
  const q = new URLSearchParams(qs || '');
  if (name === 'e') { name = 'home'; setTimeout(() => openEvent(parts[1]), 50); }
  if (!ROUTES[name]) name = 'home';
  $$('[data-r]').forEach((a) => { const on = a.dataset.r === name; a.classList.toggle('on', on); if (on) a.setAttribute('aria-current', 'page'); else a.removeAttribute('aria-current'); });
  const main = $('#main');
  const fn = await ROUTES[name]();
  if (my !== token) return;
  const root = h('<div></div>');
  main.replaceChildren(root);
  main.classList.remove('busy');
  try { await fn(root, q); } catch (e) { console.error(e); root.innerHTML = '<div class="empty"><b>화면을 그리지 못했어요</b>잠시 뒤 다시 열어 주세요.<br><button type="button" class="btn pri" onclick="location.reload()">새로 고침</button></div>'; }
  if (!location.hash.includes('keep')) window.scrollTo(0, 0);
  document.title = name === 'home' ? HOME_TITLE : `${TITLE[name] || 'FairMate'} · FairMate`;
  if (pathId) openEventPage(pathId);
  else if (readId) openRead(readId);
}
// AI 글 — 결과가 늦게 오면(fm:daily) 그때 한 번 더 연다
let waitRead = '';
async function openRead(id) { const m = await import('./guide.js'); waitRead = m.openArticle(id) ? '' : id; }
window.addEventListener('fm:daily', () => { if (waitRead) openRead(waitRead); });

async function boot() {
  try { await load(); } catch (e) {
    $('#app').innerHTML = '<div class="boot"><div style="text-align:center">일정을 불러오지 못했어요<br><small>연결을 확인하고 다시 열어 주세요</small><br><br><button class="btn pri" onclick="location.reload()">다시 시도</button></div></div>';
    return;
  }
  settle();
  const res = takeLoginResult();
  shell();
  await loadMe();
  window.addEventListener('hashchange', route);
  // 홈 링크(/)는 쪽을 새로 읽지 않고 해시만 비워 첫 화면으로 — 새 창·수식 키는 그대로 둔다
  document.addEventListener('click', (e) => {
    const a = e.target.closest('a[href="/"]');
    if (!a || e.defaultPrevented || e.button || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey || a.target === '_blank') return;
    e.preventDefault();
    if (location.hash || location.search) history.pushState(null, '', '/');
    route();
  });
  window.addEventListener('popstate', () => { if (!location.hash && here() !== drawn) route(); });
  await route();
  if (res) loginNotice(res);
  else if (me.calendar) quietSync();
  if ('serviceWorker' in navigator && (location.protocol === 'https:' || location.hostname === 'localhost' || location.hostname === '127.0.0.1')) navigator.serviceWorker.register('/sw.js').catch(() => {});
  pushDue();
}
async function loginNotice(res) {
  if (res === 'ok') {
    toast('로그인했어요 · 구글 캘린더가 연결됐어요', 3000);
    try { const n = await syncUp(); if (n) toast(`담아 둔 일정 ${n}건을 구글 캘린더에 넣었어요`, 4500); } catch { /* 설정에서 다시 */ }
    if (location.hash.startsWith('#/calendar') || location.hash.startsWith('#/mine') || !location.hash) route();
  } else if (res === 'nocal') toast('로그인은 됐지만 캘린더 권한이 빠졌어요. 설정에서 다시 연결해 주세요', 6000, { label: '설정', fn: () => { location.hash = '#/settings'; } });
  else if (res === 'cancel') toast('로그인을 취소했어요');
  else toast('로그인하지 못했어요. 잠시 뒤 다시 해 주세요', 5000);
}
async function quietSync() { try { const n = await syncUp(); if (n) toast(`담아 둔 일정 ${n}건을 구글 캘린더에 넣었어요`, 4000); } catch { /* 조용히 */ } }
boot();
