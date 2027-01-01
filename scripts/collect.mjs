#!/usr/bin/env node
// 공개 데이터 묶음(본 프로젝트의 수집기가 모은 것)을 읽어 원천별로 public/data/src/<id>.json 에 둔다. 원천은 scripts/sources.mjs
//   node scripts/collect.mjs                # 전부
//   node scripts/collect.mjs --only coex    # 하나만
// 한 원천이 실패하거나 0 건이면 직전 성공본을 그대로 두고 stale 로 표시한다(화면은 계속 돈다).
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { kstToday } from './lib/dates.mjs';
import { readTable } from './lib/publicdata.mjs';
import { cleanRows } from './lib/rows.mjs';
import { SOURCES } from './sources.mjs';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const SRC = process.env.FAIRMATE_OUT ? path.join(process.env.FAIRMATE_OUT, 'src') : path.join(ROOT, 'public/data/src');
fs.mkdirSync(SRC, { recursive: true });
const only = process.argv.includes('--only') ? process.argv[process.argv.indexOf('--only') + 1] : '';

const today = kstToday();
const list = SOURCES.filter((s) => !only || s.id === only);
const summary = [];

const flag = (v) => /^true$/i.test(String(v || ''));
const gathered = await readTable('fair_event', { keys: ['src', 'sid', 'title', 'start_day'] }).then((rows) => Map.groupBy(rows, (r) => r.src)).catch((e) => { console.log(`묶음 fair_event 읽지 못함 — ${e.message}`); return new Map(); });

for (const mod of list) {
  const out = path.join(SRC, `${mod.id}.json`);
  const prev = fs.existsSync(out) ? JSON.parse(fs.readFileSync(out, 'utf8')) : null;
  const t0 = Date.now();
  try {
    const rows = cleanRows(mod.read ? await mod.read(today) : (gathered.get(mod.id) || []).map((r) => ({ ...r, start: r.start_day, end: r.end_day, startOpen: flag(r.start_open), online: flag(r.online) })));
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
if (!only && fail === summary.length && fail > 0) process.exit(1);   // 전부 실패했을 때만 실패로
