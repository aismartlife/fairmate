/* /api/* 공통 — 읽기는 GET·HEAD, 쓰기(POST)는 아래 목록의 주소만. 잡히지 않은 오류는 502 JSON 으로(원본 사정이 화면에 그대로 새지 않게 200자까지).
 * public/_routes.json 의 include 는 /api/* 와 /ai-material.json(functions/ai-material.json.js) 뿐이라 그 밖의 정적 파일은 함수를 타지 않는다.
 */
import { pj } from '../../src/lib/http.js';

const POST = [/^\/api\/token$/, /^\/api\/auth\/logout$/];

export async function onRequest({ request, next, env }) {
  const path = new URL(request.url).pathname.replace(/\/+$/, '');
  const mock = env.SLA_MOCK === '1' && !!env.CALENDAR_MOCK && path.startsWith('/api/mock/');   // 로컬 흉내 서버로 가는 길은 캘린더 API 의 POST · PATCH · DELETE 도 지난다
  const post = request.method === 'POST' && POST.some((re) => re.test(path));
  if (request.method !== 'GET' && request.method !== 'HEAD' && !post && !mock) return new Response('Method Not Allowed', { status: 405, headers: { allow: 'GET, HEAD' } });
  try {
    return await next();
  } catch (err) {
    return pj({ error: String((err && err.message) || err).slice(0, 200) }, 502);
  }
}
