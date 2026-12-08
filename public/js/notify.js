// 알림 — 서버 없이 이 기기에서 계산한다: 곧 시작 · 마감 임박 · 관심 분야 신규 행사 · 자료 갱신. 브라우저 알림은 사용자가 허락했을 때만, 앱을 열었을 때 보낸다.
import { DB, store, today, diff, mineOf, alarmOf, fmtDate, status } from './data.js';
import { me } from './account.js';

/** 알림 목록 [{id, kind, icon, title, text, href, at}] — 새로 생긴 순 */
export function notes() {
  const t = today(), S = store.get(), out = [];
  for (const [id, v] of Object.entries(S.mine)) {
    if (v.st !== 'going') continue;
    const e = DB.byId.get(id); if (!e || e.end < t) continue;
    const days = diff(t, e.start), al = alarmOf(id);
    if (e.start > t && al > 0 && days <= Math.max(al, 1)) out.push({ id: `st:${id}:${e.start}`, kind: '행사 시작', icon: 'bell', title: e.title, text: days === 0 ? '오늘 시작해요' : `${days}일 뒤 ${fmtDate(e.start)} 시작해요`, href: `#/e/${id}`, w: 3 });
    else if (e.start <= t && diff(t, e.end) <= 2) out.push({ id: `en:${id}:${e.end}`, kind: '마감 임박', icon: 'clock', title: e.title, text: e.end === t ? '오늘까지예요' : `${diff(t, e.end)}일 뒤 ${fmtDate(e.end)}에 끝나요`, href: `#/e/${id}`, w: 4 });
  }
  for (const p of S.personal) { const d = diff(t, p.start); if (d >= 0 && d <= 1) out.push({ id: `pe:${p.id}:${p.start}`, kind: '일정', icon: 'cal', title: p.title, text: `${d === 0 ? '오늘' : '내일'}${p.time ? ` ${p.time.split('-')[0]}` : ''}`, href: '#/mine', w: 3 }); }
  const I = S.interests, has = I.topics.length + I.forms.length + I.regions.length > 0;
  if (has) {
    const known = new Set(S.known || []);
    const fresh = DB.events.filter((e) => e.end >= t && !known.has(e.id) && (e.topics.some((x) => I.topics.includes(x)) || I.forms.includes(e.form) || I.regions.includes(e.region)));
    if (fresh.length && known.size) out.push({ id: `new:${DB.updated.slice(0, 10)}:${fresh.length}`, kind: '신규 행사', icon: 'star', title: `관심 분야에 새 행사 ${fresh.length}건`, text: fresh.slice(0, 2).map((e) => e.title).join(' · '), href: '#/explore?new=1', w: 2 });
  }
  if (S.upd && DB.updated && S.upd !== DB.updated) out.push({ id: `upd:${DB.updated}`, kind: '서비스', icon: 'info', title: '행사 자료가 새로 갱신됐어요', text: `${DB.events.length}건 · ${DB.updated.slice(0, 10)} 기준`, href: '#/explore', w: 1 });
  return out.sort((a, b) => b.w - a.w);
}
export const unread = () => { const r = new Set(store.get().notify.read); return notes().filter((n) => !r.has(n.id)); };
export function markRead(ids) { const n = store.get().notify; store.set({ notify: { ...n, read: [...new Set([...n.read, ...ids])].slice(-200) } }); }
/** 앱을 열 때 한 번 — 아는 행사 · 자료 갱신 시각을 맞춰 둔다(처음엔 조용히) */
export function settle() { const S = store.get(); const ids = DB.events.map((e) => e.id); if (!S.known || !S.known.length) store.set({ known: ids, upd: DB.updated }); }
export function acknowledgeNew() { store.set({ known: DB.events.map((e) => e.id), upd: DB.updated }); }

export const pushSupport = () => 'Notification' in window;
export async function pushAsk() { if (!pushSupport()) return 'unsupported'; if (Notification.permission === 'granted') return 'granted'; return Notification.requestPermission(); }
/** 허락했고 켜져 있으면, 오늘 아직 안 보낸 알림을 보낸다 */
export async function pushDue() {
  if (!pushSupport() || Notification.permission !== 'granted' || !store.get().notify.on) return 0;
  const S = store.get(), sent = { ...(S.notify.sent || {}) }, t = today();
  let n = 0;
  for (const x of notes().filter((y) => y.w >= 3)) {
    if (sent[x.id] === t) continue;
    try {
      const reg = navigator.serviceWorker && (await navigator.serviceWorker.getRegistration());
      const opt = { body: x.text, tag: x.id, icon: '/icons/icon-192.png', data: { href: x.href } };
      if (reg) await reg.showNotification(`${x.kind} · ${x.title}`, opt); else new Notification(`${x.kind} · ${x.title}`, opt);
      sent[x.id] = t; n++;
    } catch { /* 보낼 수 없는 환경 */ }
  }
  for (const k of Object.keys(sent)) if (sent[k] < t) delete sent[k];
  store.set({ notify: { ...store.get().notify, sent } });
  return n;
}
