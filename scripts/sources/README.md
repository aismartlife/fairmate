# 수집 원천 (scripts/sources/*.mjs)

파일 하나가 원천 하나. 기본 내보내기:

```js
export default {
  id: 'coex',                 // 소문자·숫자·하이픈, 파일 이름과 같게
  label: '코엑스',             // 화면에 보이는 출처 이름
  group: 'venue',             // venue(전시장·컨벤션) | portal(포털·협회) | api(공공 API) | academic(학술) | festival(축제·지역)
  home: 'https://…',          // 출처 대표 주소(출처 목록·원문 링크 대체)
  needsKey: 'DATA_SERVICE_KEY', // (선택) 환경 변수 키가 없으면 건너뛴다 — 오류가 아니다
  //                            공공데이터는 키 대신 공개 묶음을 읽는다: `lib/publicdata.mjs` readTable(표 이름, {keys})
  async collect({ get, getJson, today, env, log }) { return rows },
}
```

`rows` 는 배열, 한 줄:

| 칸 | 설명 |
|---|---|
| `sid` | 원천 안에서 같은 행사를 가리키는 값(상세 번호 등). 없으면 만들지 않고 비운다(빌더가 제목+시작일로 만든다) |
| `title` | 행사 이름(필수) |
| `start` · `end` | `YYYY-MM-DD`(필수, 한국 날짜). 하루면 같게 |
| `venue` · `addr` · `region` | 장소 이름 · 주소 · 시도(서울·부산…, 모르면 비움 — 빌더가 주소 · 장소에서 채운다) |
| `url` | 그 행사의 원문 상세 주소(없으면 목록 주소). **반드시 원문으로 잇는다** |
| `image` | 대표 그림 **주소만**(파일을 가져오지 않는다), 없으면 비움 |
| `summary` | 한 줄 사실 소개(100자 이내, 원문 문장을 길게 베끼지 않는다), 없으면 비움 |
| `host` | 주최 · 주관 |
| `category` | 원천이 붙인 분류 글(예: '전시회', '컨벤션', '식음료') — 유형 분류의 힌트. '공모전'·'대외활동' 으로 시작하면 공모전·대회로 분류한다 |
| `lat` · `lng` | 좌표(숫자), 모르면 비움 |
| `online` | 온라인 · 하이브리드면 true |

규칙: 요청 간격을 지킨다(`lib/http.mjs` 의 `get` 은 호스트별 0.9초 간격, 일반 크롬 브라우저 UA). 소개 글 · 그림 파일을 통째로 가져오지 않는다. 지어내지 않는다 — 읽지 못한 칸은 비운다.
날짜를 못 읽은 줄은 버린다. 한 원천이 실패해도 다른 원천은 계속된다(`collect.mjs` 가 격리). 모든 원천은 `node scripts/collect.mjs --only <id>` 로 따로 돌려 확인한다.
