// 로그인 · 접근 토큰 흐름 — 함수 코드를 그대로 불러, 메모리 SQLite 로 흉내 낸 D1 과 흉내 낸 SLA 바인딩으로 돌린다(서버 없이).
import test from 'node:test';
import assert from 'node:assert/strict';
import { DatabaseSync } from 'node:sqlite';
import { createHash } from 'node:crypto';
import { authHandler, tokenHandler } from '../../src/services/account.js';
import { mockHandler } from '../../src/services/mock.js';

function d1() {
  const db = new DatabaseSync(':memory:');
  db.exec(`CREATE TABLE users (id INTEGER PRIMARY KEY AUTOINCREMENT, email TEXT UNIQUE, password_hash TEXT, nickname TEXT, created_at INTEGER);
    CREATE TABLE google_identities (user_id INTEGER PRIMARY KEY, subject TEXT UNIQUE, email TEXT, display_name TEXT, picture TEXT, linked_at INTEGER, authenticated_at INTEGER);
    CREATE TABLE user_controls (user_id INTEGER PRIMARY KEY, suspended INTEGER DEFAULT 0);
    CREATE TABLE sso_tickets (ticket TEXT PRIMARY KEY, user_id INTEGER, site TEXT, expires_at INTEGER);`);
  const stmt = (sql, args = []) => ({
    bind: (...a) => stmt(sql, a),
    first: async () => db.prepare(sql.replace(/\?\d+/g, '?')).get(...args) || null,
    run: async () => db.prepare(sql.replace(/\?\d+/g, '?')).run(...args),
  });
  return { raw: db, prepare: (sql) => stmt(sql), batch: async (list) => { for (const s of list) await s.run(); } };
}
const ORIGIN = 'https://fair.pages.kr';
const jar = (res, had = {}) => { const j = { ...had }; for (const c of res.headers.getSetCookie()) { const [kv] = c.split(';'); const i = kv.indexOf('='); const v = kv.slice(i + 1); if (v && !/Max-Age=0/.test(c)) j[kv.slice(0, i)] = v; else delete j[kv.slice(0, i)]; } return j; };
const cookies = (j) => Object.entries(j).map(([k, v]) => `${k}=${v}`).join('; ');
const get = (env, path, j = {}) => authHandler({ env, request: new Request(ORIGIN + path, { headers: { cookie: cookies(j) } }) });
const post = (env, handler, path, j = {}, origin = ORIGIN) => handler({ env, request: new Request(ORIGIN + path, { method: 'POST', headers: { cookie: cookies(j), origin } }) });
const sha = (s) => createHash('sha256').update(s).digest('base64url');
const mockTicket = (o) => 'mock.' + Buffer.from(JSON.stringify(o)).toString('base64url');

test('준비되지 않았으면 로그인으로 보내지 않는다', async () => {
  const r = await get({ AUTH_SECRET: 's' }, '/api/auth/google/begin?ret=/%23/settings');
  assert.equal(r.status, 302);
  assert.match(r.headers.get('location'), /login=err&m=ready/);
  assert.equal((await (await get({}, '/api/auth/me')).json()).ready, false);
});

test('공통 로그인으로 보내고, 돌아온 표로 세션을 만든다(흉내 모드)', async () => {
  const env = { AUTH_SECRET: 'test-secret', DB: d1(), SLA_MOCK: '1', SLA_ORIGIN: 'http://localhost:8843', CALENDAR_MOCK: 'http://127.0.0.1:8799' };
  let r = await get(env, '/api/auth/google/begin?ret=/%23/settings');
  const to = new URL(r.headers.get('location'));
  assert.equal(to.origin + to.pathname, 'http://localhost:8843/api/auth/google/start');
  assert.equal(to.searchParams.get('site'), 'fair');
  assert.equal(to.searchParams.get('scope'), 'calendar');
  assert.equal(to.searchParams.get('return_to'), ORIGIN + '/api/auth/sso');
  assert.equal(to.searchParams.get('select'), null);
  const state = to.searchParams.get('state');
  assert.match(state, /^[\w.~-]{20,600}$/, '슬라가 받는 글자 · 길이');
  let j = jar(r);
  assert.ok(j.fm_oauth);
  const ticket = mockTicket({ sub: 'g-1', email: 'Me@Example.com', name: '김행사', picture: '' });

  // 다른 브라우저(쿠키 없음) · 고친 state 로는 들어오지 못한다
  assert.match((await get(env, `/api/auth/sso?ticket=${ticket}&granted=calendar&state=${state}`)).headers.get('location'), /m=cookie/);
  assert.match((await get(env, `/api/auth/sso?ticket=${ticket}&granted=calendar&state=${state}x`, j)).headers.get('location'), /m=state/);
  assert.match((await get(env, `/api/auth/sso?error=cancelled&state=${state}`, j)).headers.get('location'), /\?login=cancel#\/settings$/);
  assert.match((await get(env, `/api/auth/sso?ticket=nope&state=${state}`, j)).headers.get('location'), /m=ticket/);

  r = await get(env, `/api/auth/sso?ticket=${ticket}&granted=calendar&state=${state}`, j);
  assert.equal(r.headers.get('location'), ORIGIN + '/?login=ok#/settings');
  j = jar(r, j);
  assert.ok(j.fm_s && j.fm_u && !j.fm_oauth && !j.fm_r);
  const me = await (await get(env, '/api/auth/me', j)).json();
  assert.deepEqual(me, { ready: true, user: { email: 'me@example.com', name: '김행사', picture: '' }, calendar: true, api: '/api/mock' });
  assert.equal(env.DB.raw.prepare('SELECT COUNT(*) AS n FROM users').get().n, 1);

  // 접근 토큰 — 같은 사이트의 POST 만
  assert.equal((await post(env, tokenHandler, '/api/token', j, 'https://evil.example')).status, 403);
  assert.equal((await post(env, tokenHandler, '/api/token', {})).status, 401);
  r = await post(env, tokenHandler, '/api/token', j);
  const t = await r.json();
  assert.equal(r.status, 200);
  assert.match(t.access_token, /^mock-access-\d+$/);
  assert.ok(t.exp > Date.now());

  // 로그아웃하면 다음 로그인에서 계정을 다시 고르게 한다
  r = await post(env, authHandler, '/api/auth/logout', j);
  j = jar(r, j);
  assert.ok(!j.fm_s && !j.fm_u && j.fm_o);
  assert.equal(new URL((await get(env, '/api/auth/google/begin', j)).headers.get('location')).searchParams.get('select'), '1');
});

test('권한을 빼고 동의했으면 로그인만 되고, 캘린더는 다시 청한다', async () => {
  const env = { AUTH_SECRET: 'test-secret', DB: d1(), SLA_MOCK: '1', SLA_ORIGIN: 'http://localhost:8843' };
  let r = await get(env, '/api/auth/google/begin?ret=/');
  let j = jar(r);
  const state = new URL(r.headers.get('location')).searchParams.get('state');
  r = await get(env, `/api/auth/sso?ticket=${mockTicket({ sub: 'g-2', email: 'two@example.com', name: '둘' })}&granted=&state=${state}`, j);
  assert.match(r.headers.get('location'), /\?login=nocal$/);
  j = jar(r, j);
  const me = await (await get(env, '/api/auth/me', j)).json();
  assert.equal(me.calendar, false);
  assert.equal(me.api, 'https://www.googleapis.com');
  r = await post(env, tokenHandler, '/api/token', j);
  assert.equal(r.status, 401);
  assert.equal((await r.json()).code, 'relink');
  assert.equal((await mockHandler({ env, request: new Request(ORIGIN + '/api/mock/calendar/v3/users/me/calendarList') })).status, 404, '흉내 캘린더 주소가 없으면 닫혀 있다');
});

test('운영 길 — 표는 한 번만, 토큰은 SLA 바인딩에서, 끊긴 권한은 세션에서 내린다', async () => {
  const calls = [];
  let reply = { status: 200, body: { access_token: 'ya29.real', expires_at: Date.now() + 3600e3, scope: 'calendar' } };
  const SLA = { fetch: async (req) => { calls.push(`${req.method} ${new URL(req.url).pathname} ${await req.text()}`); return new Response(JSON.stringify(reply.body), { status: reply.status }); } };
  const env = { AUTH_SECRET: 'test-secret', DB: d1(), SLA };
  env.DB.raw.exec("INSERT INTO users (email, password_hash, nickname) VALUES ('real@example.com', '', '실'); INSERT INTO google_identities (user_id, subject, email, display_name, picture) VALUES (1, 'g-9', 'real@example.com', '실제', 'https://p/x.png');");
  const issue = (t, site = 'fair', ms = 120e3) => env.DB.raw.prepare('INSERT INTO sso_tickets (ticket, user_id, site, expires_at) VALUES (?, 1, ?, ?)').run(sha(t), site, Date.now() + ms);
  const begin = async () => { const r = await get(env, '/api/auth/google/begin?ret=/%23/mine'); return { j: jar(r), to: new URL(r.headers.get('location')) }; };

  let { j, to } = await begin();
  assert.equal(to.origin, 'https://sla.pages.kr');
  const state = to.searchParams.get('state');
  assert.match((await get(env, `/api/auth/sso?ticket=${mockTicket({ sub: 'x', email: 'x@example.com' })}&state=${state}`, j)).headers.get('location'), /m=ticket/, '운영에서는 흉내 표를 받지 않는다');
  issue('other-site', 'tools'); issue('late', 'fair', -1);
  assert.match((await get(env, `/api/auth/sso?ticket=other-site&state=${state}`, j)).headers.get('location'), /m=ticket/);
  assert.match((await get(env, `/api/auth/sso?ticket=late&state=${state}`, j)).headers.get('location'), /m=ticket/);

  // 구글 화면 없이 바로 돌아온 때(granted 없음) — 접근 토큰이 나오는지로 캘린더 연결을 확인한다
  issue('t-1');
  let r = await get(env, `/api/auth/sso?ticket=t-1&state=${state}`, j);
  assert.equal(r.headers.get('location'), ORIGIN + '/?login=ok#/mine');
  assert.equal(calls.length, 1);
  assert.match(calls[0], /^POST \/google\/token \{"site":"fair","user_id":1\}$/);
  j = jar(r, j);
  const second = await begin();
  assert.match((await get(env, `/api/auth/sso?ticket=t-1&state=${second.to.searchParams.get('state')}`, second.j)).headers.get('location'), /m=ticket/, '쓴 표는 다시 못 쓴다');
  const me = await (await get(env, '/api/auth/me', j)).json();
  assert.deepEqual(me.user, { email: 'real@example.com', name: '실제', picture: 'https://p/x.png' });
  assert.equal(me.calendar, true);

  r = await post(env, tokenHandler, '/api/token', j);
  assert.deepEqual(Object.keys(await r.json()), ['access_token', 'exp']);

  // 정지된 계정 · 권한이 거둬진 때 · 구글이 답하지 않는 때
  reply = { status: 503, body: { error: 'unavailable' } };
  r = await post(env, tokenHandler, '/api/token', j);
  assert.equal(r.status, 502);
  assert.equal(r.headers.getSetCookie().length, 0);
  reply = { status: 409, body: { error: 'reconnect' } };
  r = await post(env, tokenHandler, '/api/token', j);
  assert.equal(r.status, 401);
  assert.equal((await r.json()).code, 'relink');
  j = jar(r, j);
  assert.equal((await (await get(env, '/api/auth/me', j)).json()).calendar, false);
  const before = calls.length;
  assert.equal((await post(env, tokenHandler, '/api/token', j)).status, 401);
  assert.equal(calls.length, before, '권한이 없는 세션은 바인딩을 부르지 않는다');

  // 연결 끊기 — 이 사이트가 받은 권한을 거둔다
  reply = { status: 200, body: { ok: true } };
  r = await post(env, authHandler, '/api/auth/logout?revoke=1', j);
  assert.equal(r.status, 200);
  assert.match(calls.at(-1), /^POST \/google\/revoke \{"site":"fair","user_id":1\}$/);

  env.DB.raw.exec('INSERT INTO user_controls (user_id, suspended) VALUES (1, 1)');
  const again = await begin();
  issue('t-2');
  assert.match((await get(env, `/api/auth/sso?ticket=t-2&state=${again.to.searchParams.get('state')}`, again.j)).headers.get('location'), /m=ticket/, '정지된 계정');
});

test('들어올 수 있는 계정을 정해 둔 때', async () => {
  const env = { AUTH_SECRET: 'test-secret', DB: d1(), SLA_MOCK: '1', ALLOW_DOMAINS: 'pages.kr' };
  const r = await get(env, '/api/auth/google/begin');
  const state = new URL(r.headers.get('location')).searchParams.get('state');
  assert.match((await get(env, `/api/auth/sso?ticket=${mockTicket({ sub: 'g-3', email: 'out@example.com' })}&granted=calendar&state=${state}`, jar(r))).headers.get('location'), /m=allow/);
});
