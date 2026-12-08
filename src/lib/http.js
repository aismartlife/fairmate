/* 응답 — 로그인이 걸린 주소뿐이라 모두 캐시하지 않는다(no-store). */
export function pj(body, status = 200, extra = {}) {
  return new Response(JSON.stringify(body), { status, headers: { 'content-type': 'application/json; charset=utf-8', 'cache-control': 'no-store', 'x-content-type-options': 'nosniff', ...extra } });
}
export const fail = (status, error, code) => pj({ error, code }, status);

// 요청 횟수 제한 — 같은 일꾼(isolate) 안에서만 센다. 넘치면 true
const hits = new Map();
export function limited(key, max, windowMs = 600e3) {
  const now = Date.now();
  const a = (hits.get(key) || []).filter((t) => now - t < windowMs);
  a.push(now);
  hits.set(key, a);
  if (hits.size > 5000) hits.clear();
  return a.length > max;
}
