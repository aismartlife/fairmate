import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
const ev = JSON.parse(fs.readFileSync(new URL('../../public/data/events.json', import.meta.url), 'utf8')).events;

test('행사 자료 모양', () => {
  assert.ok(ev.length > 100);
  assert.equal(new Set(ev.map((e) => e.id)).size, ev.length);
  for (const e of ev) { assert.ok(e.start <= e.end); assert.ok(e.topics.length >= 1 && e.topics.length <= 3); }
});
test('형식이 두루 있다', () => {
  assert.ok(new Set(ev.map((e) => e.form)).size >= 5);
});
