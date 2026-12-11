/* 로그인 — /api/auth/* 와 /api/token
 *   GET  /api/auth/me                지금 로그인한 이용자(없으면 user: null) · 캘린더가 이어져 있는지 · 구글 API 주소
 *   GET  /api/auth/google/begin?ret  공통 로그인(sla.pages.kr)으로 보낸다 — 캘린더 권한을 함께 청한다. 거기에 로그인돼 있고 권한도 받아 두었으면 구글 화면 없이 바로 돌아온다
 *   GET  /api/auth/sso               공통 로그인에서 돌아오는 곳 — 표(ticket)를 한 번 쓰고 세션 쿠키를 굽는다
 *   POST /api/auth/logout            쿠키를 지운다(?revoke=1 이면 이 사이트가 받은 구글 권한도 거둔다)
 *   POST /api/token                  한 시간짜리 접근 토큰 — 브라우저가 이것으로 본인 캘린더를 직접 읽고 쓴다
 * 계정은 함께 쓰는 D1 smartlifeai_db 의 공통 표에 있고(로그인할 때만 읽는다), 구글 갱신 토큰은 이 사이트에 오지 않는다 — 접근 토큰은 서비스 바인딩 SLA 로 받는다(sla.js).
 * 일정은 서버에 남기지 않는다.
 */
import { pj, fail, limited } from '../lib/http.js';
import { sign, unsign, rand, cookie, ready, userOf, sessionCookies, clearCookies, outCookie, sameSite, allowed, ipOf } from '../lib/auth.js';
import { loginUrl, consume, googleToken, googleRevoke } from './sla.js';

const SITE = 'fair';
const SERVICES = ['calendar'];   // 일정 읽기 · 쓰기 + 캘린더 목록 읽기
const GOOGLE_API = 'https://www.googleapis.com';
/** 로컬 확인 때만 — 브라우저의 캘린더 API 호출을 흉내 서버로 돌린다(mock.js) */
export const calendarMock = (env) => (env.SLA_MOCK === '1' && env.CALENDAR_MOCK) || '';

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
  const to = loginUrl(env, { site: SITE, origin: url.origin, state, services: SERVICES, select: !!cookie(request, 'fm_o') });
  return new Response(null, { status: 302, headers: { location: to, 'cache-control': 'no-store', 'set-cookie': nonceCookie(request, nonce, 600) } });
}

async function sso(request, env, url) {
  if (!ready(env)) return back(request, '/', { login: 'err', m: 'ready' });
  const st = await unsign(env.AUTH_SECRET, url.searchParams.get('state'));
  if (!st) return back(request, '/', { login: 'err', m: 'state' });
  const err = url.searchParams.get('error');
  if (err) return back(request, st.ret, err === 'cancelled' ? { login: 'cancel' } : { login: 'err', m: 'sla' });
  if (!st.nonce || cookie(request, 'fm_oauth') !== st.nonce) return back(request, st.ret, { login: 'err', m: 'cookie' });
  let who = null;
  try { who = await consume(env, { site: SITE, ticket: url.searchParams.get('ticket') || '' }); } catch { who = null; }
  if (!who) return back(request, st.ret, { login: 'err', m: 'ticket' });
  if (!allowed(env, who.email)) return back(request, st.ret, { login: 'err', m: 'allow' });
  // 캘린더 권한 — 구글 동의 화면을 거쳤으면 granted 에 받은 권한이 온다(권한을 빼고 동의했으면 비어 있다 — 로그인은 되지만 캘린더는 이어지지 않는다).
  // 동의 화면 없이 바로 돌아왔으면 이미 받아 둔 것이라, 접근 토큰이 실제로 나오는지로 확인한다
  const granted = url.searchParams.get('granted');
  const cal = granted == null ? !(await googleToken(env, { site: SITE, userId: who.id })).error : granted.split(/\s+/).includes('calendar');
  const user = { id: who.id, email: who.email, name: String(who.name || '').slice(0, 80), picture: String(who.picture || '').slice(0, 400), cal };
  return back(request, st.ret, { login: cal ? 'ok' : 'nocal' }, [...(await sessionCookies(env, request, user)), outCookie(request, false)]);
}

export async function authHandler({ request, env }) {
  const url = new URL(request.url);
  const path = url.pathname.replace(/\/+$/, '');
  if (path === '/api/auth/me' && request.method === 'GET') {
    const u = await userOf(request, env);
    const h = new Headers({ 'content-type': 'application/json; charset=utf-8', 'cache-control': 'no-store' });
    if (!u && cookie(request, 'fm_u')) for (const c of clearCookies(request)) h.append('set-cookie', c);   // 세션이 끝났으면 표시 쿠키도 지운다
    // 구글 API 주소 — 로컬 흉내 서버를 쓸 때는 같은 사이트의 /api/mock 으로 돌려 부른다
    return new Response(JSON.stringify({ ready: ready(env), user: u && { email: u.email, name: u.name, picture: u.picture }, calendar: !!(u && u.cal), api: calendarMock(env) ? '/api/mock' : GOOGLE_API }), { headers: h });
  }
  if (path === '/api/auth/google/begin' && request.method === 'GET') return begin(request, env, url);
  if (path === '/api/auth/sso' && request.method === 'GET') return sso(request, env, url);
  if (path === '/api/auth/logout' && request.method === 'POST') {
    if (!sameSite(request)) return fail(403, '이 사이트에서만 쓸 수 있어요');
    const u = await userOf(request, env);
    if (u && url.searchParams.get('revoke') === '1') await googleRevoke(env, { site: SITE, userId: u.id });
    const h = new Headers({ 'content-type': 'application/json; charset=utf-8', 'cache-control': 'no-store' });
    for (const c of [...clearCookies(request), outCookie(request, true)]) h.append('set-cookie', c);
    return new Response('{"ok":true}', { headers: h });
  }
  return fail(404, 'not found');
}

// 접근 토큰 — 로그인한 본인이 이 사이트에 준 권한으로만 받는다
export async function tokenHandler({ request, env }) {
  if (request.method !== 'POST') return fail(405, 'POST 로만');
  if (!sameSite(request)) return fail(403, '이 사이트에서만 쓸 수 있어요');
  const u = await userOf(request, env);
  if (!u) return fail(401, '로그인이 필요해요', 'signin');
  if (limited('token:' + u.id, 120)) return fail(429, '잠시 뒤에 다시 해 주세요', 'busy');
  if (!u.cal) return fail(401, '구글 캘린더를 다시 이어 주세요', 'relink');
  const t = await googleToken(env, { site: SITE, userId: u.id });
  if (t.access_token) return pj({ access_token: t.access_token, exp: t.expires_at });
  if (t.error !== 'no_grant' && t.error !== 'reconnect') return fail(502, '구글에서 답이 없어요. 잠시 뒤에 다시 해 주세요', 'google');
  // 권한이 거둬졌거나 연결이 끊어진 때 — 세션의 캘린더 표시를 내려 화면이 다시 권한을 청하게 한다
  return pj({ error: '구글 연결이 끊어졌어요. 다시 이어 주세요', code: 'relink' }, 401, { 'set-cookie': (await sessionCookies(env, request, { ...u, cal: false }))[0] });
}
