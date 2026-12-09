// 수집용 HTTP — 요청 간격 · 재시도 · 시간 제한. 일반 크롬 브라우저 UA 로 요청한다.
export const UA = 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/142.0.0.0 Safari/537.36';
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const last = new Map();

/** 같은 호스트에는 gapMs 이상 간격을 두고 가져온다. 글자(text)로 돌려준다. */
export async function get(url, { gapMs = 900, retries = 2, timeoutMs = 25000, headers = {}, charset = 'utf-8', method = 'GET', body } = {}) {
  const host = new URL(url).host;
  for (let i = 0; ; i++) {
    const wait = (last.get(host) || 0) + gapMs - Date.now();
    if (wait > 0) await sleep(wait);
    last.set(host, Date.now());
    try {
      const ctl = new AbortController();
      const t = setTimeout(() => ctl.abort(), timeoutMs);
      const r = await fetch(url, { method, body, headers: { 'user-agent': UA, accept: 'text/html,application/json;q=0.9,*/*;q=0.8', 'accept-language': 'ko,en;q=0.8', ...headers }, signal: ctl.signal, redirect: 'follow' });
      clearTimeout(t);
      if (!r.ok) throw new Error(`HTTP ${r.status}`);
      const buf = new Uint8Array(await r.arrayBuffer());
      return new TextDecoder(charset, { fatal: false }).decode(buf);
    } catch (e) {
      if (i >= retries) throw new Error(`${url} — ${e.message}`);
      await sleep(1500 * (i + 1));
    }
  }
}
export const getJson = async (url, opt) => JSON.parse(await get(url, opt));

// HTML 조각 다루기 (의존성 없이)
export const strip = (h) => String(h || '').replace(/<script[\s\S]*?<\/script>|<style[\s\S]*?<\/style>/gi, ' ').replace(/<br\s*\/?>/gi, ' ').replace(/<[^>]+>/g, ' ').replace(/&nbsp;/g, ' ').replace(/&amp;/g, '&').replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&quot;/g, '"').replace(/&#0?39;/g, "'").replace(/\s+/g, ' ').trim();
export const abs = (href, base) => { try { return new URL(href, base).href; } catch { return ''; } };
