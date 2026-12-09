#!/usr/bin/env node
// 원천별 수집 — scripts/sources/*.mjs 를 차례로 돌려 public/data/src/<id>.json 에 둔다.
//   node scripts/collect.mjs                # 전부
//   node scripts/collect.mjs --only coex    # 하나만
// 한 원천이 실패하거나 0 건이면 직전 성공본을 그대로 두고 stale 로 표시한다(화면은 계속 돈다).
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { get, getJson } from './lib/http.mjs';
import { kstToday, valid } from './lib/dates.mjs';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const SRC = process.env.FAIRMATE_OUT ? path.join(process.env.FAIRMATE_OUT, 'src') : path.join(ROOT, 'public/data/src');
fs.mkdirSync(SRC, { recursive: true });
const only = process.argv.includes('--only') ? process.argv[process.argv.indexOf('--only') + 1] : '';

const today = kstToday();
const files = fs.readdirSync(path.join(ROOT, 'scripts/sources')).filter((f) => f.endsWith('.mjs') && (!only || f === `${only}.mjs`)).sort();
const summary = [];

function clean(r) {
  const t = (s, n = 200) => (s == null ? '' : String(s).replace(/\s+/g, ' ').trim().slice(0, n));
  const o = { sid: t(r.sid, 80), title: t(r.title, 140), start: t(r.start, 10), end: t(r.end || r.start, 10), venue: t(r.venue, 80), addr: t(r.addr, 120), region: t(r.region, 12), url: t(r.url, 400), image: t(r.image, 400), summary: t(r.summary, 110), host: t(r.host, 80), category: t(r.category, 60) };
  if (Number.isFinite(+r.lat) && Number.isFinite(+r.lng) && +r.lat && +r.lng) { o.lat = +(+r.lat).toFixed(5); o.lng = +(+r.lng).toFixed(5); }
  if (r.online) o.online = true;
  if (r.startOpen) o.startOpen = true;   // 시작일을 알려 주지 않는 원천 — 빌더가 처음 본 날로 고정한다
  return o;
}

for (const f of files) {
  const mod = (await import(pathToFileURL(path.join(ROOT, 'scripts/sources', f)).href)).default;
  const out = path.join(SRC, `${mod.id}.json`);
  const prev = fs.existsSync(out) ? JSON.parse(fs.readFileSync(out, 'utf8')) : null;
  if (mod.needsKey && !process.env[mod.needsKey]) { console.log(`- ${mod.id}: 건너뜀 (${mod.needsKey} 없음)`); summary.push({ id: mod.id, skipped: true }); continue; }
  const t0 = Date.now();
  try {
    const log = (...a) => console.log(`  [${mod.id}]`, ...a);
    let rows = (await mod.collect({ get, getJson, today, env: process.env, log })).map(clean);
    rows = rows.filter((r) => r.title && valid(r.start) && valid(r.end) && r.end >= r.start && r.url);
    const seen = new Set();
    rows = rows.filter((r) => { const k = `${r.sid || r.title}|${r.start}`; if (seen.has(k)) return false; seen.add(k); return true; });
    if (!rows.length) throw new Error('0 건');
    fs.writeFileSync(out, JSON.stringify({ id: mod.id, label: mod.label, group: mod.group, home: mod.home, fetchedAt: new Date().toISOString(), count: rows.length, rows }) + '\n');
    console.log(`- ${mod.id}: ${rows.length}건 (${((Date.now() - t0) / 1000).toFixed(1)}s)`);
    summary.push({ id: mod.id, count: rows.length });
  } catch (e) {
    console.log(`- ${mod.id}: 실패 — ${e.message}${prev ? ` (직전 ${prev.count}건 유지)` : ''}`);
    if (prev) fs.writeFileSync(out, JSON.stringify({ ...prev, stale: new Date().toISOString(), error: String(e.message).slice(0, 160) }) + '\n');
    summary.push({ id: mod.id, failed: e.message });
  }
}
const fail = summary.filter((s) => s.failed).length;
console.log(`원천 ${summary.length}개 · 실패 ${fail}개`);
if (!only && fail === summary.filter((s) => !s.skipped).length && fail > 0) process.exit(1);   // 전부 실패했을 때만 실패로
