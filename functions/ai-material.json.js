/* /ai-material.json — '매일 만들기'의 재료(pages.kr 저장소 workers/STRUCTURE.md). 저장소에 든 것(push 때의 것)과 로컬 수집이 하루 몇 번 올리는 것(data.pages.kr)
 * 가운데 새것(at)을 준다 — 엔진은 사이트 주소 하나만 읽으면 된다. 받지 못하면 저장소 것 그대로.
 */
const LIVE = 'https://data.pages.kr/data/fairmate/ai-material.json';

export async function onRequestGet({ request, env }) {
  const own = await env.ASSETS.fetch(request);
  try {
    const r = await fetch(LIVE, { cf: { cacheTtl: 600 } });
    if (r.ok) {
      const text = await r.text(), live = JSON.parse(text), mine = own.ok ? await own.clone().json().catch(() => null) : null;
      if (live && Array.isArray(live.items) && String(live.at || '') > String((mine && mine.at) || '')) return new Response(text, { headers: { 'content-type': 'application/json; charset=utf-8', 'cache-control': 'public, max-age=600', 'access-control-allow-origin': '*' } });
    }
  } catch { /* 저장소 것으로 */ }
  return own;
}
