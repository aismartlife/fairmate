#!/usr/bin/env python3
"""화면 검사 — 날마다 받는 AI 결과(같은 행사 합치기 · 일정 확인 · 눈여겨볼 행사 · 읽을거리)가 화면에 제대로 실리는지.

엔진의 결과 주소를 가로채 시험용 결과(계약 ②의 모양 — pages.kr 저장소 workers/STRUCTURE.md "매일 만들기")를 준다. 결과는 이 파일이
지금의 자료(public/data/events.json · public/ai-material.json)에서 만들고, 배포본에는 들어가지 않는다.

  npx wrangler pages dev --port 8797     # 다른 터미널
  python3 scripts/tests/ui-daily.py http://127.0.0.1:8797
"""
import json
import sys
from datetime import datetime, timedelta, timezone
from pathlib import Path

from playwright.sync_api import sync_playwright

BASE = (sys.argv[1] if len(sys.argv) > 1 else "http://127.0.0.1:8797").rstrip("/")
ROOT = Path(__file__).resolve().parents[2]
COPY = "https://data.pages.kr/data/daily/fair.json"
LIVE = "https://sla.pages.kr/ai/fair.json"
KST = timezone(timedelta(hours=9))
today = datetime.now(KST).strftime("%Y-%m-%d")

events = json.loads((ROOT / "public/data/events.json").read_text())["events"]
material = json.loads((ROOT / "public/ai-material.json").read_text())
by_id = {e["id"]: e for e in events}


def rich(e):
    return len(e["srcs"]) * 3 + (2 if e.get("image") else 0) + (2 if e.get("venue") else 0) + (2 if e.get("summary") else 0) + (1 if e.get("addr") else 0) + (1 if e.get("host") else 0) + (1 if e.get("lat") else 0)


# 같은 행사로 판정할 짝 하나 · 아니라고 할 짝 하나 · 일정이 잘못이라고 할 행사 하나 · 고를 행사 넷
pair = material["cases"]["same"][0]["id"]
a, b = (by_id[x] for x in pair.split("~"))
keep, drop = (a, b) if (rich(a) > rich(b) or (rich(a) == rich(b) and a["id"] < b["id"])) else (b, a)
other = material["cases"]["same"][1]["id"]
used = set(pair.split("~")) | set(other.split("~"))
soon = [x for x in material["items"] if x["g"] == "soon" and x["id"] not in used and by_id[x["id"]]["end"] >= today and by_id[x["id"]]["form"] != "contest" and (datetime.strptime(by_id[x["id"]]["end"], "%Y-%m-%d") - datetime.strptime(by_id[x["id"]]["start"], "%Y-%m-%d")).days <= 45]
wrong = soon[0]["id"]
picks = [x["id"] for x in soon[1:5]]
first = by_id[picks[0]]
# 고른 첫 행사가 열리는 날 가운데 오늘 뒤의 하루 — 달력 칸의 차례를 본다
day = max(first["start"], today)

ART = "f-" + today.replace("-", "") + "-guide"


def result(at=None, title="사전 등록 확인 순서"):
    return {
        "v": 1, "site": "fair", "at": at or datetime.now(timezone.utc).isoformat(), "note": "AI 가 정리했어요. 일정과 장소는 공식 안내에서 꼭 다시 확인하세요.",
        "items": [
            {"id": "f-" + today.replace("-", "") + "-picks", "day": today, "kind": "picks", "type": "picks", "label": "눈여겨볼 행사", "title": "눈여겨볼 행사",
             "list": [{"id": i, "t": by_id[i]["title"], "u": "/e/" + i, "why": "까닭 %d번 <b>굵게</b>" % (n + 1)} for n, i in enumerate(picks)] + [{"id": "nope", "t": "없는 행사", "u": "/e/nope", "why": "x"}]},
            {"id": ART, "day": today, "kind": "guide", "label": "준비 길잡이", "type": "article", "title": title, "lead": "머리글 <img src=x onerror=\"window.__x=1\">",
             "sections": [{"h": "먼저 볼 것", "p": "공식 안내에서 기간과 운영 시간을 확인해요. " * 6}, {"h": "가기 전날", "p": "동선을 미리 그려 둬요."}, {"h": "<script>window.__x=2</script>", "p": "끝"}],
             "tips": ["요령 하나", "요령 둘"],
             "refs": [{"t": "박람회·페어 일정", "u": "/#/explore?f=fair"}, {"t": "행사 하나", "u": "/e/" + picks[1]}, {"t": "바깥 주소", "u": "https://evil.example/"}, {"t": "바깥 주소 둘", "u": "//evil.example/"}]},
            {"id": "f-old-intro", "day": "2026-12-01", "kind": "intro", "label": "행사 알아보기", "type": "article", "title": "박람회와 전시회는 무엇이 다를까", "lead": "",
             "sections": [{"h": "", "p": "형식마다 보는 법이 달라요."}, {"h": "찾는 방법", "p": "찾기에서 형식을 골라요."}], "tips": [], "refs": []},
        ],
        "verdicts": {"same": {pair: {"yes": True, "why": "같은 행사", "day": today}, other: {"yes": False, "why": "다른 행사", "day": today}},
                     "dates": {wrong: {"yes": True, "why": "제목과 일정이 어긋나요 <i>기울임</i>", "day": today}}},
    }


fails, done = [], 0


def ok(cond, name):
    global done
    done += 1
    if not cond:
        fails.append(name)
    print(("  ✓ " if cond else "  ✗ ") + name)


def fresh(browser, w, h, copy, live):
    """새 창 — copy · live: 가로챈 두 주소가 줄 것(None 이면 404)"""
    ctx = browser.new_context(viewport={"width": w, "height": h}, service_workers="block")
    page = ctx.new_page()
    errs = []
    page.on("pageerror", lambda e: errs.append(str(e)))
    page.route("**/*", lambda r: r.abort() if any(x in r.request.url for x in ("web-log.pages.dev", "googlesyndication", "doubleclick", "data.pages.kr/data/fairmate")) else r.continue_())
    for url, body in ((COPY, copy), (LIVE, live)):
        page.route(url + "*", (lambda b: lambda r: r.fulfill(status=200, content_type="application/json", headers={"access-control-allow-origin": "*"}, body=json.dumps(b)) if b is not None else r.fulfill(status=404, body="not found"))(body))
    return ctx, page, errs


def home(page, path="/"):
    page.goto(BASE + path)
    page.wait_for_selector("#hero")
    page.wait_for_timeout(300)


with sync_playwright() as pw:
    br = pw.chromium.launch()

    print("결과가 있을 때 (1280×800)")
    ctx, page, errs = fresh(br, 1280, 800, result(), None)
    home(page)
    ok(page.is_visible("#aipicks") and page.locator("#aipicks .pc").count() == len(picks), "홈에 눈여겨볼 행사가 고른 수만큼 보인다(없는 행사는 빠진다)")
    ok(page.eval_on_selector_all("#aipicks .pc", "els => els.map(e => e.dataset.ev)") == picks, "고른 차례 그대로다")
    ok(page.inner_text("#aipicks .pc >> nth=0 >> .why") == "까닭 1번 <b>굵게</b>", "까닭 한 줄이 글자 그대로 들어간다(HTML 로 넣지 않는다)")
    ok("공식 안내" in page.inner_text("#aipicks .note"), "안내 한 줄(note)이 함께 보인다")
    ok(page.is_visible("#airead") and page.inner_text("#airead [data-t]") == "사전 등록 확인 순서", "홈에 새 읽을거리 한 편이 보인다")
    state = page.evaluate("async ([drop, keep, wrong]) => { const { DB } = await import('/js/data.js'); return { gone: !DB.events.some(e => e.id === drop), alias: DB.byId.get(drop).id === keep, srcs: DB.byId.get(keep).srcs.length, chk: DB.byId.get(wrong).chk } }", [drop["id"], keep["id"], wrong])
    ok(state["gone"] and state["alias"], "같은 행사로 판정된 짝은 하나만 남고 옛 id 는 남은 행사로 이어진다")
    ok(state["srcs"] >= min(4, len({s["url"] for s in keep["srcs"] + drop["srcs"]})), "남은 행사에 두 쪽의 출처가 모인다")
    ok(state["chk"] == "ai", "일정이 잘못으로 판정된 행사에 확인 표시가 붙는다")
    ok(page.evaluate("() => window.__x") is None and page.locator("#airead img, #airead script").count() == 0, "글의 태그는 실행되지 않는다")

    home(page, "/e/" + drop["id"])
    page.wait_for_selector(".ov .win")
    ok(keep["title"][:12] in page.inner_text(".ov .win h2"), "사라진 id 의 행사 주소는 남은 행사를 연다")
    page.keyboard.press("Escape")
    home(page, "/e/" + wrong)
    page.wait_for_selector(".ov .notice.chk")
    ok(page.inner_text(".ov [data-chk]") == "제목과 일정이 어긋나요 <i>기울임</i>", "행사 창에 다시 확인하라는 안내와 까닭이 글자 그대로 보인다")
    page.keyboard.press("Escape")

    print("글 열기 · 뒤로 가기")
    home(page)
    page.click("#airead [data-read]")
    page.wait_for_selector(".ov .art")
    ok("?d=" + ART in page.url and page.inner_text(".ov .wh h3") == "사전 등록 확인 순서", "글이 창으로 열리고 주소가 그 글을 가리킨다")
    ok(page.title().startswith("사전 등록 확인 순서") and page.get_attribute('link[rel="canonical"]', "href") == "https://fair.pages.kr/?d=" + ART, "제목 · 대표 주소도 그 글이다")
    ok(page.locator(".ov .art h3").count() == 4 and page.locator(".ov .art .tips li").count() == 2, "소제목 단락 · 요령이 보인다")
    ok(page.eval_on_selector_all(".ov .art a.chip", "els => els.map(e => e.getAttribute('href'))") == ["/#/explore?f=fair", "/e/" + picks[1]], "이어서 보기는 사이트 안의 길만 링크로 쓴다")
    ok(page.evaluate("() => window.__x") is None and page.locator(".ov .art img, .ov .art script").count() == 0, "글 창에서도 태그는 실행되지 않는다")
    page.go_back()
    page.wait_for_timeout(300)
    ok(page.locator(".ov").count() == 0 and page.url.rstrip("/") == BASE and page.is_visible("#airead"), "뒤로 가기는 창부터 닫고 홈에 그대로 있다")
    ok(page.get_attribute('link[rel="canonical"]', "href") == "https://fair.pages.kr/", "닫으면 대표 주소가 돌아온다")
    page.click("#airead [data-read]")
    page.wait_for_selector(".ov .art")
    page.click(".ov .art a.chip >> nth=0")
    page.wait_for_selector("h1:has-text('행사 찾기')")
    ok(page.locator(".ov").count() == 0 and "#/explore?f=fair" in page.url and "?d=" not in page.url, "이어서 보기를 누르면 창이 닫히고 그 화면으로 간다")

    home(page, "/?d=" + ART)
    page.wait_for_selector(".ov .art")
    ok(page.inner_text(".ov .wh h3") == "사전 등록 확인 순서", "글 주소로 바로 들어오면 그 글이 열린다")
    page.keyboard.press("Escape")
    page.wait_for_timeout(300)
    ok(page.locator(".ov").count() == 0 and page.url.rstrip("/") == BASE, "닫으면 첫 화면 주소로 돌아온다")
    home(page, "/?d=no-such-article")
    ok(page.locator(".ov").count() == 0 and page.is_visible("#hero"), "없는 글 주소는 첫 화면만 보인다")

    print("가이드 · 달력")
    page.goto(BASE + "/#/guide?tab=read")
    page.wait_for_selector("#dlist .card.rd")
    ok(page.locator("#dlist .card.rd").count() == 2 and page.locator("#dlist").evaluate("el => el.previousElementSibling !== null"), "가이드의 읽을거리 아래에 AI 글이 모여 있다(손으로 쓴 글이 먼저)")
    page.click("#dlist .card.rd >> nth=1")
    page.wait_for_selector(".ov .art")
    ok("?d=f-old-intro" in page.url and "#/guide" in page.url, "모아 보는 쪽에서 연 글도 주소가 그 글이다")
    page.go_back()
    page.wait_for_timeout(300)
    ok(page.locator(".ov").count() == 0 and page.locator("#dlist .card.rd").count() == 2, "뒤로 가면 창만 닫히고 목록은 그대로다")
    page.goto(BASE + "/#/calendar?d=" + day)
    page.wait_for_selector(".dayp")
    cards = page.eval_on_selector_all(".dayp .pc", "els => els.map(e => e.dataset.ev)")
    mine = [i for i in picks if by_id[i]["start"] <= day <= by_id[i]["end"]]
    ok(cards[: len(mine)] == mine, "달력의 그날 목록은 고른 행사가 고른 차례로 먼저 온다")
    ok(page.inner_text(".dayp .pc >> nth=0 >> .why").startswith("까닭 1번"), "달력의 그날 목록에도 고른 까닭이 보인다")
    ok(not errs, "화면 오류 없음 " + "; ".join(errs)[:200])
    ctx.close()

    print("결과가 없을 때")
    ctx, page, errs = fresh(br, 1280, 800, None, None)
    home(page)
    ok(page.is_hidden("#aipicks") and page.is_hidden("#airead") and page.inner_html("#aipicks") == "", "홈의 두 자리가 숨는다(빈 틀 없음)")
    ok(page.locator(".tag.chk").count() == 0, "확인 표시는 빌드가 단 것만(이 자료에는 없음)" if not any(e.get("chk") for e in events) else "확인 표시")
    page.goto(BASE + "/#/guide?tab=read")
    page.wait_for_selector("#dlist", state="attached")
    ok(page.inner_html("#dlist") == "" and page.locator("[data-a-open]").count() >= 6, "가이드에는 손으로 쓴 글만 보인다")
    home(page, "/?d=" + ART)
    ok(page.locator(".ov").count() == 0 and not errs, "글 주소로 와도 첫 화면만 보이고 오류가 없다")
    ctx.close()

    print("사본이 오래됐을 때는 슬라 것")
    old = (datetime.now(timezone.utc) - timedelta(hours=60)).isoformat()
    ctx, page, errs = fresh(br, 1280, 800, result(old, "오래된 사본의 글"), result(None, "슬라에서 받은 글"))
    home(page)
    ok(page.inner_text("#airead [data-t]") == "슬라에서 받은 글", "36시간보다 오래된 사본 대신 슬라의 결과를 쓴다")
    ctx.close()
    ctx, page, errs = fresh(br, 1280, 800, result(old, "오래된 사본의 글"), None)
    home(page)
    ok(page.inner_text("#airead [data-t]") == "오래된 사본의 글", "슬라가 답하지 않으면 오래된 사본의 글은 그대로 보인다")
    ctx.close()

    print("결과가 늦게 올 때")
    ctx, page, errs = fresh(br, 1280, 800, None, None)
    held = []   # 답을 쥐고 있다가, 화면이 기다리기를 그치고(2.5초) 먼저 그려진 뒤에 준다
    page.route(COPY + "*", lambda r: held.append(r))
    page.goto(BASE + "/?d=" + ART)
    page.wait_for_selector("#hero")
    ok(page.is_hidden("#airead") and page.locator(".ov").count() == 0, "기다리다 먼저 그린 첫 화면에는 자리가 숨어 있다")
    held[0].fulfill(status=200, content_type="application/json", headers={"access-control-allow-origin": "*"}, body=json.dumps(result()))
    page.wait_for_selector(".ov .art", timeout=8000)
    ok(page.is_visible("#aipicks") and page.inner_text(".ov .wh h3") == "사전 등록 확인 순서" and not errs, "결과가 오면 홈의 자리가 채워지고 글 주소의 글도 열린다")
    ctx.close()

    for w, h in ((360, 640), (740, 360)):
        print(f"좁은 화면 {w}×{h}")
        ctx, page, errs = fresh(br, w, h, result(), None)
        home(page)
        ok(page.evaluate("() => document.scrollingElement.scrollWidth <= innerWidth"), "홈이 옆으로 넘치지 않는다")
        page.locator("#airead [data-read]").scroll_into_view_if_needed()
        page.click("#airead [data-read]")
        page.wait_for_selector(".ov .art")
        box = page.locator(".ov .win").bounding_box()
        ok(box["x"] >= 0 and box["y"] >= 0 and box["x"] + box["width"] <= w + 0.5 and box["y"] + box["height"] <= h + 0.5, "글 창이 화면 안에 든다")
        ok(page.evaluate("() => { const b = document.querySelector('.ov .wb'); return b.scrollWidth <= b.clientWidth + 1 }"), "글 창 안이 옆으로 넘치지 않는다")
        page.go_back()
        page.wait_for_timeout(300)
        ok(page.locator(".ov").count() == 0 and not errs, "뒤로 가기로 닫힌다")
        ctx.close()
    br.close()

print(f"\n{done - len(fails)}/{done} 통과")
if fails:
    print("실패:\n - " + "\n - ".join(fails))
    sys.exit(1)
