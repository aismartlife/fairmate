// 계정 — 구글 로그인(서버 /api/auth/* — PAGES 공통 로그인을 거친다)과 지금 로그인한 이용자. 세션은 서버의 서명 쿠키, 이 쪽은 /api/auth/me 의 답만 들고 있는다.
export const me = { loaded: false, ready: false, user: null, calendar: false, api: 'https://www.googleapis.com' };
const subs = new Set();
export const onMe = (f) => { subs.add(f); return () => subs.delete(f); };
const tell = () => { for (const f of subs) f(me); };

export async function loadMe() {
  try {
    const r = await fetch('/api/auth/me', { cache: 'no-store', credentials: 'same-origin' });
    if (!r.ok) throw new Error(String(r.status));
    const j = await r.json();
    Object.assign(me, { ready: !!j.ready, user: j.user || null, calendar: !!j.calendar, api: j.api || me.api });
  } catch {
    Object.assign(me, { ready: false, user: null, calendar: false });
  }
  me.loaded = true;
  tell();
  return me;
}

// 돌아올 주소 — 서버가 받는 글자만(한글 · 공백이 든 검색 주소는 그 쪽 첫 화면으로)
const RET = /^\/(?!\/)[\w\-./?=&%#]{0,120}$/;
export const loginUrl = (hash = location.hash) => {
  const ret = `/${hash || ''}`;
  return `/api/auth/google/begin?ret=${encodeURIComponent(RET.test(ret) ? ret : '/')}`;
};
export const login = (hash) => { location.href = loginUrl(hash); };

export async function logout({ revoke = false } = {}) {
  try { await fetch(`/api/auth/logout${revoke ? '?revoke=1' : ''}`, { method: 'POST', credentials: 'same-origin' }); } catch { /* 연결이 없어도 이 화면의 로그인 표시는 끝낸다 */ }
  Object.assign(me, { user: null, calendar: false });
  tell();
}

/** 로그인을 마치고 돌아온 주소의 ?login=ok|cancel|err|nocal → 한 번 알리고 주소에서 지운다 */
export function takeLoginResult() {
  const u = new URL(location.href);
  const v = u.searchParams.get('login');
  if (!v) return '';
  u.searchParams.delete('login'); u.searchParams.delete('m');
  history.replaceState(history.state, '', u.pathname + (u.search || '') + u.hash);
  return v;
}
export const initials = (u) => (u && (u.name || u.email || '?').trim().slice(0, 1).toUpperCase()) || '?';
