/* 로그인 — /api/auth/* 와 /api/token
 *   GET  /api/auth/me                지금 로그인한 이용자(없으면 user: null) · 캘린더가 이어져 있는지 · 구글 API 주소
 *   GET  /api/auth/google/begin?ret  구글로 보낸다
 *   GET  /api/auth/google/callback   구글에서 돌아오는 곳 — 세션 쿠키와 새로 고침 토큰 쿠키를 굽는다
 *   POST /api/auth/logout            구글에 토큰을 돌려주고(revoke) 쿠키를 지운다
 *   POST /api/token                  한 시간짜리 접근 토큰 — 브라우저가 이것으로 본인 캘린더를 직접 읽고 쓴다
 * 서버에는 아무것도 남기지 않는다(DB 없음).
 */
import { pj, fail, limited } from '../lib/http.js';
import { sign, unsign, rand, cookie, ready, userOf, refreshOf, sessionCookies, clearCookies, sameSite, allowed, ipOf } from '../lib/auth.js';
import { CALLBACK, base, authUrl, exchange, claims, accessToken, forget, revoke } from './google.js';

const RET = /^\/(?!\/)[\w\-./?=&%#]{0,120}$/;
const nonceCookie = (request, v, age) => `fm_oauth=${v}; Path=/api/auth; Max-Age=${age}; HttpOnly; SameSite=Lax${new URL(request.url).protocol === 'https:' ? '; Secure' : ''}`;

function back(request, ret, q, cookies = []) {
  const u = new URL(RET.test(ret || '') ? ret : '/', new URL(request.url).origin);
  for (const [k, v] of Object.entries(q || {})) u.searchParams.set(k, v);
  const h = new Headers({ location: u.toString(), 'cache-control': 'no-store' });
  for (const c of [nonceCookie(request, '', 0), ...cookies]) h.append('set-cookie', c);
  return new Response(null, { status: 302, headers: h });
}

async function begin(request, env, url) {
  const ret = RET.test(url.searchParams.get('ret') || '') ? url.searchParams.get('ret') : '/#/mine';
  if (!ready(env)) return back(request, ret, { login: 'err', m: 'ready' });
  if (limited('begin:' + ipOf(request), 30)) return back(request, ret, { login: 'err', m: 'busy' });
  const nonce = rand(16);
  const state = await sign(env.AUTH_SECRET, { nonce, ret, exp: Date.now() + 10 * 60e3 });
  const u = await userOf(request, env);
  return new Response(null, { status: 302, headers: { location: authUrl(env, url.origin, state, u && u.email), 'cache-control': 'no-store', 'set-cookie': nonceCookie(request, nonce, 600) } });
}

async function callback(request, env, url) {
  if (!ready(env)) return back(request, '/', { login: 'err', m: 'ready' });
  const st = await unsign(env.AUTH_SECRET, url.searchParams.get('state'));
  if (!st) return back(request, '/', { login: 'err', m: 'state' });
  if (url.searchParams.get('error')) return back(request, st.ret, { login: 'cancel' });
  if (!st.nonce || cookie(request, 'fm_oauth') !== st.nonce) return back(request, st.ret, { login: 'err', m: 'cookie' });
  const tk = await exchange(env, url.origin, url.searchParams.get('code'));
  const p = tk && claims(env, tk);
  if (!p || !p.email || p.email_verified === false) return back(request, st.ret, { login: 'err', m: 'token' });
  if (!allowed(env, p.email)) return back(request, st.ret, { login: 'err', m: 'allow' });
  const user = { sub: p.sub, email: String(p.email).toLowerCase(), name: String(p.name || '').slice(0, 80), picture: String(p.picture || '').slice(0, 400) };
  // 캘린더 권한을 빼고 동의했으면 로그인은 되지만 캘린더는 이어지지 않는다
  const cal = /auth\/calendar\.events/.test(tk.scope || '') && tk.refresh_token;
  forget(user.sub);
  const cookies = [...(await sessionCookies(env, request, user, cal ? tk.refresh_token : '')), ...(cal ? [] : clearCookies(request, ['fm_r']))];
  return back(request, st.ret, { login: cal ? 'ok' : 'nocal' }, cookies);
}

export async function authHandler({ request, env }) {
  const url = new URL(request.url);
  const path = url.pathname.replace(/\/+$/, '');
  if (path === '/api/auth/me' && request.method === 'GET') {
    const u = await userOf(request, env);
    const h = new Headers({ 'content-type': 'application/json; charset=utf-8', 'cache-control': 'no-store' });
    if (!u && cookie(request, 'fm_u')) for (const c of clearCookies(request)) h.append('set-cookie', c);   // 세션이 끝났으면 표시 쿠키도 지운다
    // 구글 API 주소 — 로컬 흉내 서버를 쓸 때는 같은 사이트의 /api/mock 으로 돌려 부른다
    return new Response(JSON.stringify({ ready: ready(env), user: u, calendar: !!(u && cookie(request, 'fm_r')), api: env.GOOGLE_MOCK ? '/api/mock' : base(env).api }), { headers: h });
  }
  if (path === '/api/auth/google/begin' && request.method === 'GET') return begin(request, env, url);
  if (path === CALLBACK && request.method === 'GET') return callback(request, env, url);
  if (path === '/api/auth/logout' && request.method === 'POST') {
    if (!sameSite(request)) return fail(403, '이 사이트에서만 쓸 수 있어요');
    const u = await userOf(request, env);
    const refresh = u ? await refreshOf(request, env) : null;
    if (u) forget(u.sub);
    if (refresh && url.searchParams.get('revoke') === '1') await revoke(env, refresh);
    const h = new Headers({ 'content-type': 'application/json; charset=utf-8', 'cache-control': 'no-store' });
    for (const c of clearCookies(request)) h.append('set-cookie', c);
    return new Response('{"ok":true}', { headers: h });
  }
  return fail(404, 'not found');
}

// 접근 토큰 — 로그인한 본인의 새로 고침 토큰으로만 만든다
export async function tokenHandler({ request, env }) {
  if (request.method !== 'POST') return fail(405, 'POST 로만');
  if (!sameSite(request)) return fail(403, '이 사이트에서만 쓸 수 있어요');
  const u = await userOf(request, env);
  if (!u) return fail(401, '로그인이 필요해요', 'signin');
  if (limited('token:' + u.sub, 120)) return fail(429, '잠시 뒤에 다시 해 주세요', 'busy');
  const refresh = await refreshOf(request, env);
  if (!refresh) return fail(401, '구글 캘린더를 다시 이어 주세요', 'relink');
  const t = await accessToken(env, u.sub, refresh);
  if (!t.token) {
    if (!t.gone) return fail(502, '구글에서 답이 없어요. 잠시 뒤에 다시 해 주세요', 'google');
    return pj({ error: '구글 연결이 끊어졌어요. 다시 이어 주세요', code: 'relink' }, 401, { 'set-cookie': clearCookies(request, ['fm_r'])[0] });
  }
  return pj({ access_token: t.token, exp: t.exp });
}
