import test from 'node:test';
import assert from 'node:assert/strict';

globalThis.location = { origin: 'https://fair.pages.kr', hash: '' };
const D = await import('../../public/js/data.js');
const A = await import('../../public/js/agenda.js');
const G = await import('../../public/js/gcal.js');

const ev = (id, start, end, extra = {}) => ({ id, title: `행사 ${id}`, start, end, venue: '코엑스', addr: '서울', region: '서울', form: 'fair', aud: 'b2c', topics: ['food'], url: 'https://example.com/' + id, srcs: [{ id: 's', label: 'S', url: 'https://example.com' }], ...extra });
D.DB.tax = { forms: [{ id: 'fair', name: '박람회·페어' }, { id: 'exhibition', name: '전시회' }], topics: [{ id: 'food', name: '식품·카페·주류' }, { id: 'etc', name: '기타' }], regions: ['서울', '부산'], audiences: [], glossary: [] };
D.DB.form = Object.fromEntries(D.DB.tax.forms.map((f) => [f.id, f]));
D.DB.topic = Object.fromEntries(D.DB.tax.topics.map((t) => [t.id, t]));
D.DB.events = [ev('a', '2026-12-10', '2026-12-12'), ev('b', '2026-12-11', '2026-12-13'), ev('c', '2026-12-20', '2026-12-20')];
D.DB.byId = new Map(D.DB.events.map((e) => [e.id, e]));
D.store.reset();

test('구글 일정 → 화면 일정: 하루 종일은 끝 날짜가 포함으로, 시각 일정은 한국 시간으로', () => {
  const day = G.norm({ id: '1', summary: '여행', start: { date: '2026-12-10' }, end: { date: '2026-12-13' } }, 'primary', '#111');
  assert.equal(day.start, '2026-12-10'); assert.equal(day.end, '2026-12-12'); assert.equal(day.allDay, true);
  const t = G.norm({ id: '2', summary: '회의', start: { dateTime: '2026-12-10T14:00:00+09:00' }, end: { dateTime: '2026-12-10T15:30:00+09:00' } }, 'primary');
  assert.equal(t.start, '2026-12-10'); assert.equal(t.time, '14:00–15:30');
  const late = G.norm({ id: '3', summary: '밤', start: { dateTime: '2026-12-10T16:00:00Z' }, end: { dateTime: '2026-12-10T17:00:00Z' } }, 'primary');
  assert.equal(late.start, '2026-12-11'); assert.equal(late.time, '01:00–02:00');
  const fm = G.norm({ id: '4', summary: 'x', start: { date: '2026-12-10' }, end: { date: '2026-12-11' }, extendedProperties: { private: { fairmateId: 'a' } } }, 'primary');
  assert.equal(fm.fm, 'a');
});

test('구글에 넣는 모양: 하루 종일 · 끝 날짜는 다음 날 · 표시 값 · 알림', () => {
  const b = G.fairBody(D.DB.byId.get('a'), 900);
  assert.deepEqual(b.start, { date: '2026-12-10' }); assert.deepEqual(b.end, { date: '2026-12-13' });
  assert.equal(b.extendedProperties.private.fairmateId, 'a');
  assert.deepEqual(b.reminders, { useDefault: false, overrides: [{ method: 'popup', minutes: 900 }] });
  assert.equal(G.fairBody(D.DB.byId.get('a'), 0).reminders.overrides.length, 0);
  assert.match(b.description, /fair\.pages\.kr\/e\/a\n/);
  const p = G.personalBody({ id: 'p1', title: '미팅', start: '2026-12-10', end: '2026-12-10', time: '10:00-11:00' }, 0);
  assert.equal(p.start.dateTime, '2026-12-10T10:00:00+09:00'); assert.equal(p.extendedProperties.private.fairmatePersonal, 'p1');
  const q = G.personalBody({ id: 'p2', title: '출장', start: '2026-12-10', end: '2026-12-11' });
  assert.deepEqual(q.end, { date: '2026-12-12' });
});

test('알림 시각 · 정렬', () => {
  assert.equal(D.alarmMinutes(1), 900); assert.equal(D.alarmMinutes(2), 2340); assert.equal(D.alarmMinutes(7), 9540); assert.equal(D.alarmMinutes(0), 0);
  const l = D.sortEvents(D.DB.events, 'date', '2026-12-09');
  assert.deepEqual(l.map((e) => e.id), ['a', 'b', 'c']);
  assert.deepEqual(D.sortEvents(D.DB.events, 'name').map((e) => e.id), ['a', 'b', 'c']);
});

test('문장 검색 조건 읽기', () => {
  const p = D.parseQuery('이번 달 서울 전시회 식품');
  assert.equal(p.when, 'month'); assert.deepEqual(p.regions, ['서울']); assert.deepEqual(p.forms, ['exhibition']); assert.deepEqual(p.topics, ['food']);
  const none = D.parseQuery('코엑스');
  assert.equal(none.hints.length, 0); assert.equal(none.rest, '코엑스');
});

test('내 일정 모으기 — 담은 행사 · 내 일정 · 구글, 겹치지 않게 한 번씩', () => {
  D.store.reset();
  D.setMine('a', 'going'); D.setMine('b', 'skip');
  D.addPersonal({ id: 'p1', title: '미팅', start: '2026-12-11', end: '2026-12-11', time: '10:00-11:00' });
  const g = [
    { cal: 'primary', gid: 'g1', title: '회의', start: '2026-12-11', end: '2026-12-11', time: '10:30–11:30', allDay: false },
    { cal: 'primary', gid: 'g2', title: '미팅', start: '2026-12-11', end: '2026-12-11', time: '10:00–11:00', personal: 'p1' },    // 내가 만들어 구글에도 저장한 것 → 한 번만
    { cal: 'primary', gid: 'g3', title: '행사 a', start: '2026-12-10', end: '2026-12-12', fm: 'a' },                              // 이미 담은 행사 → 한 번만
    { cal: 'primary', gid: 'g4', title: '행사 c', start: '2026-12-20', end: '2026-12-20', fm: 'c' },                              // 다른 기기에서 담은 행사 → 참여 예정으로
  ];
  const mine = A.gather('2026-12-01', '2026-12-31', { only: true, g });
  assert.deepEqual(mine.map((x) => x.key).sort(), ['f:a', 'f:c', 'g:primary:g1', 'p:p1'].sort());
  assert.equal(mine.find((x) => x.key === 'f:c').fromG, true);
  const all = A.gather('2026-12-01', '2026-12-31', { only: false, g: [] });
  assert.ok(all.some((x) => x.key === 'f:b'));                                                                                    // 참여 취소한 행사는 일반 행사로 보임
  assert.equal(all.find((x) => x.key === 'f:b').st, '');
});

test('겹침 점검 — 시각이 겹침 · 행사 기간이 겹침 · 같은 날 시각 일정', () => {
  const f = (id, s, e) => ({ key: id, k: 'fair', title: id, start: s, end: e, time: '' });
  const m = (id, d, time) => ({ key: id, k: 'me', title: id, start: d, end: d, time });
  const c1 = A.clashes([m('x', '2026-12-10', '10:00–11:00'), m('y', '2026-12-10', '10:30–12:00')]);
  assert.equal(c1.length, 1); assert.equal(c1[0].level, 'time');
  assert.equal(A.clashes([m('x', '2026-12-10', '10:00–11:00'), m('y', '2026-12-10', '11:00–12:00')]).length, 0);
  assert.equal(A.clashes([f('a', '2026-12-10', '2026-12-12'), f('b', '2026-12-12', '2026-12-14')])[0].level, 'date');
  assert.equal(A.clashes([f('a', '2026-12-10', '2026-12-12'), f('b', '2026-12-13', '2026-12-14')]).length, 0);
  assert.equal(A.clashes([f('a', '2026-12-10', '2026-12-12'), m('x', '2026-12-11', '10:00–11:00')])[0].level, 'day');
});

// ── 날마다 받는 AI 결과(public/js/daily.js) ──
const Y = await import('../../public/js/daily.js');
const mkDB = () => { const events = [ev('k1', '2026-12-12', '2026-12-13', { image: 'https://example.com/i.jpg' }), ev('k2', '2026-12-12', '2026-12-14', { srcs: [{ id: 't', label: 'T', url: 'https://example.com/t' }] }), ev('k3', '2026-12-15', '2026-12-16'), ev('k4', '2026-12-01', '2026-12-05'), ev('k5', '2026-12-20', '2026-12-21')]; return { events, byId: new Map(events.map((e) => [e.id, e])) }; };
const result = (over = {}) => ({ v: 1, site: 'fair', at: '2026-12-11T00:00:00Z', note: '확인하세요', items: [
  { id: 'f-20261211-picks', day: '2026-12-11', kind: 'picks', type: 'picks', label: '눈여겨볼 행사', list: [{ id: 'k5', why: '주말 이틀' }, { id: 'k4', why: '끝난 행사' }, { id: 'zz', why: '없는 행사' }, { id: 'k1', why: '<b>곧</b> 시작' }] },
  { id: 'f-20261211-guide', day: '2026-12-11', kind: 'guide', type: 'article', label: '준비 길잡이', title: '사전 등록 확인 순서', lead: '머리글', sections: [{ h: '하나', p: '본문' }], tips: ['요령'], refs: [{ t: '박람회 일정', u: '/#/explore?f=fair' }, { t: '바깥', u: 'https://evil.example/' }, { t: '바깥2', u: '//evil.example/' }] },
  { id: 'bad id', type: 'article', title: '주소로 못 쓰는 id', sections: [{ p: 'x' }] }, { id: 'f-empty', type: 'article', title: '단락 없음', sections: [] }],
  verdicts: { same: { 'k1~k2': { yes: true, why: '같은 행사' }, 'k3~k5': { yes: false } }, dates: { k3: { yes: true, why: '제목의 달과 다름' }, k5: { yes: false } } }, ...over });

test('AI 결과 얹기: 같은 행사는 하나로(풍부한 쪽이 남고 옛 id 가 이어진다) · 날짜가 다르면 확인 표시', () => {
  const db = mkDB(); Y.applyDaily(db, result(), '2026-12-11');
  assert.deepEqual(db.events.map((e) => e.id), ['k1', 'k3', 'k4', 'k5']);
  assert.equal(db.byId.get('k2').id, 'k1');
  assert.equal(db.byId.get('k1').srcs.length, 2);
  assert.equal(db.byId.get('k1').chk, 'differ'); assert.match(Y.chkText(db.byId.get('k1')), /2026-12-12 ~ 2026-12-14/);
});
test('AI 결과 얹기: 일정 확인 표시 · 눈여겨볼 행사의 차례 · 글(바깥 링크와 못 쓰는 글은 버린다)', () => {
  const db = mkDB(); const ai = Y.applyDaily(db, result(), '2026-12-11');
  assert.equal(db.byId.get('k3').chk, 'ai'); assert.equal(Y.chkText(db.byId.get('k3')), '제목의 달과 다름'); assert.equal(db.byId.get('k5').chk, undefined);
  assert.deepEqual(ai.picks.list.map((x) => x.e.id), ['k5']);   // 끝난 것 · 없는 것 · 확인 표시가 붙은 것(k1)은 빠진다
  assert.equal(ai.rank.get('k5'), 0);
  assert.deepEqual(ai.articles.map((a) => a.id), ['f-20261211-guide']);
  assert.deepEqual(ai.articles[0].refs, [{ t: '박람회 일정', u: '/#/explore?f=fair' }]);
  assert.equal(ai.note, '확인하세요');
});
test('AI 결과 얹기: 받지 못했거나 다른 사이트 것이면 아무것도 바꾸지 않고, 오래된 고르기는 쓰지 않는다', () => {
  for (const d of [null, { site: 'health', items: [] }, 'x']) { const db = mkDB(); const ai = Y.applyDaily(db, d, '2026-12-11'); assert.equal(db.events.length, 5); assert.equal(ai.picks, null); assert.equal(ai.articles.length, 0); }
  const db = mkDB(); const ai = Y.applyDaily(db, result(), '2026-12-20');
  assert.equal(ai.picks, null); assert.equal(ai.articles.length, 1);
});
test('추천순 정렬은 눈여겨볼 행사가 먼저', () => {
  const db = mkDB(); Y.applyDaily(db, result({ verdicts: {} }), '2026-12-11');
  assert.equal(D.sortEvents(db.events, 'pop', '2026-12-11')[0].id, 'k5');
  Y.applyDaily(db, null, '2026-12-11');
});
test('AI 결과 받기: 사본이 새것이면 그것만, 오래됐으면 슬라 것, 둘 다 없으면 null', async () => {
  const real = globalThis.fetch, calls = [];
  const serve = (map) => { calls.length = 0; globalThis.fetch = async (u) => { calls.push(u); const v = map[new URL(u).host]; return { ok: !!v, json: async () => v }; }; };
  const now = Date.parse('2026-12-11T12:00:00Z');
  try {
    serve({ 'data.pages.kr': { site: 'fair', at: '2026-12-11T00:00:00Z', items: [] } });
    assert.equal((await Y.fetchDaily(now)).at, '2026-12-11T00:00:00Z'); assert.equal(calls.length, 1);
    serve({ 'data.pages.kr': { site: 'fair', at: '2026-12-08T00:00:00Z', items: [] }, 'sla.pages.kr': { site: 'fair', at: '2026-12-11T01:00:00Z', items: [] } });
    assert.equal((await Y.fetchDaily(now)).at, '2026-12-11T01:00:00Z'); assert.equal(calls.length, 2);
    serve({ 'data.pages.kr': { site: 'fair', at: '2026-12-08T00:00:00Z', items: [] } });
    assert.equal((await Y.fetchDaily(now)).at, '2026-12-08T00:00:00Z');   // 슬라가 답하지 않으면 오래된 사본이라도 쓴다
    serve({});
    assert.equal(await Y.fetchDaily(now), null);
  } finally { globalThis.fetch = real; }
});
