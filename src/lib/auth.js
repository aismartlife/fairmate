/* 로그인 · 세션 — functions/api/* 가 함께 쓴다. DB 가 없다: 세션도 구글 새로 고침 토큰도 쿠키에 둔다.
 *   fm_s  서명한 세션(HMAC-SHA256) — 계정 고유값 · 메일 · 이름 · 사진. HttpOnly
 *   fm_r  구글 새로 고침 토큰 — AUTH_SECRET 에서 뽑은 열쇠로 암호화(AES-GCM). HttpOnly · /api 에만 실린다
 *   fm_u  화면이 "구글과 이어 둔 브라우저"인지 아는 표시(값 없음) — 시작 화면을 고를 때 쓴다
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

const aesKey = async (secret) => crypto.subtle.importKey('raw', await crypto.subtle.digest('SHA-256', te.encode(secret + ':refresh')), 'AES-GCM', false, ['encrypt', 'decrypt']);
export async function seal(env, text) {
  const iv = crypto.getRandomValues(new Uint8Array(12));
  return `v1.${b64u(iv)}.${b64u(await crypto.subtle.encrypt({ name: 'AES-GCM', iv }, await aesKey(env.AUTH_SECRET), te.encode(text)))}`;
}
export async function unseal(env, sealed) {
  const [v, iv, ct] = String(sealed || '').split('.');
  if (v !== 'v1' || !iv || !ct) return null;
  try {
    return td.decode(await crypto.subtle.decrypt({ name: 'AES-GCM', iv: unb64u(iv) }, await aesKey(env.AUTH_SECRET), unb64u(ct)));
  } catch {
    return null;
  }
}

export const cookie = (request, name) => (request.headers.get('cookie') || '').split(/;\s*/).map((x) => [x.slice(0, x.indexOf('=')), x.slice(x.indexOf('=') + 1)]).find(([k]) => k === name)?.[1] || '';
export const ready = (env) => !!(env.GOOGLE_CLIENT_ID && env.GOOGLE_CLIENT_SECRET && env.AUTH_SECRET);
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
export async function sessionCookies(env, request, user, refresh) {
  const age = DAYS * 86400, f = flags(request);
  const token = await sign(env.AUTH_SECRET, { sub: user.sub, email: user.email, name: user.name || '', picture: user.picture || '', exp: Date.now() + age * 1000 });
  const out = [`fm_s=${token}; Path=/; Max-Age=${age}; HttpOnly; SameSite=Lax${f}`, `fm_u=1; Path=/; Max-Age=${age}; SameSite=Lax${f}`];
  if (refresh) out.push(`fm_r=${await seal(env, refresh)}; Path=/api; Max-Age=${age}; HttpOnly; SameSite=Lax${f}`);
  return out;
}
export const clearCookies = (request, only) => {
  const f = flags(request);
  const all = { fm_s: `fm_s=; Path=/; Max-Age=0; HttpOnly; SameSite=Lax${f}`, fm_u: `fm_u=; Path=/; Max-Age=0; SameSite=Lax${f}`, fm_r: `fm_r=; Path=/api; Max-Age=0; HttpOnly; SameSite=Lax${f}` };
  return (only || Object.keys(all)).map((k) => all[k]);
};

// 들어올 수 있는 계정 — ALLOW_EMAILS · ALLOW_DOMAINS 가 둘 다 비어 있으면 누구나(각자 자기 사진만 본다)
export function allowed(env, email) {
  const e = String(email || '').toLowerCase();
  const list = (v) => String(v || '').toLowerCase().split(/[\s,]+/).filter(Boolean);
  const emails = list(env.ALLOW_EMAILS), domains = list(env.ALLOW_DOMAINS);
  if (!emails.length && !domains.length) return true;
  return emails.includes(e) || domains.includes(e.split('@')[1] || '');
}

// 쿠키의 세션이 맞으면 이용자, 아니면 null
export async function userOf(request, env) {
  if (!env.AUTH_SECRET) return null;
  const s = await unsign(env.AUTH_SECRET, cookie(request, 'fm_s'));
  return s && s.sub ? { sub: s.sub, email: s.email, name: s.name || '', picture: s.picture || '' } : null;
}
export const refreshOf = async (request, env) => unseal(env, cookie(request, 'fm_r'));
