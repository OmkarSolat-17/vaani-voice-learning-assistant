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
PAGES = ["/", "/learn/math-percentages", "/progress", "/settings"]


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
            page.goto(BASE + "/progress")
            page.get_by_test_id("progress-overview").wait_for()
            failures += scan(page, f"{theme:8} /progress (with data)")
            ctx.close()
        browser.close()
    if failures:
        raise SystemExit(f"\n{len(failures)} serious/moderate violation groups")
    print("\nAXE AUDIT PASSED")


if __name__ == "__main__":
    main()
