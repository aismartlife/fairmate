import test from 'node:test';
import assert from 'node:assert/strict';
import { ymd, range, addDays, valid } from '../lib/dates.mjs';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import zlib from 'node:zlib';
import { classify, regionOf, isNoise } from '../lib/classify.mjs';
import { readTable } from '../lib/publicdata.mjs';

test('날짜 읽기', () => {
  assert.equal(ymd('2026.12.08'), '2026-12-08');
  assert.equal(ymd('20261208'), '2026-12-08');
  assert.equal(ymd('2026년 2월 30일'), '');
  assert.deepEqual(range('2026.12.08 ~ 2026.12.10'), ['2026-12-08', '2026-12-10']);
  assert.deepEqual(range('2026.12.08 ~ 12.10'), ['2026-12-08', '2026-12-10']);
  assert.deepEqual(range('말일'), ['', '']);
  assert.equal(addDays('2026-12-31', 1), '2027-01-01');
  assert.equal(valid('2027-02-29'), false);
});

test('형식 분류', () => {
  assert.equal(classify({ title: '2027 서울 국제 도서전' }).form, 'exhibition');
  assert.equal(classify({ title: '웨딩박람회' }).form, 'fair');
  assert.equal(classify({ title: '바이오코리아 국제컨벤션' }).form, 'convention');
  assert.equal(classify({ title: '대한신경외과학회 춘계학술대회' }).form, 'conference');
});

test('분야 분류', () => {
  assert.ok(classify({ title: '대전펫페어' }).topics.includes('pet'));
  assert.ok(classify({ title: '둔산 입주박람회' }).topics.includes('living'));
  assert.ok(classify({ title: '대한피부과의사회 심포지엄' }).topics.includes('health'));
  assert.ok(classify({ title: '알 수 없는 모임' }).topics.length >= 1);
});

test('지역 · 잡음', () => {
  assert.equal(regionOf('서울특별시 강남구'), '서울');
  assert.equal(regionOf('인천광역시 연수구 송도'), '인천');
  assert.ok(isNoise('시설 점검으로 휴관'));
  assert.ok(!isNoise('2027 서울 모터쇼'));
});

test('공모전·대회 분류', () => {
  assert.equal(classify({ title: '2026 사회연대경제 AI뮤직비디오 공모전' }).form, 'contest');
  assert.equal(classify({ title: '대학생 해커톤 2027' }).form, 'contest');
  assert.equal(classify({ title: '제3회 전국 청소년 경진대회' }).form, 'contest');
  assert.equal(classify({ title: '아무 이름', category: '대외활동' }).form, 'contest');   // 포털 분류가 우선
  assert.equal(classify({ title: '대한신경외과학회 춘계학술대회' }).form, 'conference');   // 학술대회는 대회로 오인하지 않는다
  assert.equal(classify({ title: '서울국제식품산업대전' }).form, 'trade');
});

test('공개 데이터 묶음 읽기 — 같은 키는 늦게 모은 것만', async () => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'pd-'));
  fs.mkdirSync(path.join(dir, 't'));
  const rows = [{ k: '1', v: 'old', collected_at: '2026-11-01' }, { k: '1', v: 'new', collected_at: '2026-12-01' }, { k: '2', v: 'x', collected_at: '2026-12-01' }];
  fs.writeFileSync(path.join(dir, 't', 'a.jsonl.gz'), zlib.gzipSync(rows.map((r) => JSON.stringify(r)).join('\n')));
  fs.writeFileSync(path.join(dir, 't', 'index.json'), JSON.stringify({ partitions: { '2026-12': { parts: [{ file: 'a.jsonl.gz' }] } } }));
  const out = await readTable('t', { dir, keys: ['k'] });
  assert.equal(out.length, 2);
  assert.equal(out.find((r) => r.k === '1').v, 'new');
});
