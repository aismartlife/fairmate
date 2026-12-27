/*!
 * SLA 연결 — Cloudflare 계정 Smart Life AI 의 사이트가 공통 로그인 · Google 권한 · AI 를 쓰는 하나의 파일
 * (원본: pages.kr 저장소 workers/scripts/sla-kit/sla.js, 각 사이트에는 sla-kit.py 가 복사한다 — 사이트에서 고치지 않는다).
 *
 * 사이트는 Google 로 직접 가지 않는다. 로그인은 sla.pages.kr 이 맡고, 계정은 함께 쓰는 D1 smartlifeai_db 의 공통 표(users · google_identities)에 있다.
 *   바인딩   DB  = D1 smartlifeai_db          SLA = 서비스 바인딩 → Worker backend (Google 접근 토큰 · AI 관문)
 *   로그인   1. loginUrl() 로 보낸다  →  2. sla.pages.kr 이 <사이트>/api/auth/sso?ticket=&state= 로 돌려보낸다  →  3. consume() 이 표를 지우며 계정을 받는다
 *            → 사이트가 자기 세션 쿠키를 굽는다. 슬라에 로그인돼 있으면 2 는 Google 화면 없이 바로 온다.
 *   권한     캘린더 · 드라이브처럼 Google 권한이 필요하면 loginUrl({ services: ['calendar'] }) 로 청하고, 접근 토큰은 googleToken() 으로 받는다
 *            (갱신 토큰 · 클라이언트 비밀은 사이트에 오지 않는다).
 *   AI       ai() — 로그인한 회원만. 하루 몫(사이트 · 한 사람 · 관문 전체)은 관문이 세고, 이용자가 자기 AI 키를 넣어 두었으면 그 키로 부른다.
 *   로컬     SLA_MOCK=1 과 SLA_ORIGIN=http://localhost:<포트>(sla-kit/mock-sla.mjs)를 .dev.vars 에 넣으면 Google · 바인딩 없이 흐름을 돌려 본다.
 */
export const SLA_ORIGIN = 'https://sla.pages.kr';
export const SSO_PATH = '/api/auth/sso';
const te = new TextEncoder();
const b64u = (buf) => btoa(String.fromCharCode(...new Uint8Array(buf))).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
const sha = async (s) => b64u(await crypto.subtle.digest('SHA-256', te.encode(s)));
const mockOn = (env) => env.SLA_MOCK === '1';
// 로컬 확인에서 그림 대신 돌려주는 64px JPEG
const MOCK_JPEG = '/9j/4AAQSkZJRgABAQAAAQABAAD/2wBDAA0JCgsKCA0LCgsODg0PEyAVExISEyccHhcgLikxMC4pLSwzOko+MzZGNywtQFdBRkxOUlNSMj5aYVpQYEpRUk//2wBDAQ4ODhMREyYVFSZPNS01T09PT09PT09PT09PT09PT09PT09PT09PT09PT09PT09PT09PT09PT09PT09PT09PT0//wAARCABAAEADASIAAhEBAxEB/8QAHwAAAQUBAQEBAQEAAAAAAAAAAAECAwQFBgcICQoL/8QAtRAAAgEDAwIEAwUFBAQAAAF9AQIDAAQRBRIhMUEGE1FhByJxFDKBkaEII0KxwRVS0fAkM2JyggkKFhcYGRolJicoKSo0NTY3ODk6Q0RFRkdISUpTVFVWV1hZWmNkZWZnaGlqc3R1dnd4eXqDhIWGh4iJipKTlJWWl5iZmqKjpKWmp6ipqrKztLW2t7i5usLDxMXGx8jJytLT1NXW19jZ2uHi4+Tl5ufo6erx8vP09fb3+Pn6/8QAHwEAAwEBAQEBAQEBAQAAAAAAAAECAwQFBgcICQoL/8QAtREAAgECBAQDBAcFBAQAAQJ3AAECAxEEBSExBhJBUQdhcRMiMoEIFEKRobHBCSMzUvAVYnLRChYkNOEl8RcYGRomJygpKjU2Nzg5OkNERUZHSElKU1RVVldYWVpjZGVmZ2hpanN0dXZ3eHl6goOEhYaHiImKkpOUlZaXmJmaoqOkpaanqKmqsrO0tba3uLm6wsPExcbHyMnK0tPU1dbX2Nna4uPk5ebn6Onq8vP09fb3+Pn6/9oADAMBAAIRAxEAPwDoSKYRUxFMIrdM9ibISKYRUxFMIrRM5psiIphFTEUwitUzlmyEimEVMRTCK0TOabNcimEVMRTCK4Ez2JshIphFTEU0itEzmmyEimEVMRTCK1TOWbISKYRUxFMIrRM5ps1yKYRUxFMIrgTPYmyEimkVKRTSK1TOWbISKYRUxFMIrRM5pshIphFTEUwitEzmmzXIphFTEUwiuBM9ibISKaRUpFNIrVM5ZshIphFTEUwitEzmmyEimEVMRTCK0TOabP/Z';

/** 관리자 — Google 이 확인한 메일이 @pages.kr 인 계정 */
export const isAdmin = (email) => String(email || '').toLowerCase().split('@')[1] === 'pages.kr';

/** 로그인하러 보낼 주소. state 는 사이트가 돌아왔을 때 확인할 값(서명한 글 — 글자 · 숫자 · . _ ~ - 만), select 는 계정을 다시 고르게 할 때 */
export function loginUrl(env, { site, origin, state = '', services = [], select = false }) {
  const q = new URLSearchParams({ site, return_to: origin + SSO_PATH });
  if (state) q.set('state', state);
  if (services.length) q.set('scope', services.join(' '));
  if (select) q.set('select', '1');
  return `${(mockOn(env) && env.SLA_ORIGIN) || SLA_ORIGIN}/api/auth/google/start?${q}`;
}

/** 돌아온 표(ticket)를 한 번 쓰고 계정을 받는다 — { id, sub, email, name, picture, admin } 또는 null(없는 표 · 지난 표 · 정지된 계정) */
export async function consume(env, { site, ticket }) {
  if (!ticket || ticket.length > 2000) return null;
  let id = 0;
  if (mockOn(env) && ticket.startsWith('mock.')) {
    // 로컬 확인 — 흉내 서버가 준 계정을 공통 표에 만들어 둔다
    const p = JSON.parse(new TextDecoder().decode(Uint8Array.from(atob(ticket.slice(5).replace(/-/g, '+').replace(/_/g, '/')), (c) => c.charCodeAt(0))));
    const now = Date.now();
    await env.DB.batch([
      env.DB.prepare("INSERT OR IGNORE INTO users (email, password_hash, nickname, created_at) VALUES (?, '', ?, ?)").bind(p.email, p.name || 'mock', now),
      env.DB.prepare('INSERT OR IGNORE INTO google_identities (user_id, subject, email, display_name, picture, linked_at, authenticated_at) SELECT id, ?, ?, ?, ?, ?, ? FROM users WHERE email = ?').bind(p.sub, p.email, p.name || 'mock', p.picture || '', now, now, p.email),
    ]);
    id = (await env.DB.prepare('SELECT user_id FROM google_identities WHERE subject = ?').bind(p.sub).first())?.user_id || 0;
  } else {
    id = (await env.DB.prepare('DELETE FROM sso_tickets WHERE ticket = ? AND site = ? AND expires_at > ? RETURNING user_id').bind(await sha(ticket), site, Date.now()).first())?.user_id || 0;
  }
  if (!id) return null;
  const u = await env.DB.prepare(
    `SELECT u.id, g.subject AS sub, g.email, g.display_name AS name, g.picture,
            EXISTS(SELECT 1 FROM user_controls c WHERE c.user_id = u.id AND c.suspended = 1) AS off
     FROM users u JOIN google_identities g ON g.user_id = u.id WHERE u.id = ?`).bind(id).first();
  if (!u || u.off) return null;
  return { id: u.id, sub: u.sub, email: String(u.email).toLowerCase(), name: u.name || '', picture: u.picture || '', admin: isAdmin(u.email) };
}

async function inner(env, path, init = {}) {
  if (!env.SLA) return { status: 503, body: { error: '지금은 이 기능을 쓸 수 없어요. 잠시 뒤에 다시 해 주세요.', code: 'off' } };
  try {
    const r = await env.SLA.fetch(new Request('https://backend.internal' + path, { method: init.method || (init.body ? 'POST' : 'GET'), headers: { 'content-type': 'application/json' }, body: init.body ? JSON.stringify(init.body) : undefined }));
    return { status: r.status, body: await r.json().catch(() => ({})) };
  } catch {
    return { status: 503, body: { error: '지금은 이 기능을 쓸 수 없어요. 잠시 뒤에 다시 해 주세요.', code: 'off' } };
  }
}

/** 그 사이트가 받은 Google 권한의 접근 토큰 — { access_token, expires_at, scope } 또는 { error: 'no_grant' | 'reconnect' | 'unavailable' } */
export async function googleToken(env, { site, userId }) {
  if (mockOn(env)) return { access_token: 'mock-access-' + userId, expires_at: Date.now() + 3600e3, scope: 'mock' };
  const r = await inner(env, '/google/token', { body: { site, user_id: userId } });
  return r.status === 200 || r.body.error ? r.body : { error: 'unavailable' };
}
/** 그 사이트에 준 Google 권한을 거둔다(연결 끊기) */
export async function googleRevoke(env, { site, userId }) {
  if (mockOn(env)) return { ok: true };
  return (await inner(env, '/google/revoke', { body: { site, user_id: userId } })).body;
}

/** AI 한 번 — { status, body }. 200 body: { text, model, provider, own, usage: { neurons }, quota }. 그 밖: 401 signin · 429 used · 503 quota | ai | off · 400 input | key
 *  req: { messages: [{ role, content }], kind: 'text' | 'vision', label, max_tokens, temperature, own, limit }
 *  own: 없으면 자기 키가 있을 때 그 키로, false 면 키가 있어도 하루 몫으로, 'only' 면 키로만(없으면 429 used — 사이트의 자기 한도를 넘긴 사람에게)
 *  그림: { kind: 'image', prompt — 영어 8~2000자, label } → 200 body: { image(base64 JPEG 1024px), mime, model, usage } · 만들 수 없는 설명이면 400 refused
 *  limit: 'site' — 한 사람의 하루 몫을 관문이 막지 않고 사이트가 맡는다(자기 기준의 횟수 · 관리자 예외를 둘 때). 사이트 상한 · 관문 전체 한도는 그대로 걸리고 쓴 양도 적힌다 */
export async function ai(env, { site, userId, ...req }) {
  if (mockOn(env)) {
    const n = JSON.stringify(req.messages || '').length;
    if (req.kind === 'image') return { status: 200, body: { image: MOCK_JPEG, mime: 'image/jpeg', model: 'mock', provider: 'workers-ai', own: false, usage: { neurons: 1 }, quota: {} } };
    if (req.own === 'only') return { status: 429, body: { error: '오늘 쓸 수 있는 AI 를 다 썼어요. 오전 9시(한국 시간) 이후에 다시 쓸 수 있어요.', code: 'used' } };
    return { status: 200, body: { text: `[흉내 답] ${req.label || req.kind || 'text'} · ${n}자`, model: 'mock', provider: 'workers-ai', own: false, usage: { neurons: 1 }, quota: {} } };
  }
  return inner(env, '/ai/run', { body: { ...req, site, user_id: userId } });
}
/** 오늘 쓴 양 · 한도 · 자기 키가 있는지 — { status, body: { day, on, user, site, key } } */
export async function aiStatus(env, { site, userId }) {
  if (mockOn(env)) return { status: 200, body: { on: true, user: { calls: 0, neurons: 0, own: 0, limit_calls: 20, limit_neurons: 300 }, site: {}, key: null } };
  return inner(env, `/ai/status?site=${encodeURIComponent(site)}&user_id=${userId}`);
}
