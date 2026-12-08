// 분류 — public/data/taxonomy.json 하나가 형식 · 분야 · 대상의 정본이다(화면도 같은 파일을 읽는다).
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../..');
export const TAX = JSON.parse(fs.readFileSync(path.join(ROOT, 'public/data/taxonomy.json'), 'utf8'));
const FORM = TAX.forms.map((f) => ({ ...f, re: new RegExp(f.kw, 'i') }));
const TOPIC = TAX.topics.map((t) => ({ ...t, re: new RegExp(t.kw, 'i') }));

const REGION = [['서울', /서울/], ['경기', /경기|수원|고양|성남|용인|안양|부천|화성|안산|파주|김포|이천|평택|광명|하남|의왕|과천|양주|여주|가평|포천|구리|오산|시흥/], ['인천', /인천|송도|영종/], ['부산', /부산|벡스코|해운대|기장/], ['대구', /대구|엑스코/], ['광주', /광주/], ['대전', /대전|유성/], ['울산', /울산/], ['세종', /세종/], ['강원', /강원|춘천|강릉|속초|원주|평창|정선|태백|동해|삼척|홍천|양양|횡성/], ['충북', /충북|충청북|청주|충주|제천|진천|음성|괴산|단양|보은|옥천|영동/], ['충남', /충남|충청남|천안|아산|공주|보령|서산|논산|당진|부여|금산|예산|태안|홍성|서천|청양/], ['전북', /전북|전라북|전주|군산|익산|정읍|남원|김제|완주|고창|부안|순창|무주|진안|임실|장수/], ['전남', /전남|전라남|목포|여수|순천|나주|광양|담양|보성|해남|영암|무안|강진|완도|장성|함평|영광|구례|곡성|고흥|화순|신안|진도/], ['경북', /경북|경상북|포항|경주|구미|안동|김천|영주|영천|상주|문경|경산|의성|청송|영양|영덕|청도|고령|성주|칠곡|예천|봉화|울진|울릉/], ['경남', /경남|경상남|창원|진주|통영|사천|김해|밀양|거제|양산|의령|함안|창녕|고성|남해|하동|산청|함양|거창|합천/], ['제주', /제주|서귀포/]];

export function regionOf(...texts) {
  const t = texts.filter(Boolean).join(' ');
  // 주소의 앞부분(시도)을 먼저 본다
  const head = (texts[0] || '').slice(0, 12);
  for (const [name, re] of REGION) if (re.test(head)) return name;
  for (const [name, re] of REGION) if (re.test(t)) return name;
  return '';
}

// 전시장 일정표의 잡음(행사가 아닌 줄)
const NOISE = /휴관|정기\s*점검|시설\s*점검|공사|대관\s*불가|철거만|설치만|임시\s*휴무|리허설$|준비\s*기간|^\s*\(?비공개\)?\s*$/;
// 대관으로 잡힌 사내·기관 내부 모임(일반에 열린 행사가 아님) — 행사다운 낱말이 함께 있으면 남긴다
const INTERNAL = /워크숍|정기\s*총회|임시\s*총회|사장단|대리점|의정보고|성과\s*공유|수립|최종\s*평가|실무자|협의회|예결산|연수|사내|간담회|설명회|면접|발대식|출정식|시상식|입학식|졸업식|수주회|지점\s*회의|정기\s*회의|검토\s*회의|보고회|역량\s*강화|^.{0,30}교육$/;
const OPEN = /박람회|엑스포|페어|전시|학술|컨퍼런스|콘퍼런스|포럼|심포지엄|세미나|쇼\b|페스티벌|축제|마켓|summit|forum|expo|fair/i;
export const isNoise = (title) => NOISE.test(title || '') || (INTERNAL.test(title || '') && !OPEN.test(title || ''));

export function classify(r) {
  const title = r.title || '';
  const text = `${title} ${r.category || ''} ${r.summary || ''} ${r.host || ''}`;
  // 형식: 제목에 낱말이 있으면 그것을, 없으면 원천이 붙인 분류와 장소(전시장이면 전시회)로
  let form = '';
  if (/^(공모전|대외활동|경진대회)/.test(r.category || '')) form = 'contest';   // 공모전 포털이 붙인 분류가 우선
  if (!form) for (const f of FORM) if (f.re.test(title)) { form = f.id; break; }
  if (!form) for (const f of FORM) if (f.re.test(r.category || '')) { form = f.id; break; }
  if (!form) {
    if (/지역 ?축제|축제·행사/.test(r.category || '')) form = 'festival';
    else if (/전시|컨벤션|센터|엑스코|벡스코|코엑스|킨텍스|세텍/.test(`${r.venue} ${r.category}`)) form = 'exhibition';
    else form = 'exhibition';
  }
  // 분야: 점수가 높은 것부터 최대 3개
  const topicText = form === 'contest' ? `${title} ${r.host || ''}` : text;   // 공모전의 분야 나열(기타·예체능…)은 분야 점수에 섞지 않는다
  const scored = TOPIC.filter((t) => t.id !== 'etc').map((t) => { const m = topicText.match(new RegExp(t.re.source, 'gi')); return [t.id, m ? m.length + (t.re.test(title) ? 2 : 0) : 0]; }).filter(([, s]) => s > 0).sort((a, b) => b[1] - a[1]).slice(0, 3).map(([id]) => id);
  const topics = scored.length ? scored : [form === 'festival' ? 'local' : 'etc'];
  // 대상
  const fm = FORM.find((f) => f.id === form);
  let audience = fm ? fm.aud : 'mixed';
  if (/B2B|바이어|상담회|산업|무역|수출|국제.*(전시|박람)/i.test(text) && form !== 'festival' && form !== 'market') audience = audience === 'b2c' ? 'mixed' : 'b2b';
  if (/페어|소비자|체험|가족|어린이|키즈|웨딩|베이비|리빙|펫/.test(title) && audience === 'b2b') audience = 'mixed';
  return { form, topics, audience };
}
