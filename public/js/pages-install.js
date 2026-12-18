window.PagesInstallConfig={"name": "FairMate", "icon": "/icons/icon-192.png", "gains": "아이콘 한 번으로 이번 주 행사가 바로 열려요|내 일정과 준비 체크리스트를 주소창 없이 넓게 봐요|연결이 약해도 마지막 일정이 열려요"};
/*!
 * PAGES 앱 설치 안내 — 모든 사이트가 같은 모양으로 쓰는 하나의 파일(원본: workers/scripts/install-kit/, 각 사이트에는 install-kit.py 가 복사한다).
 *
 * - 브라우저가 설치 창을 띄울 수 있으면(beforeinstallprompt) 붙잡아 두었다가 단추로 띄우고,
 *   못 띄우는 곳(iPhone · 삼성 인터넷 · Mac Safari · 다른 앱 안의 브라우저)에서는 단계마다 예시 그림과 함께 길을 알려 준다.
 * - 안내 창은 한 단계씩 넘겨 보고(이전 · 다음 · 점), 뒤로 가기는 창부터 닫고, 화면 밖으로 나가지 않는다.
 * - 설정: window.PagesInstallConfig = {name, icon, gains, accent, bar} 또는 <script src="/js/pages-install.js" defer data-name="PAGES Music" data-icon="/icons/icon-192.png"
 *          data-gains="좋은 점 하나|좋은 점 둘" data-accent="#3b82f6" data-bar="1"></script>
 *   · data-bar  아래쪽 안내 줄(휴대폰, 두 번째 방문부터) 켜기/끄기 (기본 켬)
 *     화면 아래에 고정 광고(Google 앵커)가 떠 있으면 줄을 그 위로 올린다 — 광고가 접히거나 닫히면 제자리로.
 *   · 바닥글에는 설치 링크를 두지 않는다 — 설정 · 메뉴처럼 필요한 자리에 [data-install] 단추를 사이트가 직접 둔다.
 *   · [data-install] 이 붙은 요소를 누르면 안내 · 설치,  주소에 ?install=1 이 있으면 열 때 안내를 띄운다.
 *   · data-native="1" 이면 브라우저가 스스로 띄우는 설치 안내를 막지 않는다 (기본은 막고 안내 창 · 아래 줄로 대신한다)
 * - window.PagesInstall: info() · install() · open() · mount(el) · onChange(fn) · isApp()
 */
(function () {
  'use strict';
  if (window.PagesInstall) return;
  var script = document.currentScript || document.querySelector('script[src*="pages-install"]');
  var D = Object.assign({}, (script && script.dataset) || {}, window.PagesInstallConfig || {});
  var cfg = {
    name: D.name || document.title.split(/[·|—-]/)[0].trim() || '이 사이트',
    icon: D.icon || '/icons/icon-192.png',
    accent: D.accent || (function () { var m = document.querySelector('meta[name="theme-color"]'); var c = m && m.content; return c && /^#[0-9a-f]{6}$/i.test(c) && lum(c) < 0.85 && lum(c) > 0.12 ? c : '#2563eb'; })(),
    gains: D.gains ? D.gains.split('|').filter(Boolean) : [],
    bar: D.bar !== '0',
    native: D.native === '1',
    key: 'pi:' + location.host + ':'
  };
  function lum(h) { var n = parseInt(h.slice(1), 16); return (0.2126 * (n >> 16) + 0.7152 * ((n >> 8) & 255) + 0.0722 * (n & 255)) / 255; }
  var DEFAULT_GAINS = ['홈 화면의 아이콘으로 주소창 없이 넓게 열려요', '아이콘 한 번으로 바로 열려요', '연결이 약해도 기본 화면이 열려요'];
  var gains = function () { return cfg.gains.length ? cfg.gains : DEFAULT_GAINS; };

  /* ── 저장 · 시각 ── */
  var store = {
    get: function (k, d) { try { var v = localStorage.getItem(cfg.key + k); return v == null ? d : JSON.parse(v); } catch (e) { return d; } },
    set: function (k, v) { try { localStorage.setItem(cfg.key + k, JSON.stringify(v)); } catch (e) { /* 저장할 수 없는 곳 */ } }
  };
  var now = Date.now;
  var esc = function (s) { return String(s).replace(/[&<>"']/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]; }); };

  /* ── 환경 ── */
  var UA = navigator.userAgent;
  var isIos = /iphone|ipad|ipod/i.test(UA) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1);
  var isAndroid = /Android/i.test(UA);
  var isMobile = function () { return isIos || isAndroid || (window.matchMedia && matchMedia('(pointer:coarse) and (max-width: 900px)').matches); };
  function isApp() {
    try {
      if (navigator.standalone) return true;
      return ['standalone', 'fullscreen', 'minimal-ui'].some(function (m) { return matchMedia('(display-mode: ' + m + ')').matches; });
    } catch (e) { return false; }
  }
  var inApp = (function () {
    return /KAKAOTALK/i.test(UA) ? '카카오톡' : /NAVER\(inapp/i.test(UA) ? '네이버 앱' : /Instagram/i.test(UA) ? '인스타그램' : /FBAN|FBAV/i.test(UA) ? '페이스북' : /\bLine\//i.test(UA) ? '라인' : /DaumApps/i.test(UA) ? '다음 앱' : '';
  })();

  /* ── 설치 창 붙잡기 ── */
  var held = { event: null, subs: [] };
  function tell() { held.subs.slice().forEach(function (fn) { try { fn(); } catch (e) { console.error(e); } }); }
  window.addEventListener('beforeinstallprompt', function (e) { if (!cfg.native) e.preventDefault(); held.event = e; tell(); });
  window.addEventListener('appinstalled', function () {
    held.event = null; store.set('installed', now());
    var b = document.querySelector('.pi-bar'); if (b) b.remove();
    closeAll(); toast('홈 화면에 설치했어요'); tell();
  });

  /* ── 설치 방법 ──
   * state: app(앱으로 쓰는 중) · direct(바로 설치) · inapp(다른 앱 안의 브라우저) · manual(메뉴로 설치) · none(설치를 못 하는 브라우저)
   * steps: [{ t: 한 줄, s: 덧붙임, art: 그림 }] */
  function info() {
    var mobile = isMobile();
    if (isApp()) return { state: 'app', title: '지금 앱으로 쓰고 있어요', steps: [] };
    if (inApp) return { state: 'inapp', title: inApp + ' 안에서는 설치할 수 없어요', steps: [
      { t: '화면의 메뉴(⋮ 또는 ···)를 눌러요', s: '오른쪽 위나 아래에 있어요', art: 'inapp-btn' },
      { t: "'다른 브라우저로 열기'를 골라요", s: 'Chrome · Safari 를 고르면 돼요', art: 'inapp-list' },
      { t: '열린 브라우저에서 다시 설치를 눌러요', s: '', art: mobile ? 'done-m' : 'done-d' }
    ] };
    if (held.event) return { state: 'direct', title: '홈 화면에 설치', steps: [
      { t: "아래 '설치' 단추를 눌러요", s: '브라우저의 설치 창이 열려요', art: mobile ? 'android-ok' : 'desk-ok' },
      { t: '홈 화면에 아이콘이 생겨요', s: cfg.name + ' 아이콘을 눌러 바로 열어요', art: mobile ? 'done-m' : 'done-d' }
    ] };
    if (isIos) {
      var other = /CriOS|EdgiOS|FxiOS/i.test(UA);
      return { state: 'manual', title: 'iPhone · iPad 에서 설치', steps: [
        other ? { t: '주소창 옆의 공유 단추를 눌러요', s: '네모에 위쪽 화살표가 있는 모양이에요', art: 'ios-top' }
              : { t: 'Safari 의 공유 단추를 눌러요', s: 'iPhone 은 아래 가운데, iPad 는 위쪽에 있어요', art: 'ios-bottom' },
        { t: "목록을 내려 '홈 화면에 추가'를 골라요", s: '보이지 않으면 목록을 위로 밀어요', art: 'ios-sheet' },
        { t: "오른쪽 위의 '추가'를 눌러요", s: '이름은 그대로 두어도 돼요', art: 'ios-add' },
        { t: '홈 화면에 아이콘이 생겨요', s: '', art: 'done-m' }
      ] };
    }
    if (isAndroid) {
      if (/SamsungBrowser/i.test(UA)) return { state: 'manual', title: '삼성 인터넷에서 설치', steps: [
        { t: '아래의 메뉴(≡)를 눌러요', s: '화면 오른쪽 아래에 있어요', art: 'sam-btn' },
        { t: "'현재 페이지 추가'를 골라요", s: '', art: 'sam-list' },
        { t: "'홈 화면'을 골라요", s: '', art: 'sam-home' },
        { t: '홈 화면에 아이콘이 생겨요', s: '', art: 'done-m' }
      ] };
      return { state: 'manual', title: '휴대폰에서 설치', steps: [
        { t: '브라우저의 메뉴(⋮)를 눌러요', s: '화면 오른쪽 위에 있어요', art: 'and-btn' },
        { t: "'홈 화면에 추가' 또는 '앱 설치'를 골라요", s: '', art: 'and-list' },
        { t: "'설치'를 눌러요", s: '', art: 'android-ok' },
        { t: '홈 화면에 아이콘이 생겨요', s: '', art: 'done-m' }
      ] };
    }
    if (/Firefox/i.test(UA)) return { state: 'none', title: '이 브라우저에서는 앱으로 설치할 수 없어요', steps: [
      { t: 'Chrome · Edge 에서 이 주소를 열어 주세요', s: '열린 뒤 설치 단추가 나타나요', art: '' }
    ] };
    if (/Safari/i.test(UA) && !/Chrome|Chromium|Edg/i.test(UA)) return { state: 'manual', title: 'Mac 의 Safari 에서 설치', steps: [
      { t: "위쪽 메뉴 막대의 '파일'을 눌러요", s: '', art: 'mac-menu' },
      { t: "'Dock에 추가'를 골라요", s: "나타나는 창에서 '추가'를 눌러요", art: 'mac-menu' },
      { t: 'Dock 에 아이콘이 생겨요', s: '', art: 'done-d' }
    ] };
    return { state: 'manual', title: '컴퓨터에서 설치', steps: [
      { t: '주소창 오른쪽 끝의 설치 아이콘을 눌러요', s: '모니터에 아래 화살표가 있는 모양이에요', art: 'desk-icon' },
      { t: "'설치'를 눌러요", s: '아이콘이 없으면 브라우저 메뉴에서 앱 설치(페이지를 앱으로 설치)를 골라요', art: 'desk-ok' },
      { t: '앱 창으로 열려요', s: '', art: 'done-d' }
    ] };
  }

  /* ── 예시 그림 — 브라우저 화면의 일부를 그려 누를 곳을 표시한다 ── */
  var W = 240, H = 132;
  var G = '#c9d0dc', T = '#6b7280', UI = '#fff';
  function ring(x, y, w, h, r) { return '<rect class="pi-ring" fill="none" stroke="currentColor" stroke-width="2.4" x="' + (x - 3) + '" y="' + (y - 3) + '" width="' + (w + 6) + '" height="' + (h + 6) + '" rx="' + (r == null ? 9 : r) + '"/>'; }
  function line(x, y, w) { return '<rect x="' + x + '" y="' + y + '" width="' + w + '" height="5" rx="2.5" fill="' + G + '" opacity=".7"/>'; }
  function txt(x, y, s, o) { o = o || {}; return '<text x="' + x + '" y="' + y + '" font-size="' + (o.s || 10) + '" fill="' + (o.c || T) + '"' + (o.b ? ' font-weight="700"' : '') + (o.a ? ' text-anchor="' + o.a + '"' : '') + '>' + esc(s) + '</text>'; }
  function page() { return line(14, 12, 120) + line(14, 24, 90) + '<rect x="14" y="38" width="212" height="26" rx="6" fill="' + G + '" opacity=".4"/>' + line(14, 72, 170) + line(14, 84, 110); }
  // 아이콘: 공유(네모 + 위 화살표) · 더보기 · 메뉴 · 더하기 · 설치
  function iShare(x, y, c) { return '<g transform="translate(' + x + ' ' + y + ')" fill="none" stroke="' + (c || T) + '" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round"><path d="M-6 -1v9a2 2 0 002 2h8a2 2 0 002-2v-9M0 -9v12M-4 -5l4-4 4 4"/></g>'; }
  function iDots(x, y) { return '<g fill="' + T + '"><circle cx="' + x + '" cy="' + (y - 5) + '" r="1.8"/><circle cx="' + x + '" cy="' + y + '" r="1.8"/><circle cx="' + x + '" cy="' + (y + 5) + '" r="1.8"/></g>'; }
  function iBurger(x, y) { return '<g stroke="' + T + '" stroke-width="1.8" stroke-linecap="round"><path d="M' + (x - 6) + ' ' + (y - 5) + 'h12M' + (x - 6) + ' ' + y + 'h12M' + (x - 6) + ' ' + (y + 5) + 'h12"/></g>'; }
  function iPlus(x, y, c) { return '<g transform="translate(' + x + ' ' + y + ')" fill="none" stroke="' + (c || T) + '" stroke-width="1.6" stroke-linecap="round"><rect x="-7" y="-7" width="14" height="14" rx="3.5"/><path d="M0 -3v6M-3 0h6"/></g>'; }
  function iDesk(x, y, c) { return '<g transform="translate(' + x + ' ' + y + ')" fill="none" stroke="' + (c || T) + '" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round"><rect x="-7" y="-6" width="14" height="10" rx="2"/><path d="M0 -3v5M-2.5 0L0 2.5 2.5 0M-3 7h6"/></g>'; }
  function appIcon(x, y, s) { return '<image href="' + esc(cfg.icon) + '" x="' + x + '" y="' + y + '" width="' + s + '" height="' + s + '" preserveAspectRatio="xMidYMid slice" clip-path="inset(0 round ' + Math.round(s * 0.22) + 'px)"/>'; }
  function urlbar(x, y, w, right) { return '<rect x="' + x + '" y="' + y + '" width="' + w + '" height="22" rx="11" fill="' + UI + '" stroke="' + G + '"/>' + '<rect x="' + (x + 12) + '" y="' + (y + 8) + '" width="' + Math.min(90, w - 40) + '" height="6" rx="3" fill="' + G + '"/>' + (right || ''); }
  function dialog(x, y, w, h, title, ok, okLabel, cancel) {
    return '<rect x="' + x + '" y="' + y + '" width="' + w + '" height="' + h + '" rx="10" fill="' + UI + '" stroke="' + G + '"/>' +
      txt(x + 12, y + 18, title, { b: 1, c: '#374151' }) + appIcon(x + 12, y + 28, 26) + txt(x + 46, y + 41, cfg.name, { c: '#374151' }) +
      txt(x + w - 98, y + h - 10, cancel || '취소', {}) + (ok ? '<rect x="' + (x + w - 52) + '" y="' + (y + h - 24) + '" width="42" height="18" rx="9" fill="currentColor"/>' + txt(x + w - 31, y + h - 11.5, okLabel || '설치', { c: '#fff', a: 'middle', b: 1 }) : '');
  }
  function row(x, y, w, label, on, ico) {
    return (on ? '<rect x="' + x + '" y="' + y + '" width="' + w + '" height="22" rx="6" fill="currentColor" opacity=".12"/>' : '') + (ico || '') + txt(x + 34, y + 15, label, { c: on ? '#111827' : T, b: on });
  }
  var SCENES = {
    'ios-bottom': function () {
      return page() + '<rect x="0" y="92" width="' + W + '" height="40" fill="' + UI + '" stroke="' + G + '"/>' + 
        '<g fill="none" stroke="' + T + '" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round"><path d="M34 106l-5 6 5 6"/><path d="M70 106l5 6-5 6"/><rect x="155" y="105" width="14" height="14" rx="2.5" transform="translate(7 0)" opacity="0"/><path d="M190 108h12v13h-12zM194 104h12v13" opacity=".9"/></g>' +
        ring(107, 100, 26, 24, 8) + iShare(120, 114, 'currentColor');
    },
    'ios-top': function () {
      return page() + '<rect x="0" y="0" width="' + W + '" height="40" fill="#e9edf3"/>' + urlbar(14, 9, 212, '') + ring(196, 8, 26, 24, 8) + iShare(209, 21, 'currentColor') ;
    },
    'ios-sheet': function () {
      return '<rect width="' + W + '" height="' + H + '" fill="#cfd5df"/><rect x="10" y="14" width="220" height="130" rx="14" fill="' + UI + '"/><rect x="104" y="20" width="32" height="4" rx="2" fill="' + G + '"/>' +
        row(18, 30, 204, '링크 복사', false) + row(18, 54, 204, '북마크에 추가', false) + row(18, 78, 204, '홈 화면에 추가', true, iPlus(36, 89, 'currentColor') + ring(18, 78, 204, 22, 8)) + row(18, 102, 204, '즐겨찾기에 추가', false);
    },
    'ios-add': function () {
      return '<rect width="' + W + '" height="' + H + '" fill="#cfd5df"/><rect x="14" y="10" width="212" height="122" rx="14" fill="#f3f4f6"/>' + txt(26, 31, '취소', { c: '#2563eb' }) + txt(120, 31, '홈 화면에 추가', { a: 'middle', b: 1, c: '#111827' }) +
        '<rect x="188" y="17" width="30" height="20" rx="10" fill="currentColor" opacity=".14"/>' + txt(203, 31, '추가', { a: 'middle', b: 1, c: 'currentColor' }) + ring(188, 17, 30, 20, 10) +
        '<rect x="26" y="46" width="188" height="48" rx="10" fill="' + UI + '"/>' + appIcon(36, 54, 32) + txt(80, 76, cfg.name, { c: '#111827' })  + txt(36, 112, 'https://' + location.host, { s: 9 });
    },
    'and-btn': function () {
      return page() + '<rect x="0" y="0" width="' + W + '" height="40" fill="#e9edf3"/>' + urlbar(10, 9, 190, '') + ring(208, 6, 26, 28, 8) + iDots(221, 20);
    },
    'and-list': function () {
      return '<rect width="' + W + '" height="' + H + '" fill="#e9edf3"/><rect x="92" y="6" width="140" height="122" rx="10" fill="' + UI + '" stroke="' + G + '"/>' +
        row(100, 12, 124, '새 탭', false) + row(100, 36, 124, '북마크', false) + row(100, 60, 124, '앱 설치', true, iDesk(116, 71, 'currentColor') + ring(100, 60, 124, 22, 7)) + row(100, 84, 124, '공유…', false) + row(100, 106, 124, '설정', false);
    },
    'android-ok': function () { return '<rect width="' + W + '" height="' + H + '" fill="#d7dce5"/>' + dialog(26, 14, 188, 100, '앱 설치', true, '설치') + ring(162, 90, 46, 22, 11); },
    'desk-icon': function () {
      return '<rect width="' + W + '" height="' + H + '" fill="#eef1f6"/><rect x="0" y="0" width="' + W + '" height="42" fill="#dfe4ec"/>' + urlbar(34, 10, 196, '') +
        '<g fill="none" stroke="' + T + '" stroke-width="1.7" stroke-linecap="round"><path d="M16 22l-5 0M13 18l-4 4 4 4"/></g>' + ring(196, 9, 28, 24, 8) + iDesk(210, 21, 'currentColor') + line(14, 56, 120) + line(14, 68, 90) + '<rect x="14" y="82" width="212" height="34" rx="6" fill="' + G + '" opacity=".4"/>';
    },
    'desk-ok': function () { return '<rect width="' + W + '" height="' + H + '" fill="#d7dce5"/>' + dialog(40, 12, 168, 104, '앱 설치', true, '설치') + ring(156, 92, 46, 22, 11); },
    'sam-btn': function () {
      return page() + '<rect x="0" y="92" width="' + W + '" height="40" fill="' + UI + '" stroke="' + G + '"/><g fill="none" stroke="' + T + '" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round"><path d="M30 106l-5 6 5 6"/><path d="M64 106l5 6-5 6"/><path d="M100 118l8-12 8 12z" opacity="0"/><rect x="108" y="104" width="14" height="14" rx="3"/></g>' + ring(196, 98, 30, 28, 8) + iBurger(211, 112);
    },
    'sam-list': function () {
      return '<rect width="' + W + '" height="' + H + '" fill="#d7dce5"/><rect x="10" y="8" width="220" height="116" rx="12" fill="' + UI + '"/>' +
        row(18, 16, 204, '북마크', false) + row(18, 40, 204, '기록', false) + row(18, 64, 204, '현재 페이지 추가', true, iPlus(36, 75, 'currentColor') + ring(18, 64, 204, 22, 7)) + row(18, 88, 204, '설정', false);
    },
    'sam-home': function () {
      return '<rect width="' + W + '" height="' + H + '" fill="#d7dce5"/><rect x="30" y="16" width="180" height="100" rx="12" fill="' + UI + '"/>' + txt(44, 38, '현재 페이지 추가', { b: 1, c: '#111827' }) +
        row(40, 48, 160, '북마크', false) + row(40, 72, 160, '홈 화면', true, iPlus(56, 83, 'currentColor') + ring(40, 72, 160, 22, 7));
    },
    'mac-menu': function () {
      return '<rect width="' + W + '" height="' + H + '" fill="#eef1f6"/><rect x="0" y="0" width="' + W + '" height="20" fill="#dfe4ec"/>' + txt(14, 14, 'Safari', { b: 1, c: '#374151' }) + '<rect x="52" y="3" width="30" height="15" rx="4" fill="currentColor" opacity=".18"/>' + ring(52, 3, 30, 15, 5) + txt(67, 14, '파일', { a: 'middle', b: 1, c: '#111827' }) + txt(98, 14, '편집', {}) + txt(130, 14, '보기', {}) +
        '<rect x="48" y="22" width="150" height="100" rx="8" fill="' + UI + '" stroke="' + G + '"/>' + row(54, 28, 138, '새 윈도', false) + row(54, 52, 138, 'Dock에 추가…', true, ring(54, 52, 138, 22, 6)) + row(54, 76, 138, '공유…', false) + row(54, 98, 138, '인쇄…', false);
    },
    'inapp-btn': function () {
      return page() + '<rect x="0" y="0" width="' + W + '" height="38" fill="#e9edf3"/>' + txt(14, 24, '✕', { c: T, s: 12 }) + ring(206, 5, 28, 28, 8) + iDots(220, 19);
    },
    'inapp-list': function () {
      return '<rect width="' + W + '" height="' + H + '" fill="#e9edf3"/><rect x="62" y="6" width="170" height="118" rx="10" fill="' + UI + '" stroke="' + G + '"/>' +
        row(70, 12, 154, '공유하기', false) + row(70, 36, 154, '링크 복사', false) + row(70, 60, 154, '다른 브라우저로 열기', true, ring(70, 60, 154, 22, 7)) + row(70, 84, 154, '새로고침', false);
    },
    'done-m': function () {
      var cells = '', i, j, x, y;
      for (j = 0; j < 2; j++) for (i = 0; i < 4; i++) { if (j === 0 && i === 1) continue; x = 30 + i * 46; y = 20 + j * 44; cells += '<rect x="' + x + '" y="' + y + '" width="30" height="30" rx="7" fill="' + G + '" opacity=".55"/>'; }
      return '<rect width="' + W + '" height="' + H + '" fill="#c7d3e6"/>' + cells + appIcon(76, 20, 30) + ring(76, 20, 30, 30, 8) + txt(91, 62, cfg.name, { a: 'middle', s: 8, c: '#111827', b: 1 }) + '<rect x="30" y="100" width="180" height="26" rx="13" fill="#fff" opacity=".55"/>';
    },
    'done-d': function () {
      return '<rect width="' + W + '" height="' + H + '" fill="#c7d3e6"/><rect x="20" y="12" width="200" height="74" rx="8" fill="' + UI + '" opacity=".9"/><rect x="20" y="12" width="200" height="14" rx="7" fill="#e5e9f0"/><g fill="#d1d5db"><circle cx="30" cy="19" r="2.5"/><circle cx="39" cy="19" r="2.5"/><circle cx="48" cy="19" r="2.5"/></g>' + line(32, 40, 120) + line(32, 52, 90) +
        '<rect x="60" y="96" width="120" height="28" rx="12" fill="#fff" opacity=".6"/><rect x="72" y="100" width="20" height="20" rx="5" fill="' + G + '"/>' + appIcon(102, 99, 22) + ring(102, 99, 22, 22, 6) + '<rect x="132" y="100" width="20" height="20" rx="5" fill="' + G + '"/><rect x="156" y="100" width="20" height="20" rx="5" fill="' + G + '" opacity=".6"/>';
    }
  };
  function art(name) {
    var fn = SCENES[name];
    if (!fn) return '';
    ensureStyle();
    return '<svg class="pi-art" viewBox="0 0 ' + W + ' ' + H + '" role="img" aria-label="예시 그림" font-family="system-ui,-apple-system,\'Noto Sans KR\',sans-serif" preserveAspectRatio="xMidYMid meet">' + fn() + '</svg>';
  }

  /* ── 모양 ── */
  var CSS = '' +
    '.pi-ov{position:fixed;inset:0;z-index:2147483000;display:flex;align-items:center;justify-content:center;padding:12px;background:rgba(15,23,42,.5);overscroll-behavior:contain;touch-action:none}' +
    '.pi-inl,.pi-box{--pi:' + cfg.accent + '}.pi-inl{display:block}.pi-inl .pi-cap small,.pi-inl .pi-gains li{color:inherit;opacity:.72}.pi-inl .pi-gains{border-color:rgba(127,127,127,.25)}.pi-box{width:min(420px,100%);max-height:calc(100dvh - 24px);display:flex;flex-direction:column;background:#fff;color:#111827;border-radius:18px;box-shadow:0 20px 60px rgba(15,23,42,.35);overflow:hidden;font:14px/1.5 system-ui,-apple-system,"Noto Sans KR",sans-serif;animation:pi-up .22s ease-out}' +
    '.pi-hd{display:flex;align-items:center;gap:10px;padding:12px 12px 10px 14px;border-bottom:1px solid #eef0f4}.pi-hd img{width:34px;height:34px;border-radius:9px;flex:none}.pi-hd b{flex:1;min-width:0;font-size:15px;line-height:1.3}.pi-hd small{display:block;font-weight:400;color:#6b7280;font-size:12px}' +
    '.pi-x{flex:none;width:34px;height:34px;border:0;border-radius:50%;background:transparent;color:#6b7280;font-size:20px;line-height:1;cursor:pointer}.pi-x:hover{background:#f1f3f7}' +
    '.pi-bd{flex:1;min-height:0;overflow:auto;padding:12px 14px 6px;-webkit-overflow-scrolling:touch;overscroll-behavior:contain;touch-action:pan-y}' +
    '.pi-box *,.pi-bar *{box-sizing:border-box}' +
    '.pi-art{display:block;width:100%;height:auto;max-height:min(30dvh,190px);border-radius:12px;background:#eef1f6;border:1px solid #e5e8ee;color:var(--pi)}' +
    '.pi-ring{fill:none;stroke:var(--pi,currentColor);stroke-width:2.4;animation:pi-pulse 1.4s ease-in-out infinite;transform-box:fill-box;transform-origin:center}' +
    '.pi-cap{display:flex;gap:10px;align-items:flex-start;margin:12px 0 4px}.pi-n{flex:none;width:24px;height:24px;border-radius:50%;background:var(--pi);color:#fff;font-size:12px;font-weight:800;display:grid;place-items:center;margin-top:1px}.pi-cap b{display:block;font-size:14.5px;line-height:1.4}.pi-cap small{display:block;color:#6b7280;font-size:12.5px;margin-top:1px}' +
    '.pi-dots{display:flex;gap:6px;justify-content:center;margin:10px 0 4px}.pi-dots button{width:8px;height:8px;padding:0;border:0;border-radius:50%;background:#d5d9e1;cursor:pointer}.pi-dots button.on{width:20px;border-radius:4px;background:var(--pi)}' +
    '.pi-gains{margin:10px 0 6px;padding:10px 0 0;border-top:1px solid #eef0f4;list-style:none;display:grid;gap:5px}.pi-gains li{display:flex;gap:7px;color:#6b7280;font-size:12.5px;line-height:1.45}.pi-gains li:before{content:"✓";color:#16a34a;font-weight:800;flex:none}' +
    '.pi-ft{display:flex;gap:8px;padding:10px 14px calc(12px + env(safe-area-inset-bottom));border-top:1px solid #eef0f4}.pi-ft button{flex:1;min-height:42px;border-radius:12px;border:1px solid #d5d9e1;background:#fff;color:#111827;font:inherit;font-weight:700;cursor:pointer}.pi-ft .pri{background:var(--pi);border-color:var(--pi);color:#fff}.pi-ft button[disabled]{opacity:.4;cursor:default}' +
    '.pi-ok{display:flex;gap:8px;align-items:center;padding:12px;border-radius:12px;background:#ecfdf5;color:#065f46;font-weight:700}' +
    '.pi-bar{--pi:' + cfg.accent + ';position:fixed;left:10px;right:10px;bottom:calc(var(--tabs,0px) + env(safe-area-inset-bottom) + 10px);z-index:2147482000;margin:0 auto;max-width:520px;display:flex;align-items:center;gap:10px;padding:10px 8px 10px 12px;border-radius:16px;background:#fff;color:#111827;border:1px solid #e5e8ee;box-shadow:0 10px 34px rgba(20,30,60,.22);font:13px/1.4 system-ui,-apple-system,"Noto Sans KR",sans-serif;animation:pi-up .25s ease-out}' +
    '.pi-bar img{width:36px;height:36px;border-radius:9px;flex:none}.pi-bar span{flex:1;min-width:0}.pi-bar b{display:block;font-size:13.5px;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}.pi-bar small{display:block;color:#6b7280;font-size:12px;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}' +
    '.pi-bar .go{flex:none;min-height:36px;padding:0 14px;border:0;border-radius:10px;background:var(--pi);color:#fff;font:inherit;font-weight:700;cursor:pointer}.pi-bar .no{flex:none;width:32px;height:32px;border:0;border-radius:50%;background:transparent;color:#6b7280;font-size:18px;cursor:pointer}' +
    '.pi-toast{position:fixed;left:50%;bottom:calc(env(safe-area-inset-bottom) + 90px);transform:translateX(-50%);z-index:2147483100;background:#111827;color:#fff;padding:10px 16px;border-radius:12px;font:13px system-ui,-apple-system,"Noto Sans KR",sans-serif;max-width:90vw}' +
    '@keyframes pi-up{from{opacity:0;transform:translateY(14px)}to{opacity:1;transform:none}}@keyframes pi-pulse{0%,100%{opacity:1}50%{opacity:.25}}' +
    '@media (max-width:480px){.pi-ov{padding:0;align-items:flex-end}.pi-box{width:100%;max-height:100dvh;border-radius:18px 18px 0 0}}' +
    '@media (max-height:420px){.pi-art{max-height:34dvh}.pi-ov{padding:6px}.pi-box{max-height:calc(100dvh - 12px);border-radius:14px}}' +
    '@media (prefers-reduced-motion:reduce){.pi-ring,.pi-box,.pi-bar{animation:none}}' +
    '@media (prefers-color-scheme:dark){.pi-box,.pi-bar{background:#1c2230;color:#eef1f6;border-color:#2c3446}.pi-hd,.pi-ft,.pi-gains{border-color:#2c3446}.pi-ft button{background:#232a3b;border-color:#2c3446;color:#eef1f6}.pi-ft .pri{background:var(--pi);border-color:var(--pi);color:#fff}.pi-hd small,.pi-cap small,.pi-gains li,.pi-bar small,.pi-x,.pi-bar .no{color:#9aa4b8}.pi-x:hover{background:#2a3144}.pi-dots button{background:#3a4358}.pi-dots button.on{background:var(--pi)}.pi-ok{background:#12372b;color:#a7f3d0}}';
  var styled = false;
  function ensureStyle() {
    if (styled) return; styled = true;
    var s = document.createElement('style'); s.setAttribute('data-pi', ''); s.textContent = CSS; document.head.appendChild(s);
  }

  /* ── 작은 도우미 ── */
  function toast(msg) {
    ensureStyle();
    var t = document.createElement('div'); t.className = 'pi-toast'; t.setAttribute('role', 'status'); t.textContent = msg; document.body.appendChild(t);
    setTimeout(function () { t.remove(); }, 3200);
  }
  var layers = [];
  function closeAll() { layers.slice().reverse().forEach(function (l) { l.close(true); }); }

  /* 창이 떠 있는 동안 뒤쪽 쪽을 그 자리에 묶는다 — 뒤쪽이 스크롤되면 주소창이 숨었다 나오며 창이 흔들린다.
     body 를 position:fixed 로 세우고(iOS 도 막힌다) 닫을 때 같은 자리로 돌려놓는다. */
  var locked = null;
  function lockScroll() {
    if (locked) return;
    var de = document.documentElement, b = document.body, y = window.scrollY || de.scrollTop || 0, gap = window.innerWidth - de.clientWidth;
    var set = [[de, 'overflow', 'hidden'], [b, 'position', 'fixed'], [b, 'top', -y + 'px'], [b, 'left', '0'], [b, 'right', '0'], [b, 'width', '100%'], [b, 'overflow', 'hidden']];
    if (gap > 0) set.push([b, 'paddingRight', gap + 'px']);
    locked = { y: y, old: set.map(function (x) { return [x[0], x[1], x[0].style[x[1]]]; }) };
    set.forEach(function (x) { x[0].style[x[1]] = x[2]; });
  }
  function unlockScroll() {
    if (!locked || layers.length) return;
    var de = document.documentElement, y = locked.y;
    locked.old.forEach(function (x) { x[0].style[x[1]] = x[2]; });
    locked = null;
    var sb = de.style.scrollBehavior; de.style.scrollBehavior = 'auto';
    window.scrollTo(0, y); de.style.scrollBehavior = sb;
  }

  /* ── 단계 안내(창 안 · 설정 쪽 어디든 같은 모양) ── */
  function mount(el, opt) {
    opt = opt || {};
    ensureStyle();
    var i = info(), at = 0;
    if (i.state === 'app') { el.classList.add('pi-inl'); el.innerHTML = '<div class="pi-ok">✓ 지금 앱으로 쓰고 있어요</div>'; return { destroy: function () {} }; }
    el.classList.add('pi-inl');
    el.innerHTML = '<div class="pi-stage"></div><div class="pi-dots" role="tablist" aria-label="단계"></div>' + (opt.gains === false ? '' : '<ul class="pi-gains">' + gains().map(function (g) { return '<li>' + esc(g) + '</li>'; }).join('') + '</ul>');
    var stage = el.querySelector('.pi-stage'), dots = el.querySelector('.pi-dots');
    var n = i.steps.length;
    dots.innerHTML = n > 1 ? i.steps.map(function (s, k) { return '<button type="button" role="tab" aria-label="' + (k + 1) + '단계"></button>'; }).join('') : '';
    function paint() {
      var s = i.steps[at];
      stage.innerHTML = (s.art ? art(s.art) : '') + '<div class="pi-cap"><span class="pi-n">' + (at + 1) + '</span><span><b>' + esc(s.t) + '</b>' + (s.s ? '<small>' + esc(s.s) + '</small>' : '') + '</span></div>';
      Array.prototype.forEach.call(dots.children, function (d, k) { d.classList.toggle('on', k === at); d.setAttribute('aria-selected', k === at); });
      if (opt.onStep) opt.onStep(at, n);
    }
    dots.addEventListener('click', function (e) { var b = e.target.closest('button'); if (!b) return; at = Array.prototype.indexOf.call(dots.children, b); paint(); });
    var sx = null;
    stage.addEventListener('touchstart', function (e) { sx = e.touches[0].clientX; }, { passive: true });
    stage.addEventListener('touchend', function (e) { if (sx == null) return; var dx = e.changedTouches[0].clientX - sx; sx = null; if (Math.abs(dx) > 40) go(dx < 0 ? 1 : -1); });
    function go(d) { var m = Math.max(0, Math.min(n - 1, at + d)); if (m !== at) { at = m; paint(); } }
    paint();
    return { go: go, at: function () { return at; }, count: n, destroy: function () { el.innerHTML = ''; } };
  }

  /* ── 안내 창 ── */
  function open() {
    ensureStyle();
    var i = info();
    var prev = document.activeElement;
    var ov = document.createElement('div'); ov.className = 'pi-ov';
    ov.innerHTML = '<div class="pi-box" role="dialog" aria-modal="true" aria-label="' + esc(cfg.name) + ' 앱 설치" tabindex="-1">' +
      '<div class="pi-hd"><img src="' + esc(cfg.icon) + '" alt="" width="34" height="34"><b>' + esc(i.title) + '<small>' + esc(cfg.name) + '</small></b><button type="button" class="pi-x" aria-label="닫기">×</button></div>' +
      '<div class="pi-bd"></div><div class="pi-ft"></div></div>';
    var box = ov.firstChild, bd = box.querySelector('.pi-bd'), ft = box.querySelector('.pi-ft');
    var m = null;
    function foot(at, n) {
      if (!n) { ft.innerHTML = '<button type="button" data-c>닫기</button>'; return; }
      var last = at === n - 1;
      ft.innerHTML = '<button type="button" data-p ' + (at ? '' : 'disabled') + '>이전</button>' + (i.state === 'direct' && last ? '<button type="button" class="pri" data-i>설치</button>' : last ? '<button type="button" class="pri" data-c>확인</button>' : '<button type="button" class="pri" data-n>다음</button>');
    }
    if (i.state === 'app') { bd.innerHTML = '<div class="pi-ok">✓ 지금 앱으로 쓰고 있어요</div>'; foot(0, 0); }
    else if (i.state === 'direct') { m = mount(bd, { onStep: foot }); }
    else { m = mount(bd, { onStep: foot }); }
    ft.addEventListener('click', function (e) {
      var b = e.target.closest('button'); if (!b || b.disabled) return;
      if (b.hasAttribute('data-p')) m.go(-1); else if (b.hasAttribute('data-n')) m.go(1);
      else if (b.hasAttribute('data-c')) layer.close();
      else if (b.hasAttribute('data-i')) { layer.close(); install(true); }
    });
    box.querySelector('.pi-x').addEventListener('click', function () { layer.close(); });
    ov.addEventListener('mousedown', function (e) { if (e.target === ov) layer.close(); });
    // 본문이 넘길 것이 없거나 끝에 닿았을 때의 끌기는 여기서 멈춘다(뒤쪽으로 번지지 않게)
    var ty = 0;
    ov.addEventListener('touchstart', function (e) { ty = e.touches[0].clientY; }, { passive: true });
    ov.addEventListener('touchmove', function (e) {
      if (e.touches.length > 1) { e.preventDefault(); return; }
      var dy = e.touches[0].clientY - ty;
      if (!bd.contains(e.target) || bd.scrollHeight <= bd.clientHeight + 1) { e.preventDefault(); return; }
      if ((dy > 0 && bd.scrollTop <= 0) || (dy < 0 && bd.scrollTop + bd.clientHeight >= bd.scrollHeight - 1)) e.preventDefault();
    }, { passive: false });
    ov.addEventListener('wheel', function (e) {
      if (!bd.contains(e.target) || bd.scrollHeight <= bd.clientHeight + 1) e.preventDefault();
    }, { passive: false });
    var layer = { close: function (fromPop) {
      var k = layers.indexOf(layer); if (k < 0) return; layers.splice(k, 1);
      document.removeEventListener('keydown', onKey, true); window.removeEventListener('popstate', onPop);
      ov.remove(); unlockScroll(); if (prev && prev.focus) try { prev.focus({ preventScroll: true }); } catch (e) { /* 사라진 요소 */ }
      if (!fromPop && history.state && history.state.pagesInstall === layer.id) history.back();
    } };
    layer.id = now();
    function onPop() { layer.close(true); }
    function onKey(e) {
      if (layers[layers.length - 1] !== layer) return;
      if (e.key === 'Escape') { e.preventDefault(); layer.close(); }
      else if (m && e.key === 'ArrowRight') m.go(1); else if (m && e.key === 'ArrowLeft') m.go(-1);
      else if (e.key === 'Tab') { var f = box.querySelectorAll('button:not([disabled])'); if (!f.length) return; var a = f[0], z = f[f.length - 1]; if (e.shiftKey && document.activeElement === a) { e.preventDefault(); z.focus(); } else if (!e.shiftKey && document.activeElement === z) { e.preventDefault(); a.focus(); } }
    }
    layers.push(layer);
    try { history.pushState(Object.assign({}, history.state, { pagesInstall: layer.id }), '', location.href); } catch (e) { /* 막힌 곳 */ }
    window.addEventListener('popstate', onPop);
    document.addEventListener('keydown', onKey, true);
    lockScroll();
    document.body.appendChild(ov);
    var go = box.querySelector('.pri') || box.querySelector('button'); if (go) go.focus({ preventScroll: true });
    return layer;
  }

  // 설치 창을 띄울 수 있으면 띄우고(답: 설치했으면 true), 아니면 길을 알려 준다. direct=true 면 안내 없이 바로 설치 창.
  function install(direct) {
    var ev = held.event;
    if (!ev) { if (isApp()) return Promise.resolve(true); open(); return Promise.resolve(false); }
    if (!direct && info().state === 'direct') { open(); return Promise.resolve(false); }
    held.event = null;
    return Promise.resolve().then(function () { ev['prompt'](); return ev.userChoice; }).then(function (r) { tell(); return r.outcome === 'accepted'; }, function () { tell(); return false; });
  }

  /* ── 아래 안내 줄(휴대폰) · 바닥글 링크 · [data-install] ── */
  function bar() {
    if (!isMobile() || document.querySelector('.pi-bar')) return;
    var first = store.get('seen', 0);
    if (!first) { store.set('seen', now()); return; }
    if (store.get('installed', 0) || now() - first < 600e3 || now() - store.get('hide', 0) < 14 * 864e5) return;
    var st = info().state;
    if (st === 'app' || st === 'none') return;
    ensureStyle();
    var b = document.createElement('div'); b.className = 'pi-bar'; b.setAttribute('role', 'region'); b.setAttribute('aria-label', '앱 설치');
    b.innerHTML = '<img src="' + esc(cfg.icon) + '" alt="" width="36" height="36"><span><b>' + esc(cfg.name) + ' 를 홈 화면에</b><small>아이콘 한 번으로 바로 열어요</small></span><button type="button" class="go">설치</button><button type="button" class="no" aria-label="닫기">×</button>';
    b.querySelector('.go').addEventListener('click', function () { install().then(function (ok) { if (ok) b.remove(); }); });
    b.querySelector('.no').addEventListener('click', function () { store.set('hide', now()); b.remove(); });
    document.body.appendChild(b);
    var seen = '', timer = setInterval(lift, 1000);
    function lift() {
      if (!b.isConnected) { clearInterval(timer); window.removeEventListener('resize', lift); return; }
      var ad = document.querySelector('ins.adsbygoogle[data-anchor-status="displayed"]'), r = ad && ad.getBoundingClientRect();
      var key = r ? [Math.round(r.top), Math.round(r.height), innerHeight].join() : '';
      if (key === seen) return;
      seen = key;
      var up = adCover(ad, r);
      b.style.bottom = up ? 'calc(' + up + 'px + 10px)' : '';
    }
    window.addEventListener('resize', lift);
    lift();
  }
  /* 화면 아래에 붙은 고정 광고가 덮는 높이(px) — 광고 상자의 빈 자리는 빼고, 실제로 눌리는 데까지만 잰다 */
  function adCover(ad, r) {
    var H = innerHeight;
    if (!ad || r.height < 10 || r.bottom < H - 2) return 0;
    var W = innerWidth, xs = [28, W / 2, W - 28];   // 왼쪽 · 오른쪽 끝도 잰다 — 광고의 접기 손잡이가 한쪽에 붙어 있다
    function inAd(y) { for (var i = 0; i < xs.length; i++) { var e = document.elementFromPoint(xs[i], y); if (e && ad.contains(e)) return true; } return false; }
    for (var y = H - 4; y > H * 0.3; y -= 12) if (!inAd(y)) return H - y;
    return Math.round(H * 0.7);
  }
  document.addEventListener('click', function (e) {
    var t = e.target.closest && e.target.closest('[data-install]');
    if (!t) return;
    e.preventDefault(); install();
  });
  function start() {
    var q = new URLSearchParams(location.search);
    if (q.get('install') === '1' && !isApp()) { q.delete('install'); try { history.replaceState(history.state, '', location.pathname + (q.toString() ? '?' + q : '') + location.hash); } catch (e) { /* 그대로 */ } setTimeout(open, 400); }
    if (!store.get('seen', 0)) store.set('seen', now());
    if (cfg.bar) { setTimeout(bar, 2500); held.subs.push(function () { bar(); }); }
  }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', start); else start();

  window.PagesInstall = {
    info: info, install: install, open: open, showBar: bar, mount: mount, isApp: isApp, art: art,
    onChange: function (fn) { held.subs.push(fn); return function () { held.subs = held.subs.filter(function (f) { return f !== fn; }); }; },
    config: cfg
  };
})();
