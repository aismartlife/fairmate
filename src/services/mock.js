/* 로컬 확인 전용 — GOOGLE_MOCK 이 있을 때만, 브라우저의 캘린더 API 호출을 흉내 서버(scripts/mock-google.mjs)로 돌려 부른다(CORS 를 피해). 운영에서는 404. */
import { fail } from '../lib/http.js';

export async function mockHandler({ request, env }) {
  if (!env.GOOGLE_MOCK) return fail(404, 'not found');
  const url = new URL(request.url);
  const h = new Headers();
  for (const k of ['authorization', 'content-type']) if (request.headers.get(k)) h.set(k, request.headers.get(k));
  const r = await fetch(env.GOOGLE_MOCK + url.pathname.replace(/^\/api\/mock/, '') + url.search, { method: request.method, headers: h, body: ['GET', 'HEAD'].includes(request.method) ? undefined : await request.arrayBuffer() });
  return new Response(r.body, { status: r.status, headers: { 'content-type': r.headers.get('content-type') || 'application/json', 'cache-control': 'no-store' } });
}
