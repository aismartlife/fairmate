import test from 'node:test';
import assert from 'node:assert/strict';
import { ymd, range, addDays, valid } from '../lib/dates.mjs';
import { classify, regionOf, isNoise } from '../lib/classify.mjs';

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
