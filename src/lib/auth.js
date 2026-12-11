/* 로그인 · 세션 — functions/api/* 가 함께 쓴다. 로그인은 공통 로그인(sla.pages.kr)이 맡고, 이 사이트는 서명한 쿠키로 세션만 든다(요청마다 DB 를 읽지 않는다).
 *   fm_s  서명한 세션(HMAC-SHA256) — 공통 계정 id · 메일 · 이름 · 사진 · 캘린더 권한을 받았는지(cal). HttpOnly
 *   fm_u  화면이 "로그인해 둔 브라우저"인지 아는 표시(값 없음) — 시작 화면을 고를 때 쓴다
 *   fm_o  로그아웃한 브라우저 표시 — 다음 로그인에서 계정을 다시 고르게 한다. HttpOnly · /api/auth 에만 실린다
 */
const te = new TextEncoder();
const td = new TextDecoder();

export function b64u(buf) {
  const a = new Uint8Array(buf);
  let s = '';
  for (let i = 0; i < a.length; i += 0x8000) s += String.fromCharCode.apply(null, a.subarray(i, i + 0x8000));
  return btoa(s).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
}
export const unb64u = (s) => Uint8Array.from(atob(String(s).replace(/-/g, '+').replace(/_/g, '/')), (c) => c.charCodeAt(0));
export const rand = (n = 16) => b64u(crypto.getRandomValues(new Uint8Array(n)));

const hmacKey = (secret) => crypto.subtle.importKey('raw', te.encode(secret), { name: 'HMAC', hash: 'SHA-256' }, false, ['sign', 'verify']);
export async function sign(secret, payload) {
  const body = b64u(te.encode(JSON.stringify(payload)));
  return `${body}.${b64u(await crypto.subtle.sign('HMAC', await hmacKey(secret), te.encode(body)))}`;
}
export async function unsign(secret, token) {
  const [body, sig] = String(token || '').split('.');
  if (!body || !sig) return null;
  try {
    if (!(await crypto.subtle.verify('HMAC', await hmacKey(secret), unb64u(sig), te.encode(body)))) return null;
    const p = JSON.parse(td.decode(unb64u(body)));
    return p.exp > Date.now() ? p : null;
  } catch {
    return null;
  }
}

export const cookie = (request, name) => (request.headers.get('cookie') || '').split(/;\s*/).map((x) => [x.slice(0, x.indexOf('=')), x.slice(x.indexOf('=') + 1)]).find(([k]) => k === name)?.[1] || '';
export const ready = (env) => !!(env.AUTH_SECRET && env.DB);
export const ipOf = (request) => request.headers.get('cf-connecting-ip') || 'x';

// 쿠키로 들어오는 쓰기 요청은 같은 사이트에서 온 것만
export function sameSite(request) {
  const o = request.headers.get('origin');
  if (!o) return false;
  try { return new URL(o).host === new URL(request.url).host; } catch { return false; }
}

// 로컬 확인(http://localhost)에서는 Secure 를 떼야 쿠키가 실린다
const flags = (request) => (new URL(request.url).protocol === 'https:' ? '; Secure' : '');
const DAYS = 180;
export async function sessionCookies(env, request, user) {
  const age = DAYS * 86400, f = flags(request);
  const token = await sign(env.AUTH_SECRET, { id: user.id, email: user.email, name: user.name || '', picture: user.picture || '', cal: !!user.cal, exp: Date.now() + age * 1000 });
  return [`fm_s=${token}; Path=/; Max-Age=${age}; HttpOnly; SameSite=Lax${f}`, `fm_u=1; Path=/; Max-Age=${age}; SameSite=Lax${f}`];
}
export const clearCookies = (request) => {
  const f = flags(request);
  return [`fm_s=; Path=/; Max-Age=0; HttpOnly; SameSite=Lax${f}`, `fm_u=; Path=/; Max-Age=0; SameSite=Lax${f}`];
};
export const outCookie = (request, on) => `fm_o=${on ? 1 : ''}; Path=/api/auth; Max-Age=${on ? 30 * 86400 : 0}; HttpOnly; SameSite=Lax${flags(request)}`;

// 들어올 수 있는 계정 — ALLOW_EMAILS · ALLOW_DOMAINS 가 둘 다 비어 있으면 누구나(각자 자기 캘린더만 본다)
export function allowed(env, email) {
  const e = String(email || '').toLowerCase();
  const list = (v) => String(v || '').toLowerCase().split(/[\s,]+/).filter(Boolean);
  const emails = list(env.ALLOW_EMAILS), domains = list(env.ALLOW_DOMAINS);
  if (!emails.length && !domains.length) return true;
  return emails.includes(e) || domains.includes(e.split('@')[1] || '');
}

// 쿠키의 세션이 맞으면 이용자({ id, email, name, picture, cal }), 아니면 null
export async function userOf(request, env) {
  if (!env.AUTH_SECRET) return null;
  const s = await unsign(env.AUTH_SECRET, cookie(request, 'fm_s'));
  return s && Number.isSafeInteger(s.id) && s.id > 0 ? { id: s.id, email: s.email, name: s.name || '', picture: s.picture || '', cal: !!s.cal } : null;
}
