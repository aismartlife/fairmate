/*! 광고 불러오기 — pages.kr 주소에서, 로그인하지 않은 방문에만 Google 광고 스크립트를 <head> 에 넣는다
 * (원본: pages.kr 저장소 workers/scripts/head-kit/pages-ad.js, 각 사이트에는 head-kit.py 가 복사한다 — 사이트에서 고치지 않는다).
 *   <script src="/js/pages-ad.js" data-in="tm_u" async></script>     ← <head> 안, 방문 수집(t.js) 다음 줄
 *   data-in  로그인해 둔 브라우저인지 아는 표시(쉼표로 여럿) — 쿠키 이름, 또는 ls:<localStorage 키>. 로그인이 없는 사이트는 적지 않는다.
 * 넣지 않는 때: 주소가 pages.kr · *.pages.kr 이 아닐 때(*.pages.dev · 로컬 · 다른 도메인), data-in 의 표시가 하나라도 있을 때.
 */
(function () {
  var h = location.hostname;
  if (h !== 'pages.kr' && h.slice(-9) !== '.pages.kr') return;
  var me = document.currentScript, marks = ((me && me.getAttribute('data-in')) || '').split(',');
  for (var i = 0; i < marks.length; i++) {
    var m = marks[i].replace(/\s/g, '');
    if (!m) continue;
    if (m.indexOf('ls:') === 0) {
      try { if (localStorage.getItem(m.slice(3))) return; } catch (e) { /* 저장소를 못 쓰면 표시가 없는 것으로 본다 */ }
    } else if (new RegExp('(?:^|; )' + m.replace(/[^\w.-]/g, '') + '=[^;]').test(document.cookie)) return;
  }
  var a = document.createElement('script');
  a.async = true;
  a.crossOrigin = 'anonymous';
  a.src = 'https://pagead2.googlesyndication.com/pagead/js/adsbygoogle.js?client=ca-pub-8188211189713465';
  document.head.appendChild(a);
})();
