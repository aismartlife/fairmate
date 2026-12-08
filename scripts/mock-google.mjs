/* 로컬 확인용 구글 흉내 서버 — 로그인(OAuth) · 토큰 · 캘린더 API 의 쓰는 부분만. 운영과는 관계없다.
 *   node scripts/mock-google.mjs            (기본 포트 8799)
 *   .dev.vars: GOOGLE_CLIENT_ID=mock  GOOGLE_CLIENT_SECRET=mock  AUTH_SECRET=<아무 글>  GOOGLE_MOCK=http://127.0.0.1:8799
 * 캘린더에는 '기본' 캘린더(내 일정 몇 개)와 '가족' 캘린더가 들어 있다. 만든 일정은 메모리에만 둔다.
 */
import http from 'node:http';

const PORT = +(process.env.PORT || 8799);
const SELF = `http://127.0.0.1:${PORT}`;
const b64u = (o) => Buffer.from(JSON.stringify(o)).toString('base64url');
const body = (req) => new Promise((res) => { const c = []; req.on('data', (d) => c.push(d)); req.on('end', () => res(Buffer.concat(c))); });
const json = (res, o, status = 200) => { res.writeHead(status, { 'content-type': 'application/json' }); res.end(JSON.stringify(o)); };
const day = (n) => new Date(Date.now() + 9 * 3600e3 + n * 864e5).toISOString().slice(0, 10);
const cals = [{ id: 'primary', summary: 'me@example.com', primary: true, accessRole: 'owner', backgroundColor: '#9fc6e7' }, { id: 'family@group.calendar.google.com', summary: '가족', accessRole: 'owner', backgroundColor: '#f4511e' }];
const events = new Map([['primary', []], ['family@group.calendar.google.com', []]]);
let seq = 0;
const put = (cal, e) => { const id = e.id || `mock${++seq}${Date.now().toString(36)}`; const v = { id, status: 'confirmed', htmlLink: `${SELF}/e/${id}`, created: new Date().toISOString(), updated: new Date().toISOString(), ...e }; events.get(cal).push(v); return v; };
put('primary', { summary: '치과 예약', start: { dateTime: `${day(1)}T10:00:00+09:00` }, end: { dateTime: `${day(1)}T11:00:00+09:00` } });
put('primary', { summary: '팀 회의', start: { dateTime: `${day(2)}T14:00:00+09:00` }, end: { dateTime: `${day(2)}T15:00:00+09:00` } });
put('primary', { summary: '가족 여행', start: { date: day(5) }, end: { date: day(8) } });
put('family@group.calendar.google.com', { summary: '부모님 생신', start: { date: day(3) }, end: { date: day(4) } });

const startOf = (e) => (e.start.date ? e.start.date : e.start.dateTime.slice(0, 10));
const endOf = (e) => (e.end.date ? e.end.date : e.end.dateTime.slice(0, 10));

http.createServer(async (req, res) => {
  const u = new URL(req.url, SELF);
  const p = u.pathname;
  if (p === '/o/oauth2/v2/auth') { const to = new URL(u.searchParams.get('redirect_uri')); to.searchParams.set('code', 'mock-code'); to.searchParams.set('state', u.searchParams.get('state')); res.writeHead(302, { location: to.toString() }); return res.end(); }
  if (p === '/token') {
    const f = new URLSearchParams((await body(req)).toString());
    if (f.get('refresh_token') === 'revoked') return json(res, { error: 'invalid_grant' }, 400);
    const id = `x.${b64u({ iss: 'https://accounts.google.com', aud: f.get('client_id'), sub: '1000000001', email: 'me@example.com', email_verified: true, name: '김행사', picture: '', exp: Math.floor(Date.now() / 1000) + 3600 })}.y`;
    return json(res, { access_token: 'mock-access-' + Date.now(), expires_in: 3600, scope: process.env.MOCK_SCOPE || 'openid email profile https://www.googleapis.com/auth/calendar.events https://www.googleapis.com/auth/calendar.calendarlist.readonly', id_token: id, refresh_token: 'mock-refresh' });
  }
  if (!/^Bearer mock-access-/.test(req.headers.authorization || '')) return json(res, { error: { code: 401, message: 'Invalid Credentials' } }, 401);
  if (p === '/calendar/v3/users/me/calendarList') return json(res, { items: cals });
  const m = /^\/calendar\/v3\/calendars\/([^/]+)\/events(?:\/([^/]+))?$/.exec(p);
  if (!m) return json(res, { error: { code: 404 } }, 404);
  const cal = decodeURIComponent(m[1]) === 'me@example.com' ? 'primary' : decodeURIComponent(m[1]);
  if (!events.has(cal)) return json(res, { error: { code: 404 } }, 404);
  const list = events.get(cal);
  if (req.method === 'GET' && !m[2]) {
    const a = (u.searchParams.get('timeMin') || '').slice(0, 10), b = (u.searchParams.get('timeMax') || '9999').slice(0, 10);
    const priv = u.searchParams.getAll('privateExtendedProperty');
    const items = list.filter((e) => e.status !== 'cancelled' && endOf(e) >= a && startOf(e) <= b && priv.every((kv) => { const [k, v] = kv.split('='); return e.extendedProperties && e.extendedProperties.private && e.extendedProperties.private[k] === v; }));
    return json(res, { items });
  }
  if (req.method === 'POST' && !m[2]) { const b = JSON.parse((await body(req)).toString() || '{}'); if (!b.summary || !b.start || !b.end) return json(res, { error: { code: 400, message: 'bad' } }, 400); return json(res, put(cal, b)); }
  const i = list.findIndex((e) => e.id === m[2]);
  if (i < 0) return json(res, { error: { code: 404 } }, 404);
  if (req.method === 'PATCH') { const b = JSON.parse((await body(req)).toString() || '{}'); list[i] = { ...list[i], ...b, updated: new Date().toISOString() }; return json(res, list[i]); }
  if (req.method === 'DELETE') { list.splice(i, 1); res.writeHead(204); return res.end(); }
  return json(res, { error: { code: 405 } }, 405);
}).listen(PORT, '127.0.0.1', () => console.log(`구글 흉내 서버 ${SELF}`));
