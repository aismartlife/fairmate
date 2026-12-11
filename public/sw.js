/* FairMate 서비스 워커 — 앱 설치 · 오프라인. 쪽 · js · 데이터는 네트워크 먼저(새 일정이 바로 보이게), 안 되면 저장본. css · icons 는 저장본 먼저.
 * CSS · JS 를 고치면 CACHE 와 index.html 의 ?v= 를 같이 올린다. */
const CACHE = 'fairmate-20261211c';
const SHELL = ['/', '/css/app.css?v=20261211c', '/js/app.js?v=20261211c', '/js/pages-install.js?v=20261211a', '/js/host.js', '/js/pages-ad.js', '/js/ui.js', '/js/data.js', '/js/daily.js', '/js/parts.js', '/js/charts.js', '/js/account.js', '/js/gcal.js', '/js/agenda.js', '/js/notify.js', '/js/home.js', '/js/calendar.js', '/js/explore.js', '/js/mine.js', '/js/guide.js', '/js/prepare.js', '/js/plan.js', '/js/stats.js', '/js/about.js', '/js/settings.js', '/data/taxonomy.json', '/data/events.json', '/data/stats.json', '/data/sources.json', '/favicon.svg', '/icons/icon-192.png', '/manifest.webmanifest'];
self.addEventListener('install', (e) => { e.waitUntil(caches.open(CACHE).then((c) => c.addAll(SHELL)).then(() => self.skipWaiting())); });
self.addEventListener('activate', (e) => { e.waitUntil(caches.keys().then((ks) => Promise.all(ks.filter((k) => k.startsWith('fairmate-') && k !== CACHE).map((k) => caches.delete(k)))).then(() => self.clients.claim())); });
const net = (req) => fetch(req).then((r) => { if (r.ok) { const c = r.clone(); caches.open(CACHE).then((x) => x.put(req, c)); } return r; }).catch(() => caches.match(req).then((r) => r || (req.mode === 'navigate' ? caches.match('/') : Response.error())));
self.addEventListener('fetch', (e) => {
  const req = e.request, url = new URL(req.url);
  if (req.method !== 'GET' || url.origin !== location.origin || url.pathname.startsWith('/api/')) return;   // 로그인 · 토큰은 저장하지 않는다
  if (req.mode === 'navigate' && (/^\/e\/[^/]+\/?$/.test(url.pathname) || (url.pathname === '/' && url.search))) { e.respondWith(fetch(req).catch(() => caches.match('/'))); return; }   // 행사 주소 · 글 주소(/?d=) — 첫 화면과 같은 쪽(주소마다 따로 저장하지 않는다)
  if (req.mode === 'navigate' || /^\/(js|data)\//.test(url.pathname) || /\.(ics|xml)$/.test(url.pathname)) { e.respondWith(net(req)); return; }
  if (/^\/(css|icons|img)\/|^\/(favicon\.svg|manifest\.webmanifest)$/.test(url.pathname)) {
    e.respondWith(caches.open(CACHE).then(async (c) => { const hit = await c.match(req); const n = fetch(req).then((r) => { if (r.ok) c.put(req, r.clone()); return r; }).catch(() => hit); return hit || n; }));
  }
});

self.addEventListener('notificationclick', (e) => {
  e.notification.close();
  const href = (e.notification.data && e.notification.data.href) || '#/home';
  e.waitUntil(self.clients.matchAll({ type: 'window', includeUncontrolled: true }).then((cs) => { const c = cs[0]; if (c) { c.focus(); return c.navigate('/' + href); } return self.clients.openWindow('/' + href); }));
});
