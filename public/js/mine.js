import { $, esc, icon, toast, ask, overlay, download } from './ui.js';
import { DB, store, today, fmtDate, toIcs, conflicts, diff, md, status, shareUrl } from './data.js';
import { evCard, bindCards } from './parts.js';

export function mine(root, q) {
  let tab = q.get('tab') || 'list';
  const draw = () => {
    const s = store.get(), t = today();
    const all = s.saved.map((id) => DB.byId.get(id)).filter(Boolean).sort((a, b) => a.start.localeCompare(b.start));
    const up = all.filter((e) => e.end >= t), past = all.filter((e) => e.end < t);
    const cf = conflicts(up);
    const lost = s.saved.length - all.length;
    root.innerHTML = `<h1>내 일정</h1><p class="lead">담아 둔 행사 ${up.length}건이 앞으로 남아 있어요. 로그인 없이 이 기기에만 저장돼요.</p>
    <div class="seg" style="margin-bottom:12px">${[['list', '담은 행사'], ['interest', '관심 설정'], ['data', '내보내기']].map(([id, n]) => `<button class="${tab === id ? 'on' : ''}" data-tab="${id}">${n}</button>`).join('')}</div>
    ${tab === 'list' ? list(up, past, cf, lost) : tab === 'interest' ? interest(s) : data(all, s)}`;
  };
  draw();
  bindCards(root, { onSave: draw });
  const off = store.on(() => { if (root.isConnected && tab === 'list') {} });
  root.addEventListener('click', async (e) => {
    const tb = e.target.closest('[data-tab]'), ch = e.target.closest('[data-int]');
    if (tb) { tab = tb.dataset.tab; draw(); }
    else if (ch) { const [k, v] = ch.dataset.int.split(':'), I = store.get().interests, cur = I[k]; store.set({ interests: { ...I, [k]: cur.includes(v) ? cur.filter((x) => x !== v) : [...cur, v] } }); draw(); }
    else if (e.target.closest('[data-ics]')) { const t = today(); const l = store.get().saved.map((id) => DB.byId.get(id)).filter((x) => x && x.end >= t); if (!l.length) toast('내보낼 일정이 없어요'); else download('fairmate-my.ics', toIcs(l), 'text/calendar'); }
    else if (e.target.closest('[data-share]')) { const ids = store.get().saved.join(','); const url = `${location.origin}/#/mine?share=${ids}`; navigator.clipboard.writeText(url).then(() => toast('내 일정 링크를 복사했어요'), () => toast(url, 6000)); }
    else if (e.target.closest('[data-export]')) { download('fairmate-backup.json', JSON.stringify(store.get(), null, 1), 'application/json'); }
    else if (e.target.closest('[data-import]')) {
      const l = overlay({ title: '백업 불러오기', small: true, body: '<p class="muted small" style="margin-top:0">내보낸 파일의 내용을 붙여 넣으세요. 지금 기록 위에 덮어써요.</p><textarea class="inp" id="imp" rows="7" style="padding:10px" aria-label="백업 내용"></textarea>', foot: '<button class="btn pri" data-ok>불러오기</button>' });
      l.el.querySelector('[data-ok]').addEventListener('click', () => { try { const o = JSON.parse($('#imp', l.el).value); if (!o || !Array.isArray(o.saved)) throw 0; store.set({ saved: o.saved.filter((x) => typeof x === 'string').slice(0, 500), interests: { topics: [], forms: [], regions: [], ...(o.interests || {}) }, checks: o.checks && typeof o.checks === 'object' ? o.checks : {} }); l.close(); toast('불러왔어요'); draw(); } catch { toast('읽을 수 없는 내용이에요'); } });
    } else if (e.target.closest('[data-wipe]')) { if (await ask('내 기록 지우기', '담은 행사 · 관심 설정 · 체크 기록이 이 기기에서 모두 지워져요.', { ok: '지우기', danger: true })) { store.reset(); toast('지웠어요'); draw(); } }
    else if (e.target.closest('[data-clean]')) { const ids = store.get().saved.filter((id) => !DB.byId.has(id)); store.set({ saved: store.get().saved.filter((id) => DB.byId.has(id)) }); toast(`${ids.length}건을 정리했어요`); draw(); }
  });
  // 공유 링크로 들어온 경우 — 담기 제안
  const sh = q.get('share');
  if (sh) { const ids = sh.split(',').filter((x) => DB.byId.has(x)); if (ids.length) { const l = overlay({ title: '공유받은 일정', body: `<div class="list">${ids.map((id) => evCard(DB.byId.get(id))).join('')}</div>`, foot: `<button class="btn pri" data-add>${ids.length}건 내 일정에 담기</button>` }); bindCards(l.body); l.el.querySelector('[data-add]').addEventListener('click', () => { store.set({ saved: [...new Set([...store.get().saved, ...ids])] }); l.close(); toast('담았어요'); draw(); }); } }
}

function list(up, past, cf, lost) {
  if (!up.length && !past.length) return `<div class="empty"><b>아직 담은 행사가 없어요</b>행사 카드의 하트를 눌러 담아 보세요.<div style="margin-top:12px"><a class="btn pri" href="#/explore">행사 찾기</a></div></div>`;
  return `${cf.length ? `<div class="warn"><b>일정이 겹쳐요</b>${cf.slice(0, 4).map(([a, b]) => `<div class="small">· ${esc(a.title)} ↔ ${esc(b.title)} (${esc(md(b.start > a.start ? b.start : a.start))})</div>`).join('')}</div>` : ''}
  ${up.length ? `<div class="list two">${up.map((e) => evCard(e)).join('')}</div>` : '<div class="empty"><b>남은 일정이 없어요</b></div>'}
  ${past.length ? `<div class="sec"><div class="hd"><h2>지난 행사</h2><span class="muted small">${past.length}건</span></div><div class="list two">${past.slice(-10).reverse().map((e) => evCard(e)).join('')}</div></div>` : ''}
  ${lost > 0 ? `<p class="note">자료에서 사라진 행사 ${lost}건이 담겨 있어요. <button class="btn sm" data-clean>정리하기</button></p>` : ''}`;
}

function interest(s) {
  const I = s.interests;
  const grp = (title, key, items) => `<div class="sec"><div class="hd"><h2>${title}</h2></div><div class="chips wrap">${items.map((x) => `<button class="chip${I[key].includes(x.id) ? ' on' : ''}" data-int="${key}:${esc(x.id)}" aria-pressed="${I[key].includes(x.id)}">${x.emoji ? `<span aria-hidden="true">${x.emoji}</span>` : ''}${esc(x.name)}</button>`).join('')}</div></div>`;
  return `<p class="lead">고르면 홈의 ‘나에게 맞는 행사’가 이 기준으로 바뀌어요. 담은 행사와 비슷한 행사도 함께 추천해요.</p>${grp('관심 분야', 'topics', DB.tax.topics.filter((x) => x.id !== 'etc'))}${grp('관심 형식', 'forms', DB.tax.forms)}${grp('관심 지역', 'regions', DB.tax.regions.map((r) => ({ id: r, name: r })))}`;
}

function data(all, s) {
  return `<div class="card"><b>캘린더로 가져가기</b><p class="muted small" style="margin:4px 0 10px">담은 행사를 휴대폰·구글 캘린더에 파일로 넣을 수 있어요. 전체 일정은 아래 주소를 캘린더 앱의 '주소로 추가'에 넣으세요.</p><div class="acts" style="margin-top:0"><button class="btn pri" data-ics>${icon('down')}내 일정 파일(.ics)</button><button class="btn" data-share>${icon('share')}내 일정 링크 복사</button></div>
  <p class="note">전체 일정 주소(캘린더 앱의 '주소로 추가'에 붙여 넣기): <code>${esc(location.origin)}/events.ics</code> (앞으로 180일)</p></div>
  <div class="card" style="margin-top:10px"><b>백업</b><p class="muted small" style="margin:4px 0 10px">기기를 바꿀 때 내보내고 불러오세요. 담은 행사 ${all.length}건 · 관심 ${s.interests.topics.length + s.interests.forms.length + s.interests.regions.length}개.</p><div class="acts" style="margin-top:0"><button class="btn" data-export>${icon('down')}내보내기</button><button class="btn" data-import>불러오기</button><button class="btn bad" data-wipe>${icon('trash')}모두 지우기</button></div></div>`;
}
