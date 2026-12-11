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

// ── AI 재료(scripts/lib/aimat.mjs) ──
const M = await import('../lib/aimat.mjs');
const TAXM = { forms: [{ id: 'fair', name: '박람회·페어', desc: '소비자 박람회' }, { id: 'festival', name: '축제·페스티벌', desc: '축제' }, { id: 'contest', name: '공모전·대회', desc: '공모전' }], topics: [{ id: 'food', name: '식품' }, { id: 'etc', name: '기타' }] };
const mev = (id, title, start, end, extra = {}) => ({ id, title, start, end, venue: '', region: '', form: 'fair', aud: 'b2c', topics: ['food'], url: `https://example.com/${id}`, srcs: [{ id: 's', label: 'S', url: `https://example.com/${id}` }], ...extra });

test('견주기용 제목 — 회차 · 연도 · 괄호를 뺀다', () => {
  assert.equal(M.plain('제8회 수성빛예술제'), M.plain('수성빛예술제'));
  assert.equal(M.plain('[대구] 2026 수성빛예술제 (야간)'), '수성빛예술제');
  assert.notEqual(M.plain('서포터즈 1기 모집'), M.plain('서포터즈 2기 모집'));
});
test('분명한 겹침은 합치고 남는 쪽의 id 를 지킨다 — 지역이 다르면 그대로 둔다', () => {
  const a = mev('e1', '수성빛예술제', '2026-12-24', '2027-01-03', { region: '대구', form: 'festival' });
  const b = mev('e2', '제8회 수성빛예술제', '2026-12-24', '2027-01-03', { region: '대구', form: 'festival', venue: '수성못', image: 'https://example.com/i.jpg' });
  const c = mev('e3', '해맞이축제', '2027-01-01', '2027-01-01', { region: '서울', form: 'festival' });
  const d = mev('e4', '해맞이축제', '2027-01-01', '2027-01-01', { region: '대구', form: 'festival' });
  const r = M.mergeClear([a, b, c, d]);
  assert.deepEqual(r.events.map((e) => e.id), ['e2', 'e3', 'e4']);
  assert.deepEqual(r.same, { e1: 'e2' });
  assert.equal(r.events[0].srcs.length, 2);
});
test('일정 의심 — 애매한 것만 고르고, 흔한 모양은 묻지 않는다', () => {
  assert.match(M.doubt(mev('a', '2025 제로웨이스트 전시', '2026-01-02', '2026-12-31', { form: 'exhibition' })), /연도/);
  assert.equal(M.doubt(mev('b', '2027 신춘문예 공모', '2026-11-12', '2026-12-11', { form: 'contest' })), '');
  assert.equal(M.doubt(mev('c', '2027학년도 정시 대학입학정보박람회', '2026-12-11', '2026-12-13')), '');
  assert.match(M.doubt(mev('d', '웨딩박람회', '2026-12-12', '2027-01-10')), /기간/);
  assert.equal(M.doubt(mev('e', '2026 숭례문 파수의식', '2026-01-01', '2026-12-31', { form: 'festival' })), '');
  assert.match(M.doubt(mev('f', '3월 캠핑 박람회', '2026-12-12', '2026-12-13')), /달/);
  const far = M.markClear([mev('g', '상설 미디어 전시', '2023-10-06', '2099-12-31', { form: 'exhibition' })])[0];
  assert.equal(far.chk, 'long'); assert.equal(M.doubt(far), '');
});
test('같은 행사 후보 — id 는 정렬한 a~b, 기수 · 지역이 다르면 후보가 아니다', () => {
  const list = [mev('e9', '사옹원 소비자패널 마마 24기 모집', '2026-11-23', '2026-12-20', { form: 'contest' }), mev('e2', '사옹원 소비자패널 24기 모집', '2026-12-09', '2026-12-20', { form: 'contest' }),
    mev('e3', '사옹원 소비자패널 25기 모집', '2026-12-09', '2026-12-20', { form: 'contest' }), mev('e4', '울산 크리스마스 마켓', '2026-12-18', '2026-12-25', { region: '울산' }), mev('e5', '익산 크리스마스 마켓', '2026-12-18', '2026-12-25', { region: '전북' })];
  const p = M.samePairs(list, () => '행사');
  assert.deepEqual(p.map((x) => x.id), ['e2~e9']);
  assert.match(p[0].text, /^A: .+ \/ B: .+/);
});
test('재료 — 한도(120KB · 400개 · 설명 160자)를 넘지 않고 행사 주소는 /e/<id>', () => {
  const many = Array.from({ length: 700 }, (_, i) => mev(`e${String(i).padStart(4, '0')}`, `아주 긴 이름의 겨울 맞이 지역 특산물 박람회 ${i}번째 마당 ${'가'.repeat(40)}`, '2026-12-13', '2026-12-14', { venue: '코엑스 Hall A', region: '서울', summary: '설명' }));
  const m = M.buildMaterial(many, { today: '2026-12-11', at: '2026-12-11T00:00:00Z', tax: TAXM });
  assert.ok(Buffer.byteLength(JSON.stringify(m)) <= M.LIMIT.bytes);
  assert.ok(m.items.length <= 400 && m.cases.same.length <= 200 && m.cases.dates.length <= 200);
  assert.ok(m.items.every((x) => x.d.length <= 160 && x.u.startsWith('/')));
  const soon = m.items.filter((x) => x.g === 'soon');
  assert.ok(soon.length > 50 && soon.every((x) => x.u === `/e/${x.id}`));
  assert.ok(m.items.some((x) => x.g === 'type' && x.u === '/#/explore?f=fair'));
});
