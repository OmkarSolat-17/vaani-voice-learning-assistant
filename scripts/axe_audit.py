"""Automated accessibility scan with axe-core (WCAG 2.0/2.1/2.2 A + AA rules).

Scans every page in all three themes, plus the lesson player after starting.
Automated tools catch roughly a third of WCAG issues; see ACCESSIBILITY.md
for what still needs manual screen-reader testing.

Usage: start the app, then  python scripts/axe_audit.py [base_url]
"""

import json
import pathlib
import sys

from playwright.sync_api import sync_playwright

BASE = sys.argv[1] if len(sys.argv) > 1 else "http://localhost:3000"
AXE = (pathlib.Path(__file__).resolve().parent.parent / "node_modules/axe-core/axe.min.js").read_text()
TAGS = ["wcag2a", "wcag2aa", "wcag21a", "wcag21aa", "wcag22aa", "best-practice"]
PAGES = ["/", "/learn/math-percentages", "/learn/sci-forces", "/learn/ai-evaluation", "/learn/sci-electricity", "/learn/math-linear-two-variables", "/learn/math-trigonometry", "/learn/math-statistics", "/progress", "/revise", "/settings", "/lab", "/phone", "/exam", "/teacher", "/author", "/pilot", "/read", "/guide", "/privacy", "/demo", "/teachers"]


# Puts one "needs revision" concept into this browser's progress store.
SEED_DUE = """() => new Promise((res, rej) => {
  const sid = localStorage.getItem('vaani-student-id');
  const r = indexedDB.open('vaani', 1);
  r.onsuccess = () => {
    const t = r.result.transaction('progress', 'readwrite');
    const now = new Date().toISOString();
    t.objectStore('progress').put({ version: 2, lessonId: 'math-ratio-proportion', studentId: sid,
      position: { kind: 'welcome' }, completed: false, completedSections: [], quizScores: [], asked: [],
      concepts: { 'ratio-meaning': { conceptId: 'ratio-meaning', attempts: 2, correct: 0, streak: 0, wrongStreak: 2,
        score: 20, hintsUsed: 0, misconceptions: [], status: 'needs-revision', lastAttemptAt: now } },
      startedAt: now, lastVisited: now, updatedAt: now });
    t.oncomplete = () => res(true); t.onerror = () => rej(t.error);
  };
  r.onerror = () => rej(r.error);
})"""


def _share(name, status, mis):
    import json, tempfile
    data = {"kind": "vaani-share", "version": 1, "createdAt": "2026-11-30T09:00:00.000Z", "student": {"name": name},
            "lessons": [{"lessonId": "math-rational-numbers", "completed": False, "concepts": [
                {"conceptId": "number-line", "status": status, "score": 30, "attempts": 4, "misconceptions": mis}]}],
            "exams": []}
    f = tempfile.NamedTemporaryFile("w", suffix=".json", delete=False)
    json.dump(data, f)
    f.close()
    return f.name


SHARE_FILES = [_share("Asha", "needs-revision", ["m-negative-bigger"]), _share("Ravi", "learning", ["m-negative-bigger"])]


def scan(page, label):
    page.add_script_tag(content=AXE)
    result = page.evaluate(
        "tags => axe.run(document, {runOnly: {type: 'tag', values: tags}})", TAGS
    )
    bad = [v for v in result["violations"] if v["impact"] in ("serious", "critical", "moderate")]
    status = "ok " if not bad else "FAIL"
    print(f"{status} {label}: {len(result['passes'])} rules passed, {len(result['violations'])} violations")
    for v in result["violations"]:
        print(f"     - [{v['impact']}] {v['id']}: {v['help']} ({len(v['nodes'])} nodes)")
        for n in v["nodes"][:3]:
            print(f"         {n['target']}")
    return bad


def main():
    failures = []
    with sync_playwright() as p:
        browser = p.chromium.launch()
        for theme in ("light", "dark", "contrast"):
            ctx = browser.new_context()
            ctx.add_init_script(
                f"localStorage.setItem('vaani-settings', {json.dumps(json.dumps({'theme': theme}))})"
            )
            page = ctx.new_page()
            for path in PAGES:
                page.goto(BASE + path)
                page.wait_for_load_state("networkidle")
                failures += scan(page, f"{theme:8} {path}")
            # lesson player after starting (controls, transcript, question)
            page.goto(BASE + "/learn/math-percentages")
            page.get_by_role("button", name="Start lesson").click()
            box = page.get_by_test_id("answer-input")
            for text in ("next", "next"):
                box.fill(text)
                box.press("Enter")
            page.wait_for_timeout(300)
            failures += scan(page, f"{theme:8} lesson player (in progress)")
            box.fill("Hindi mein samjhao")
            box.press("Enter")
            page.locator('[data-testid="transcript"] li[lang="hi-IN"]').first.wait_for()
            failures += scan(page, f"{theme:8} lesson player (explaining in Hindi)")
            # a maths section with a worked example, Hear the graph and Solve with me
            page.goto(BASE + "/learn/math-linear-two-variables")
            page.get_by_role("button", name="Start lesson").click()
            for _ in range(20):
                if page.get_by_test_id("solve-link").count():
                    break
                box = page.get_by_test_id("answer-input")
                box.fill("skip" if page.get_by_test_id("question-prompt").count() else "next")
                box.press("Enter")
                page.wait_for_timeout(200)
            failures += scan(page, f"{theme:8} lesson section with graph and solve tools")
            page.goto(BASE + "/learn/sci-forces")
            page.get_by_role("button", name="Start lesson").click()
            for _ in range(12):
                if page.get_by_test_id("review").count():
                    break
                box = page.get_by_test_id("answer-input")
                box.fill("skip" if page.get_by_test_id("question-prompt").count() else "next")
                box.press("Enter")
                page.wait_for_timeout(200)
            page.get_by_test_id("review").wait_for()
            failures += scan(page, f"{theme:8} lesson recap and common mistakes")
            # a finished lesson in the rewards log, so certificates are shown too
            page.evaluate("""localStorage.setItem('vaani-rewards', JSON.stringify({v: 1, answers: {}, correct: {},
              best: 0, badges: [{id: 'first-lesson', day: '2026-11-30'}], challenges: [], name: '',
              lessons: [{id: 'sci-forces', topic: 'Exploring Forces', subject: 'Science', day: '2026-11-30', correct: 4, total: 5}]}))""")
            page.goto(BASE + "/progress")
            page.get_by_test_id("progress-overview").wait_for()
            page.get_by_test_id("certificates").wait_for()
            failures += scan(page, f"{theme:8} /progress (with data, badges, certificates)")
            page.get_by_test_id("report-make").click()
            page.get_by_test_id("report-text").wait_for()
            failures += scan(page, f"{theme:8} /progress (weekly report, Hindi)")
            # revision session: seed one due concept, then scan each state
            page.evaluate(SEED_DUE)
            page.goto(BASE + "/")
            page.get_by_test_id("revision-card").wait_for()
            failures += scan(page, f"{theme:8} / (revision due)")
            page.goto(BASE + "/revise")
            page.get_by_role("button", name="Start revision").click()
            page.get_by_test_id("revision-prompt").wait_for()
            failures += scan(page, f"{theme:8} /revise (question)")
            box = page.get_by_test_id("answer-input")
            box.fill("skip")
            box.press("Enter")
            page.get_by_test_id("revision-done").wait_for()
            failures += scan(page, f"{theme:8} /revise (done)")
            # prerequisite repair: the offer, then the refresher (fresh profile)
            rc = browser.new_context()
            rc.add_init_script(
                f"localStorage.setItem('vaani-settings', {json.dumps(json.dumps({'theme': theme, 'onboarded': True}))})"
            )
            rpg = rc.new_page()
            rpg.goto(BASE + "/learn/math-percentages")
            rpg.get_by_role("button", name="Start lesson").click()
            box = rpg.get_by_test_id("answer-input")
            for text in ("next", "next", "banana", "banana"):
                box.fill(text)
                box.press("Enter")
            rpg.get_by_test_id("refresher-offer").wait_for()
            failures += scan(rpg, f"{theme:8} lesson (refresher offered)")
            rpg.get_by_role("button", name="Yes, refresh it").click()
            rpg.get_by_test_id("refresher-prompt").wait_for()
            failures += scan(rpg, f"{theme:8} lesson (refresher)")
            rpg.goto(BASE + "/learn/math-ratio-proportion")
            rpg.get_by_role("button", name="Warm up first", exact=False).click()
            rpg.get_by_test_id("warmup-prompt").wait_for()
            failures += scan(rpg, f"{theme:8} lesson (warm-up)")
            # undo button + restart confirmation
            rpg.goto(BASE + "/learn/math-fractions-decimals")
            rpg.get_by_role("button", name="Start lesson").click()
            for text in ("next", "next", "banana"):
                box.fill(text)
                box.press("Enter")
            rpg.get_by_role("button", name="Undo answer").wait_for()
            failures += scan(rpg, f"{theme:8} lesson (undo available)")
            rpg.reload()
            rpg.get_by_role("button", name="Start from the beginning").click()
            rpg.get_by_test_id("restart-confirm").wait_for()
            failures += scan(rpg, f"{theme:8} lesson (restart confirm)")
            # Maths Lab: every activity in a used state
            rpg.goto(BASE + "/lab")
            lab = rpg.get_by_test_id("lab-input")
            for text, ready in (
                ("move 3 right", "number-line"),
                ("compare 3/4 and 2/3", "pizza-value"),
                ("percentage bar", "percent-play"),
                ("45 times 12", "calc-steps"),
                ("trick 2", "drill-question"),
            ):
                lab.fill(text)
                lab.press("Enter")
                rpg.get_by_test_id(ready).wait_for()
                failures += scan(rpg, f"{theme:8} /lab ({text})")
            # phone simulator mid-call
            rpg.goto(BASE + "/phone")
            rpg.get_by_test_id("phone-call").click()
            rpg.get_by_test_id("phone-keypad").locator('[data-key="2"]').click()
            rpg.get_by_test_id("phone-typed").wait_for()
            failures += scan(rpg, f"{theme:8} /phone (in a call)")
            # exam practice: a question waiting for "yes", then the marked paper
            rpg.goto(BASE + "/exam")
            rpg.get_by_role("button", name="Start exam").click()
            rpg.get_by_test_id("answer-input").fill("7")
            rpg.get_by_test_id("answer-input").press("Enter")
            failures += scan(rpg, f"{theme:8} /exam (question)")
            rpg.get_by_role("button", name="Finish exam").click()
            rpg.get_by_role("button", name="Yes, hand in now").click()
            rpg.get_by_test_id("exam-result").wait_for()
            failures += scan(rpg, f"{theme:8} /exam (result)")
            # teacher view with a class opened
            rpg.goto(BASE + "/teacher")
            rpg.get_by_test_id("teacher-files").set_input_files(SHARE_FILES)
            rpg.get_by_test_id("teacher-summary").filter(has_text="2 students").wait_for()
            failures += scan(rpg, f"{theme:8} /teacher (class opened)")
            # authoring: a lesson's report and listen buttons
            rpg.goto(BASE + "/author")
            rpg.get_by_test_id("author-listen").wait_for()
            failures += scan(rpg, f"{theme:8} /author (report)")
            # pilot tools with a study log and a summary
            rpg.goto(BASE + "/pilot")
            rpg.evaluate("""localStorage.setItem('vaani.pilot.v1', JSON.stringify({enabled: true, code: 'P01', events: [
              {type: 'start', at: '2026-12-01T10:00:00.000Z', lesson: 'math-percentages', mode: 'resume', msFromOpen: 4200},
              {type: 'command', at: '2026-12-01T10:00:05.000Z', lesson: 'math-percentages', command: 'repeat'}]}))""")
            rpg.reload()
            rpg.get_by_test_id("pilot-summary").wait_for()
            rpg.get_by_role("button", name="Delete study log").click()
            failures += scan(rpg, f"{theme:8} /pilot (log on, delete confirm)")
            rc.close()
            ctx.close()
        browser.close()
    if failures:
        raise SystemExit(f"\n{len(failures)} serious/moderate violation groups")
    print("\nAXE AUDIT PASSED")


if __name__ == "__main__":
    main()
