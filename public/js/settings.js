// 설정 — 계정(구글 로그인) · 구글 캘린더 연동 · 관심 분야 · 알림 · 앱으로 쓰기 · 내 기록
import { esc, icon, $, $$, toast, ask, GLOGO } from './ui.js';
import { DB, store, ALARMS, mineList } from './data.js';
import { me, login, logout, initials, loadMe } from './account.js';
import * as G from './gcal.js';
import { syncUp, syncDown, feed } from './agenda.js';
import { pushSupport, pushAsk, pushDue } from './notify.js';

export function settings(root) {
  let cals = null, calErr = '', busy = '';
  const S = () => store.get();
  const toggle = (id, on, label, sub = '') => `<div class="row2"><div><b>${label}</b>${sub ? `<small>${sub}</small>` : ''}</div><button type="button" class="sw" data-sw="${id}" aria-pressed="${on}" aria-label="${esc(label)}"></button></div>`;

  async function loadCals() {
    if (!me.calendar) return;
    try { cals = await G.calendars(true); calErr = ''; } catch (e) { calErr = e.message || '캘린더 목록을 읽지 못했어요'; }
    if (root.isConnected) draw();
  }
  function account() {
    if (!me.loaded || !me.ready) return `<div class="card"><h3>${icon('user')}계정</h3><div class="notice bad" style="margin-top:8px">${icon('info')}<div>지금은 구글 로그인을 쓸 수 없어요. 로그인 없이도 모든 기능을 이 기기에서 쓸 수 있어요.</div></div></div>`;
    if (!me.user) return `<div class="card"><h3>${icon('user')}계정</h3><p class="muted small">구글로 로그인하면 담은 행사가 내 구글 캘린더에 들어가고, 내 구글 일정을 달력에서 함께 볼 수 있어요. 로그인하는 한 번에 <b>캘린더 읽기 · 쓰기 권한</b>을 함께 요청해요.</p>
      <div class="lgn"><button type="button" class="gbtn" data-login>${GLOGO}<span>구글로 로그인</span></button><span class="small muted">로그인하지 않아도 쓸 수 있어요</span></div></div>`;
    const u = me.user;
    return `<div class="card"><h3>${icon('user')}계정</h3><div class="lgn" style="margin:8px 0"><span class="av" style="width:48px;height:48px">${u.picture ? `<img src="${esc(u.picture)}" alt="" referrerpolicy="no-referrer">` : esc(initials(u))}</span><div style="min-width:0"><b>${esc(u.name || '내 계정')}</b><div class="muted small">${esc(u.email || '')}</div></div></div>
      <div class="acts" style="margin-top:4px"><button type="button" class="btn sm" data-out>${icon('logout')}로그아웃</button><button type="button" class="btn sm bad" data-revoke>구글 연결 끊기</button></div></div>`;
  }
  function calendarCard() {
    if (!me.user) return '';
    const on = S().cal.on;
    if (!me.calendar) return `<div class="card"><h3>${icon('cal')}구글 캘린더 연동</h3><div class="notice bad" style="margin:8px 0">${icon('info')}<div>캘린더 권한이 없어요. 로그인할 때 캘린더 접근을 허용하지 않았거나 연결이 끊어졌어요. 다시 연결해 주세요.</div></div><button type="button" class="btn pri" data-login>${GLOGO ? '' : ''}권한 다시 받기</button></div>`;
    const show = S().cal.show;
    return `<div class="card"><h3>${icon('cal')}구글 캘린더 연동</h3><div class="notice ok" style="margin:8px 0">${icon('check')}<div>연결됨 — 일정 읽기 · 쓰기 · 캘린더 목록 읽기</div></div>
      ${toggle('cal', on, '내 캘린더와 함께 쓰기', '켜면 담은 행사가 구글 캘린더에 들어가고, 달력과 내 일정에 구글 일정이 함께 보여요')}
      <label class="f" for="rm">기본 알림 (하루 종일 일정)</label>
      <select class="inp" id="rm" data-remind>${ALARMS.map(([d, n]) => `<option value="${d}"${d === S().cal.remind ? ' selected' : ''}>${d ? `시작 ${n} 오전 9시` : n}</option>`).join('')}</select>
      <label class="f">달력에 함께 볼 캘린더</label>
      ${cals ? cals.map((c) => `<label class="row2" style="cursor:pointer"><span class="cdots" style="background:${esc(c.color)}"></span><div><b>${esc(c.name)}</b><small>${c.primary ? '기본 캘린더 · ' : ''}${c.writable ? '읽기 · 쓰기' : '읽기 전용'}</small></div><input type="checkbox" data-cal="${esc(c.id)}" ${c.primary ? (show.length === 0 || show.includes(c.id) ? 'checked' : '') : show.includes(c.id) ? 'checked' : ''} aria-label="${esc(c.name)} 함께 보기"></label>`).join('') : calErr ? `<p class="small" style="color:var(--bad)">${esc(calErr)}</p>` : '<div class="skel" style="height:56px"></div>'}
      <p class="note">담은 행사는 항상 기본 캘린더에 들어가요.</p>
      <div class="acts" style="margin-top:10px"><button type="button" class="btn sm" data-up ${busy ? 'disabled' : ''}>${icon('up')}담은 일정 구글로 보내기</button><button type="button" class="btn sm" data-down ${busy ? 'disabled' : ''}>${icon('down')}구글에서 담은 행사 가져오기</button><button type="button" class="btn sm" data-test>${icon('refresh')}연결 확인</button></div>
      ${busy ? `<p class="note" role="status">${esc(busy)}</p>` : ''}</div>`;
  }
  function interests() {
    const I = S().interests;
    const grp = (title, key, list) => `<label class="f">${title}</label><div class="chips wrap">${list.map((x) => `<button type="button" class="chip${I[key].includes(x.id) ? ' on' : ''}" data-i="${key}" data-v="${esc(x.id)}" aria-pressed="${I[key].includes(x.id)}">${x.emoji ? `<span aria-hidden="true">${x.emoji}</span>` : ''}${esc(x.name)}</button>`).join('')}</div>`;
    return `<div class="card"><h3>${icon('star')}관심 분야</h3><p class="muted small">고른 분야로 홈 추천과 새 행사 알림을 맞춰요. 이 기기에 저장돼요.</p>${grp('분야', 'topics', DB.tax.topics.filter((t) => t.id !== 'etc'))}${grp('행사 형식', 'forms', DB.tax.forms)}${grp('지역', 'regions', DB.tax.regions.map((r) => ({ id: r, name: r })))}</div>`;
  }
  function notify() {
    const N = S().notify, perm = pushSupport() ? Notification.permission : 'unsupported';
    return `<div class="card"><h3>${icon('bell')}알림</h3><p class="muted small">알림은 앱을 열었을 때 이 기기에서 계산해요. 행사 시작 · 마감 임박 · 내 일정 · 관심 분야의 새 행사 · 자료 갱신을 종 모양에서 볼 수 있어요.</p>
      ${perm === 'unsupported' ? '<p class="note">이 브라우저는 알림을 지원하지 않아요.</p>' : toggle('push', N.on && perm === 'granted', '브라우저 알림 받기', perm === 'denied' ? '브라우저 설정에서 알림이 차단되어 있어요' : '허락하면 앱을 열 때 곧 시작하는 행사를 알려요')}
      <p class="note">구글 캘린더에 담은 일정은 구글의 알림도 따로 받아요.</p></div>`;
  }
  function app() {
    return `<div class="card" id="appcard"><h3>${icon('down')}앱으로 쓰기</h3><p class="muted small">홈 화면에 FairMate를 두면 한 번에 열려요. 설치가 자동으로 안 되는 브라우저에서는 브라우저 메뉴(점 세 개)의 ‘앱 설치’ 또는 ‘홈 화면에 추가’를 눌러 주세요.</p><button type="button" class="btn pri" data-install>${icon('down')}앱 설치하기</button></div>`;
  }
  function data() {
    const n = S().saved.length + Object.keys(S().mine).length + S().personal.length;
    return `<div class="card"><h3>${icon('shield')}내 기록</h3><p class="muted small">담은 행사 · 관심 · 메모 · 목표는 이 브라우저에만 저장돼요. 관심 ${S().saved.length} · 담은 행사 ${Object.keys(S().mine).length} · 내 일정 ${S().personal.length}.</p><button type="button" class="btn sm bad" data-reset ${n ? '' : 'disabled'}>${icon('trash')}이 기기의 기록 모두 지우기</button><p class="note">구글 캘린더에 이미 넣은 일정은 지워지지 않아요.</p></div>`;
  }
  function draw() {
    root.innerHTML = `<div class="ph"><h1>설정</h1></div><div class="set"><div style="display:grid;gap:14px">${account()}${calendarCard()}</div><div style="display:grid;gap:14px">${interests()}${notify()}${app()}${data()}</div></div>`;
    if (window.PagesInstall && window.PagesInstall.isApp && window.PagesInstall.isApp()) { const c = $('#appcard', root); if (c) c.remove(); }
  }
  draw(); loadCals();
  const unsub = store.on(() => { if (!root.isConnected) unsub(); });
  root.addEventListener('click', async (e) => {
    if (e.target.closest('[data-login]')) { login('#/settings'); return; }
    if (e.target.closest('[data-out]')) { await logout(); toast('로그아웃했어요'); draw(); return; }
    if (e.target.closest('[data-revoke]')) { if (await ask('구글 연결을 끊을까요?', '로그아웃하고 구글 쪽 접근 권한도 거둬들여요. 이미 구글 캘린더에 넣은 일정은 그대로예요.', { ok: '연결 끊기', danger: true })) { await logout({ revoke: true }); cals = null; toast('연결을 끊었어요'); draw(); } return; }
    const sw = e.target.closest('[data-sw]');
    if (sw) {
      const id = sw.dataset.sw;
      if (id === 'cal') { store.set({ cal: { ...S().cal, on: !S().cal.on } }); draw(); }
      if (id === 'push') {
        if (S().notify.on) { store.set({ notify: { ...S().notify, on: false } }); draw(); return; }
        const r = await pushAsk();
        if (r === 'granted') { store.set({ notify: { ...S().notify, on: true } }); toast('알림을 켰어요'); pushDue(); } else toast(r === 'denied' ? '브라우저에서 알림이 차단되어 있어요' : '알림을 켜지 못했어요');
        draw();
      }
      return;
    }
    const ch = e.target.closest('[data-i]');
    if (ch) { const k = ch.dataset.i, v = ch.dataset.v, I = S().interests, arr = I[k]; store.set({ interests: { ...I, [k]: arr.includes(v) ? arr.filter((x) => x !== v) : [...arr, v] } }); draw(); return; }
    if (e.target.closest('[data-up]')) { busy = '담은 일정을 구글 캘린더로 보내는 중…'; draw(); try { const n = await syncUp(); toast(n ? `${n}건을 구글 캘린더에 넣었어요` : '새로 보낼 일정이 없어요'); } catch (x) { toast(x.message || '보내지 못했어요', 4500); } busy = ''; draw(); return; }
    if (e.target.closest('[data-down]')) { busy = '구글 캘린더에서 담은 행사를 찾는 중…'; draw(); try { const n = await syncDown(); toast(n ? `${n}건을 가져왔어요` : '새로 가져올 행사가 없어요'); } catch (x) { toast(x.message || '가져오지 못했어요', 4500); } busy = ''; draw(); return; }
    if (e.target.closest('[data-test]')) { try { const c = await G.calendars(true); cals = c; toast(`연결됐어요 · 캘린더 ${c.length}개`); } catch (x) { toast(x.message || '확인하지 못했어요', 4500); } draw(); loadMe(); return; }
    if (e.target.closest('[data-reset]')) { if (await ask('기록을 모두 지울까요?', '담은 행사 · 관심 · 메모 · 목표 · 관심 분야가 이 기기에서 지워져요.', { ok: '모두 지우기', danger: true })) { store.reset(); toast('지웠어요'); draw(); } }
  });
  root.addEventListener('change', (e) => {
    if (e.target.matches('[data-remind]')) { store.set({ cal: { ...S().cal, remind: +e.target.value } }); toast('기본 알림을 바꿨어요', 1500); return; }
    if (e.target.matches('[data-cal]')) {
      const primary = (cals || []).find((c) => c.primary), id = e.target.dataset.cal;
      let show = S().cal.show.length ? S().cal.show.slice() : primary ? [primary.id] : [];
      show = e.target.checked ? [...new Set([...show, id])] : show.filter((x) => x !== id);
      store.set({ cal: { ...S().cal, show } }); toast('달력에 함께 볼 캘린더를 바꿨어요', 1500);
    }
  });
}
