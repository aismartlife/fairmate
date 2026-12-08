// 화면 도우미 — 글 이스케이프 · 아이콘 · 창(뒤로 가기는 창부터 닫는다) · 알림 · 확인
export const $ = (s, r = document) => r.querySelector(s);
export const $$ = (s, r = document) => Array.from(r.querySelectorAll(s));
export const esc = (s) => String(s == null ? '' : s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
export const h = (html) => { const t = document.createElement('template'); t.innerHTML = html.trim(); return t.content.firstElementChild; };

const P = {
  home: '<path d="M3 11l9-8 9 8M5 10v10h5v-6h4v6h5V10"/>', cal: '<rect x="3" y="5" width="18" height="16" rx="3"/><path d="M8 3v4M16 3v4M3 10h18"/>', search: '<circle cx="11" cy="11" r="7"/><path d="M20 20l-3.5-3.5"/>',
  heart: '<path d="M12 20s-7-4.4-9-9a5 5 0 019-3 5 5 0 019 3c-2 4.6-9 9-9 9z"/>', more: '<circle cx="5" cy="12" r="1.5"/><circle cx="12" cy="12" r="1.5"/><circle cx="19" cy="12" r="1.5"/>',
  book: '<path d="M4 5a2 2 0 012-2h13v16H6a2 2 0 00-2 2zM4 19a2 2 0 012-2h13"/>', list: '<path d="M8 6h12M8 12h12M8 18h12M4 6h.01M4 12h.01M4 18h.01"/>', chart: '<path d="M4 20V10M10 20V4M16 20v-7M22 20H2"/>',
  info: '<circle cx="12" cy="12" r="9"/><path d="M12 11v6M12 7.5v.01"/>', x: '<path d="M6 6l12 12M18 6L6 18"/>', left: '<path d="M15 5l-7 7 7 7"/>', right: '<path d="M9 5l7 7-7 7"/>', check: '<path d="M5 12.5l4.5 4.5L19 7"/>',
  pin: '<path d="M12 21s7-6 7-11a7 7 0 00-14 0c0 5 7 11 7 11z"/><circle cx="12" cy="10" r="2.5"/>', ext: '<path d="M14 4h6v6M20 4l-9 9M18 14v5a1 1 0 01-1 1H5a1 1 0 01-1-1V7a1 1 0 011-1h5"/>', share: '<circle cx="6" cy="12" r="2.5"/><circle cx="18" cy="6" r="2.5"/><circle cx="18" cy="18" r="2.5"/><path d="M8.2 10.8l7.6-3.6M8.2 13.2l7.6 3.6"/>',
  plus: '<path d="M12 5v14M5 12h14"/>', down: '<path d="M12 4v12M6 12l6 6 6-6M5 21h14"/>', filter: '<path d="M3 5h18l-7 8v6l-4-2v-4z"/>', star: '<path d="M12 3l2.7 5.6 6.1.9-4.4 4.3 1 6.1-5.4-2.9-5.4 2.9 1-6.1L3.2 9.5l6.1-.9z"/>', tool: '<path d="M14 7a4 4 0 105 5l-9 9-3-3 9-9"/>', clock: '<circle cx="12" cy="12" r="9"/><path d="M12 7v5l3 2"/>', trash: '<path d="M4 7h16M9 7V4h6v3M6 7l1 13h10l1-13"/>',
};
export const icon = (n) => `<svg class="ic" viewBox="0 0 24 24" aria-hidden="true">${P[n] || ''}</svg>`;

// 창 — 뒤로 가기 한 번에 맨 위 창 하나. 단추 · Esc 로 닫으면 걸어 둔 칸도 함께 푼다.
const stack = [];
let seq = 0;
export function overlay({ title = '', body = '', foot = '', small = false, onClose } = {}) {
  const id = ++seq;
  const el = h(`<div class="ov" role="presentation"><div class="win${small ? ' small' : ''}" role="dialog" aria-modal="true" aria-label="${esc(title)}"><div class="wh"><h3>${esc(title)}</h3><button type="button" class="ib" data-x aria-label="닫기">${icon('x')}</button></div><div class="wb"></div>${foot ? `<div class="wf">${foot}</div>` : ''}</div></div>`);
  const bodyEl = $('.wb', el);
  if (typeof body === 'string') bodyEl.innerHTML = body; else bodyEl.appendChild(body);
  const prevFocus = document.activeElement;
  const layer = { id, el, body: bodyEl, close(fromPop) {
    const k = stack.indexOf(layer); if (k < 0) return;
    stack.splice(k, 1); el.remove(); document.removeEventListener('keydown', onKey, true);
    if (!stack.length) document.documentElement.style.overflow = '';
    if (prevFocus && prevFocus.focus) try { prevFocus.focus({ preventScroll: true }); } catch { /* 사라진 요소 */ }
    if (!fromPop && history.state && history.state.fm === id) history.back();
    if (onClose) onClose();
  } };
  const onKey = (e) => { if (stack[stack.length - 1] === layer && e.key === 'Escape') { e.preventDefault(); layer.close(); } };
  $('[data-x]', el).addEventListener('click', () => layer.close());
  el.addEventListener('mousedown', (e) => { if (e.target === el) layer.close(); });
  stack.push(layer);
  try { history.pushState({ ...(history.state || {}), fm: id }, '', location.href); } catch { /* 막힌 곳 */ }
  document.addEventListener('keydown', onKey, true);
  document.documentElement.style.overflow = 'hidden';
  document.body.appendChild(el);
  return layer;
}
window.addEventListener('popstate', () => {
  // 걸어 둔 칸이 없는 상태로 돌아왔으면 맨 위 창을 닫는다
  const top = stack[stack.length - 1];
  if (top && !(history.state && history.state.fm === top.id)) top.close(true);
});
export const closeAll = () => { [...stack].reverse().forEach((l) => l.close(true)); };

let toastT = 0;
export function toast(msg, ms = 2400) {
  const old = $('.toast'); if (old) old.remove();
  const t = h(`<div class="toast" role="status">${esc(msg)}</div>`); document.body.appendChild(t);
  clearTimeout(toastT); toastT = setTimeout(() => t.remove(), ms);
}
/** 확인 창 — 브라우저 기본 창을 쓰지 않는다. 답: true/false */
export function ask(title, text, { ok = '확인', danger = false } = {}) {
  return new Promise((res) => {
    let done = false;
    const fin = (v) => { if (!done) { done = true; res(v); } };
    const l = overlay({ title, small: true, body: `<p style="margin:0">${esc(text)}</p>`, foot: `<button type="button" class="btn" data-n>취소</button><button type="button" class="btn ${danger ? 'bad' : 'pri'}" data-y>${esc(ok)}</button>`, onClose: () => fin(false) });
    $('[data-n]', l.el).addEventListener('click', () => l.close());
    $('[data-y]', l.el).addEventListener('click', () => { fin(true); l.close(); });
  });
}
export const chips = (items, on, attr = 'data-v') => `<div class="chips" role="tablist">${items.map((x) => `<button type="button" class="chip${x.id === on ? ' on' : ''}" ${attr}="${esc(x.id)}" aria-pressed="${x.id === on}">${x.emoji ? `<span aria-hidden="true">${x.emoji}</span>` : ''}${esc(x.name)}${x.n != null ? `<i>${x.n}</i>` : ''}</button>`).join('')}</div>`;
export const empty = (t, s = '') => `<div class="empty"><b>${esc(t)}</b>${s ? esc(s) : ''}</div>`;
export const download = (name, text, type = 'text/plain') => { const a = document.createElement('a'); a.href = URL.createObjectURL(new Blob([text], { type: `${type};charset=utf-8` })); a.download = name; document.body.appendChild(a); a.click(); setTimeout(() => { URL.revokeObjectURL(a.href); a.remove(); }, 500); };
