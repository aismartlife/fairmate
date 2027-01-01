// 공개 데이터 묶음(스마트라이프 공공데이터 수집기가 내보낸 표) 읽기 — 로컬 원본(PUBLICDATA_DIR)이 있으면 그것을, 없으면 public.pages.kr 에서.
import fs from 'node:fs';
import path from 'node:path';
import zlib from 'node:zlib';

const CDN = 'https://public.pages.kr/publicdata';
const lines = (buf) => zlib.gunzipSync(buf).toString('utf8').split('\n').filter(Boolean).map((l) => JSON.parse(l));

async function bytes(url) {
  const r = await fetch(url, { headers: { 'user-agent': 'pages-fair-collect' }, signal: AbortSignal.timeout(60000) });
  if (!r.ok) throw new Error(`${url} — HTTP ${r.status}`);
  return Buffer.from(await r.arrayBuffer());
}

/** 표 하나의 모든 행(달 조각 전부). 같은 key 는 collected_at 이 늦은 것만 남긴다. */
export async function readTable(table, { dir = process.env.PUBLICDATA_DIR, keys = [] } = {}) {
  let files;
  if (dir && fs.existsSync(path.join(dir, table, 'index.json'))) {
    const idx = JSON.parse(fs.readFileSync(path.join(dir, table, 'index.json'), 'utf8'));
    files = Object.values(idx.partitions || {}).flatMap((p) => p.parts.map((x) => () => lines(fs.readFileSync(path.join(dir, table, x.file)))));
  } else {
    const idx = JSON.parse((await bytes(`${CDN}/${table}/index.json`)).toString('utf8'));
    files = Object.values(idx.partitions || {}).flatMap((p) => p.parts.map((x) => async () => lines(await bytes(`${CDN}/${table}/${x.file}`))));
  }
  const rows = new Map();
  for (const f of files) {
    for (const r of await f()) {
      const k = keys.map((c) => r[c]).join('|');
      const o = rows.get(k);
      if (!o || String(r.collected_at) >= String(o.collected_at)) rows.set(k, r);
    }
  }
  return [...rows.values()];
}
