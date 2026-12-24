#!/usr/bin/env node
// 원천별 수집 — scripts/sources/*.mjs 를 차례로 돌려 public/data/src/<id>.json 에 둔다.
//   node scripts/collect.mjs                # 전부
//   node scripts/collect.mjs --only coex    # 하나만
// 한 원천이 실패하거나 0 건이면 직전 성공본을 그대로 두고 stale 로 표시한다(화면은 계속 돈다).
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { get, getJson } from './lib/http.mjs';
import { kstToday } from './lib/dates.mjs';
import { readTable } from './lib/publicdata.mjs';
import { cleanRows } from './lib/rows.mjs';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const SRC = process.env.FAIRMATE_OUT ? path.join(process.env.FAIRMATE_OUT, 'src') : path.join(ROOT, 'public/data/src');
fs.mkdirSync(SRC, { recursive: true });
const only = process.argv.includes('--only') ? process.argv[process.argv.indexOf('--only') + 1] : '';

const today = kstToday();
const files = fs.readdirSync(path.join(ROOT, 'scripts/sources')).filter((f) => f.endsWith('.mjs') && (!only || f === `${only}.mjs`)).sort();
const summary = [];

// 전시장 · 공모전 · 문화포털은 본 프로젝트의 수집기(fair_event)가 원천마다 모은 묶음을 읽는다. 공공데이터 축제 둘은 이미 모은 묶음을 여기서 추린다
const DIRECT = process.argv.includes('--direct');   // 원천을 직접 읽는다 — 수집기를 쓸 수 없는 자리(GitHub 실행)에서만
const LOCAL = new Set(['tourapi', 'culturefest']);
const gathered = DIRECT ? new Map() : await readTable('fair_event', { keys: ['src', 'sid', 'title', 'start_day'] }).then((rows) => Map.groupBy(rows, (r) => r.src)).catch((e) => { console.log(`묶음 fair_event 읽지 못함 — ${e.message}`); return new Map(); });

for (const f of files) {
  const mod = (await import(pathToFileURL(path.join(ROOT, 'scripts/sources', f)).href)).default;
  const out = path.join(SRC, `${mod.id}.json`);
  const prev = fs.existsSync(out) ? JSON.parse(fs.readFileSync(out, 'utf8')) : null;
  if (mod.needsKey && !process.env[mod.needsKey]) { console.log(`- ${mod.id}: 건너뜀 (${mod.needsKey} 없음)`); summary.push({ id: mod.id, skipped: true }); continue; }
  const t0 = Date.now();
  try {
    const log = (...a) => console.log(`  [${mod.id}]`, ...a);
    const rows = cleanRows(DIRECT || LOCAL.has(mod.id) ? await mod.collect({ get, getJson, today, env: process.env, log }) : (gathered.get(mod.id) || []).map((r) => ({ ...r, start: r.start_day, end: r.end_day, startOpen: /^true$/i.test(String(r.start_open || '')), online: /^true$/i.test(String(r.online || '')) })));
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
