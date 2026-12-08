// FairMate — 해시 라우터 · 틀(위 줄 · 왼쪽 메뉴 · 아래 탭) · 첫 화면
import { $, $$, esc, icon, h, toast, closeAll } from './ui.js';
import { load, DB, store } from './data.js';
import { openEvent } from './parts.js';

const MENU = [['home', '홈', 'home'], ['calendar', '달력', 'cal'], ['explore', '찾기', 'search'], ['mine', '내 일정', 'heart']];
const MORE = [['types', '유형 가이드', 'book'], ['plan', '준비 계획', 'list'], ['stats', '통계', 'chart'], ['about', '소개', 'info']];
const ROUTES = { home: () => import('./home.js').then((m) => m.home), calendar: () => import('./calendar.js').then((m) => m.calendar), explore: () => import('./explore.js').then((m) => m.explore), mine: () => import('./mine.js').then((m) => m.mine), types: () => import('./types.js').then((m) => m.types), plan: () => import('./plan.js').then((m) => m.plan), stats: () => import('./stats.js').then((m) => m.stats), about: () => import('./about.js').then((m) => m.about) };
const LOGO = '<svg viewBox="0 0 64 64" aria-hidden="true"><rect width="64" height="64" rx="15" fill="#5b5bd6"/><rect x="13" y="17" width="38" height="34" rx="6" fill="#fff"/><rect x="13" y="17" width="38" height="11" rx="5" fill="#ff7a59"/><path d="M22 12v9M42 12v9" stroke="#fff" stroke-width="4" stroke-linecap="round"/><path d="M32 33l2.6 5.2 5.7.8-4.1 4 1 5.7-5.2-2.7-5.1 2.7 1-5.7-4.2-4 5.8-.8z" fill="#5b5bd6"/></svg>';

function shell() {
  const app = $('#app');
  app.innerHTML = `<aside class="side"><a class="logo" href="#/home">${LOGO}FairMate</a>${[...MENU, ...MORE].map(([id, n, ic]) => `<a href="#/${id}" data-r="${id}">${icon(ic)}${n}</a>`).join('')}<span class="gap"></span><small>박람회 · 전시 · 학술 · 축제 일정 종합</small></aside>
  <header class="top"><a class="logo" href="#/home">${LOGO}FairMate</a><span class="sp"></span><a class="ib" href="#/explore" aria-label="검색">${icon('search')}</a><a class="ib" href="#/mine" aria-label="내 일정">${icon('heart')}</a></header>
  <main id="main" tabindex="-1"></main>
  <nav class="tabs" aria-label="주 메뉴">${MENU.map(([id, n, ic]) => `<a href="#/${id}" data-r="${id}">${icon(ic)}<span>${n}</span></a>`).join('')}<button type="button" id="morebtn" aria-label="더보기">${icon('more')}<span>더보기</span></button></nav>`;
  $('#morebtn').addEventListener('click', async () => {
    const { overlay } = await import('./ui.js');
    const l = overlay({ title: '더보기', small: true, body: `<div class="list">${MORE.map(([id, n, ic]) => `<a class="chk" href="#/${id}" data-close style="align-items:center">${icon(ic)}<span class="t">${n}</span></a>`).join('')}</div>` });
    l.body.addEventListener('click', (e) => { if (e.target.closest('a')) l.close(true); });
  });
  document.addEventListener('error', (e) => { const t = e.target; if (t && t.tagName === 'IMG' && t.closest('.ev,.hero')) t.remove(); }, true);   // 그림 주소가 깨지면 이모지 바탕만
}

let token = 0;
async function route() {
  const my = ++token;
  closeAll();
  const raw = location.hash.replace(/^#\/?/, '') || 'home';
  const [path, qs] = raw.split('?');
  const parts = path.split('/');
  let name = parts[0] || 'home';
  const q = new URLSearchParams(qs || '');
  if (name === 'e') { name = 'home'; setTimeout(() => openEvent(parts[1]), 50); }
  if (!ROUTES[name]) name = 'home';
  $$('[data-r]').forEach((a) => a.classList.toggle('on', a.dataset.r === name || (name === 'e' && a.dataset.r === 'home')));
  const main = $('#main');
  const fn = await ROUTES[name]();
  if (my !== token) return;
  const root = h('<div></div>');
  main.replaceChildren(root);
  try { fn(root, q); } catch (e) { console.error(e); root.innerHTML = '<div class="empty"><b>화면을 그리지 못했어요</b>잠시 뒤 다시 열어 주세요.</div>'; }
  window.scrollTo(0, 0);
  document.title = name === 'home' ? 'FairMate · 박람회 · 전시 · 학술 · 축제 일정' : `${({ calendar: '달력', explore: '행사 찾기', mine: '내 일정', types: '유형 가이드', plan: '준비 계획', stats: '통계', about: '소개' })[name]} · FairMate`;
}

async function boot() {
  try { await load(); } catch (e) {
    $('#app').innerHTML = '<div class="boot"><div style="text-align:center">일정을 불러오지 못했어요<br><small>연결을 확인하고 다시 열어 주세요</small><br><br><button class="btn pri" id="retry">다시 시도</button></div></div>'; $('#retry').addEventListener('click', () => location.reload()); return;
  }
  shell();
  window.addEventListener('hashchange', route);
  route();
  if ('serviceWorker' in navigator && (location.protocol === 'https:' || location.hostname === 'localhost' || location.hostname === '127.0.0.1')) navigator.serviceWorker.register('/sw.js').catch(() => {});
}
boot();
