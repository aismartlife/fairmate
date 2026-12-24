#!/usr/bin/env node
// 원천 하나를 읽어 행으로 내놓는다 — 본 프로젝트의 수집기(fair_event)가 원천마다 부른다.
//   OUT_FILE=<쓸 파일> node scripts/emit.mjs <원천 id>
import fs from 'node:fs';
import { get, getJson } from './lib/http.mjs';
import { kstToday } from './lib/dates.mjs';
import { cleanRows } from './lib/rows.mjs';

const id = process.argv[2];
if (!/^[a-z0-9-]+$/.test(id || '') || !process.env.OUT_FILE) { console.error('쓰는 법: OUT_FILE=<파일> node scripts/emit.mjs <원천 id>'); process.exit(2); }
const mod = (await import(`./sources/${id}.mjs`)).default;
const rows = cleanRows(await mod.collect({ get, getJson, today: kstToday(), env: process.env, log: (...a) => console.error(' ', ...a) }));
fs.writeFileSync(process.env.OUT_FILE, JSON.stringify({ rows: rows.map(({ startOpen, start, end, ...r }) => ({ ...r, start_day: start, end_day: end, start_open: startOpen || null, online: r.online || null })) }));
process.exit(0);
