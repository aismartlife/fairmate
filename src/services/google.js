/* 구글 — 로그인(OAuth 2.0 코드 교환)과 접근 토큰. 캘린더 API 는 브라우저가 접근 토큰으로 직접 부른다(public/js/gcal.js).
 * 클라이언트는 Pages 비밀 변수 GOOGLE_CLIENT_ID · GOOGLE_CLIENT_SECRET, 돌아오는 주소는 <사이트>/api/auth/google/callback 하나다.
 * 받는 권한: 이름 · 메일 + 캘린더 일정 읽기/쓰기(calendar.events) + 캘린더 목록 읽기(calendar.calendarlist.readonly).
 */
export const CALLBACK = '/api/auth/google/callback';
export const SCOPE = 'openid email profile https://www.googleapis.com/auth/calendar.events https://www.googleapis.com/auth/calendar.calendarlist.readonly';

// GOOGLE_MOCK 은 로컬 확인 때만 넣는 흉내 서버 주소다(scripts/mock-google.mjs)
export function base(env) {
  const m = env.GOOGLE_MOCK;
  return m ? { auth: `${m}/o/oauth2/v2/auth`, token: `${m}/token`, api: m } : { auth: 'https://accounts.google.com/o/oauth2/v2/auth', token: 'https://oauth2.googleapis.com/token', api: 'https://www.googleapis.com' };
}
const form = (o) => ({ method: 'POST', headers: { 'content-type': 'application/x-www-form-urlencoded' }, body: new URLSearchParams(o) });

// include_granted_scopes 는 쓰지 않는다 — 같은 클라이언트에 예전에 준 다른 범위(드라이브 · 유튜브 등)가 요청에 합쳐지면 구글이 "함께 요청할 수 없는 범위"라며 막는다. 이 사이트가 쓰는 범위만 청한다
export function authUrl(env, origin, state, hint) {
  const q = new URLSearchParams({ client_id: env.GOOGLE_CLIENT_ID, redirect_uri: origin + CALLBACK, response_type: 'code', scope: SCOPE, state, access_type: 'offline', prompt: 'consent select_account' });
  if (hint) q.set('login_hint', hint);
  return `${base(env).auth}?${q}`;
}
export async function exchange(env, origin, code) {
  const r = await fetch(base(env).token, form({ code: code || '', client_id: env.GOOGLE_CLIENT_ID, client_secret: env.GOOGLE_CLIENT_SECRET, redirect_uri: origin + CALLBACK, grant_type: 'authorization_code' }));
  return r.ok ? r.json() : null;
}
// id_token 에서 계정 고유값 · 메일 · 이름 · 사진 — 토큰 주소에서 바로 받은 것이라 서명은 다시 보지 않고 받는 이 · 낸 곳 · 기한만 본다
export function claims(env, tk) {
  try {
    const p = JSON.parse(new TextDecoder().decode(Uint8Array.from(atob(tk.id_token.split('.')[1].replace(/-/g, '+').replace(/_/g, '/')), (c) => c.charCodeAt(0))));
    const issuer = env.GOOGLE_MOCK ? true : /^(https:\/\/)?accounts\.google\.com$/.test(p.iss);
    return p.aud === env.GOOGLE_CLIENT_ID && issuer && p.exp * 1000 > Date.now() && p.sub ? p : null;
  } catch {
    return null;
  }
}
// 새로 고침 토큰 → 접근 토큰. 일꾼마다 기한까지 기억한다. 구글이 토큰을 거두었으면 { gone: true }
const mem = new Map();
export async function accessToken(env, sub, refresh) {
  const m = mem.get(sub);
  if (m && m.exp > Date.now() + 120e3) return m;
  const r = await fetch(base(env).token, form({ client_id: env.GOOGLE_CLIENT_ID, client_secret: env.GOOGLE_CLIENT_SECRET, refresh_token: refresh, grant_type: 'refresh_token' }));
  if (!r.ok) return { gone: r.status === 400 || r.status === 401 };
  const j = await r.json();
  const rec = { token: j.access_token, exp: Date.now() + (j.expires_in || 3600) * 1000, scope: j.scope || '' };
  mem.set(sub, rec);
  if (mem.size > 500) mem.clear();
  return rec;
}
export const forget = (sub) => mem.delete(sub);
export async function revoke(env, token) {
  if (token && !env.GOOGLE_MOCK) await fetch('https://oauth2.googleapis.com/revoke', form({ token })).catch(() => {});
}
