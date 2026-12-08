import { $, $$, esc, icon, toast } from './ui.js';
import { DB, store, today, addDays, diff, fmtDate, md, status, dday } from './data.js';
import { evCard, bindCards } from './parts.js';

const MODES = {
  visit: { name: '관람 준비', desc: '관람객으로 가요', tl: [[-14, '일정 · 사전 등록 확인', '공식 안내에서 운영 시간, 사전 등록 여부를 확인해요'], [-7, '볼 곳 · 들을 세션 고르기', '배치도와 프로그램 표를 보고 우선순위를 정해요'], [-1, '교통 · 짐 챙기기', '대중교통과 혼잡 시간을 확인하고 짐을 챙겨요'], [0, '행사 당일', '체크리스트를 보며 둘러봐요'], [3, '받은 자료 · 명함 정리', '연락할 곳을 추려 답장해요']],
    items: ['공식 안내에서 기간 · 운영 시간 · 휴관일 확인', '사전 등록이 필요한지 확인하고 등록', '교통편 확인 (대중교통 우선, 혼잡 시간 피하기)', '볼 부스 · 들을 세션을 3~5개로 추려 두기', '명함 · 신분 확인 수단 챙기기 (업계 행사)', '편한 신발 · 보조 배터리 · 가벼운 가방', '현장 체험 · 상담 예약이 있으면 시간 잡기', '동행이 있으면 일정과 만날 곳 공유', '찍은 사진 · 받은 자료 정리하고 연락할 곳에 답장'] },
  booth: { name: '부스 참가 준비', desc: '참가기업으로 부스를 운영해요', tl: [[-90, '참가 신청 · 부스 확인', '신청 마감과 부스 위치 · 규격 안내를 확인해요'], [-60, '부스 디자인 · 물류 계획', '설치 · 철수 시간과 반입 규정을 확인해요'], [-30, '홍보 · 바이어 초대', '초청장 · 사전 상담 일정을 보내요'], [-14, '인력 · 물품 확정', '운영 시간표와 비품 목록을 확정해요'], [-3, '설치 점검', '전기 · 진열 · 안내물을 점검해요'], [0, '운영', '상담 기록을 그날 안에 정리해요'], [7, '후속 연락', '상담한 곳에 감사 인사와 다음 단계를 보내요]']],
    items: ['참가 신청 · 부스 배정 · 규격 확인', '이번 행사의 목표(상담 · 문의 건수 등) 정하기', '부스 설치 · 철수 일정 · 반입 규정 확인', '전시품 · 샘플 물류(운송 · 보관) 계획', '카탈로그 · 명함 · 연락처 QR 준비', '운영 인력 시간표와 역할 나누기', '사전 홍보: 바이어 · 기존 고객 초대', '현장 상담 기록 방법 정하기 (양식 · 앱)', '안전 · 전기 · 보험 규정 확인', '철수 후 상담 건 후속 연락 일정 잡기'] },
  talk: { name: '학술·발표 준비', desc: '발표자나 참가자로 가요', tl: [[-120, '초록 제출 마감 확인', '학회마다 달라요. 공지의 마감일이 우선이에요'], [-60, '발표 자료 초안', '발표 형식(구두 · 포스터) 규격을 확인해요'], [-21, '리허설', '시간을 재고 예상 질문을 정리해요'], [-7, '최종본 · 출장 준비', '제출 형식과 숙박 · 이동을 확정해요'], [0, '발표 · 참석', '세션 시간표를 확인해요'], [7, '자료 공유 · 후속 교류', '질문 · 인사를 이어가요']],
    items: ['행사 공지에서 초록 · 논문 제출 마감 확인', '발표 형식 (구두 · 포스터 · 라이트닝) 확인', '참가 등록 · 소속 · 연락처 정보 확인', '발표 자료 제작 · 형식 · 글자 크기 점검', '리허설 (시간 재기) · 예상 질문 정리', '이동 · 숙박 · 일정 확인', '듣고 싶은 세션 표시, 인맥 교류 목표 정하기', '발표 후 자료 공유 · 감사 인사'] },
};

export function plan(root, q) {
  const saved = store.get().saved.map((id) => DB.byId.get(id)).filter(Boolean).sort((a, b) => a.start.localeCompare(b.start));
  let eid = q.get('e') || (saved.find((e) => e.end >= today()) || saved[0] || {}).id || '';
  let mode = q.get('m') || 'visit';
  const draw = () => {
    const ev = DB.byId.get(eid), M = MODES[mode];
    const key = `${mode}:${eid || 'general'}`;
    const checks = store.get().checks[key] || [];
    const pct = Math.round((checks.length / M.items.length) * 100);
    const opts = [...new Map([...saved, ...(ev && !saved.includes(ev) ? [ev] : [])].map((e) => [e.id, e])).values()];
    root.innerHTML = `<h1>준비 계획</h1><p class="lead">가는 목적에 맞춰 할 일과 권장 일정을 만들어 드려요. 체크는 이 기기에 저장돼요.</p>
    <div class="chips">${Object.entries(MODES).map(([id, m]) => `<button class="chip${mode === id ? ' on' : ''}" data-mode="${id}">${esc(m.name)}</button>`).join('')}</div>
    <div class="card" style="margin:8px 0">
     <label class="small muted" for="ev">준비할 행사</label>
     <select class="inp" id="ev"><option value="">행사를 정하지 않고 일반 체크리스트만</option>${opts.map((e) => `<option value="${e.id}"${e.id === eid ? ' selected' : ''}>${esc(`${md(e.start)} ${e.title}`)}</option>`).join('')}</select>
     ${ev ? `<div class="list" style="margin-top:10px">${evCard(ev)}</div>` : `<p class="note">내 일정에 행사를 담으면 여기서 고를 수 있어요. <a href="#/explore">행사 찾기</a></p>`}</div>
    <div class="sec"><div class="hd"><h2>${esc(M.desc)}</h2><span class="muted small" style="margin-left:auto">${checks.length}/${M.items.length}</span></div><div class="prog" aria-label="준비 진행"><i style="width:${pct}%"></i></div>
     <div style="margin-top:12px">${M.items.map((t, i) => `<button class="chk${checks.includes(i) ? ' on' : ''}" data-i="${i}" aria-pressed="${checks.includes(i)}"><span class="bx">${icon('check')}</span><span class="t">${esc(t)}</span></button>`).join('')}</div>
     ${checks.length ? '<button class="btn sm" data-reset>체크 모두 해제</button>' : ''}</div>
    <div class="sec"><div class="hd"><h2>권장 일정</h2></div>
     ${ev ? `<div class="tl">${M.tl.map(([d, t, s]) => { const day = addDays(ev.start, d); const past = day < today(); return `<div class="it${past ? ' past' : ''}"><b>${esc(fmtDate(day))}</b> <span class="tag ${past ? 'end' : 'up'}">${d === 0 ? '행사 시작' : d < 0 ? `D${d}` : `D+${d}`}</span><div>${esc(t)}</div><div class="muted small">${esc(s)}</div></div>`; }).join('')}</div>${ev.start < today() && ev.end >= today() ? '' : ''}` : `<div class="tl">${M.tl.map(([d, t, s]) => `<div class="it"><b>${d === 0 ? '행사 당일' : d < 0 ? `${-d}일 전` : `${d}일 뒤`}</b><div>${esc(t)}</div><div class="muted small">${esc(s)}</div></div>`).join('')}</div>`}
     <p class="note">권장 일정은 일반적인 기준이에요. 신청 · 제출 마감은 행사마다 달라서 공식 공지가 우선이에요.</p></div>`;
  };
  draw();
  bindCards(root);
  root.addEventListener('click', (e) => {
    const m = e.target.closest('[data-mode]'), c = e.target.closest('[data-i]');
    if (m) { mode = m.dataset.mode; draw(); }
    else if (c) { const key = `${mode}:${eid || 'general'}`, all = store.get().checks, cur = all[key] || [], i = +c.dataset.i; store.set({ checks: { ...all, [key]: cur.includes(i) ? cur.filter((x) => x !== i) : [...cur, i] } }); draw(); }
    else if (e.target.closest('[data-reset]')) { const key = `${mode}:${eid || 'general'}`; store.set({ checks: { ...store.get().checks, [key]: [] } }); draw(); }
  });
  root.addEventListener('change', (e) => { if (e.target.id === 'ev') { eid = e.target.value; draw(); } });
}
