"""End-to-end acceptance walk-through (keyboard only, no microphone, no AI key).

open -> percentages -> listen -> ask "why" -> simpler explanation ->
answer a verification question by typing -> feedback -> close -> resume.

Usage: start the app (`LLM_PROVIDER=offline npm start`), then
    pip install playwright && python -m playwright install chromium
    python scripts/acceptance.py [base_url]
"""

import sys

from playwright.sync_api import expect, sync_playwright

BASE = sys.argv[1] if len(sys.argv) > 1 else "http://localhost:3000"


def say(page, text):
    """Type into the single input, exactly as a keyboard user would."""
    box = page.get_by_test_id("answer-input")
    box.fill(text)
    box.press("Enter")


def tell(page, text):
    """Type into the 'Tell VaaNi' command bar (same parser as speaking)."""
    box = page.get_by_test_id("page-command")
    box.fill(text)
    box.press("Enter")


def transcript(page):
    return page.get_by_test_id("transcript")


def main():
    with sync_playwright() as p:
        browser = p.chromium.launch()
        ctx = browser.new_context()
        page = ctx.new_page()
        errors = []
        page.on("pageerror", lambda e: errors.append(str(e)))

        # 1. open, Continue Learning card is shown
        page.goto(BASE + "/")
        expect(page.get_by_test_id("continue-card")).to_contain_text("Fractions and Decimals")
        print("ok  home: Continue Learning recommends the first lesson in the path")
        tour = page.get_by_test_id("audio-tour")
        expect(tour).to_contain_text("one-minute audio tour")
        tour.get_by_role("button", name="Start the audio tour").click()
        expect(page.get_by_role("heading", name="Audio tour, step 1 of 4", exact=False)).to_be_focused()
        tour.get_by_role("button", name="That's fine, next").click()
        tour.get_by_role("button", name="I'll type instead", exact=False).click()
        expect(page.get_by_test_id("tour-text")).to_contain_text("where am I")
        tour.get_by_role("button", name="Next").click()
        tour.get_by_role("button", name="Finish tour").click()
        expect(tour).to_have_count(0)
        page.reload()
        expect(page.get_by_test_id("continue-card")).to_be_visible()
        expect(page.get_by_test_id("audio-tour")).to_have_count(0)
        print("ok  first-run audio tour: focus moves step by step, finishing hides it for good")
        tell(page, "how am I doing")
        expect(page.get_by_test_id("page-reply")).to_contain_text("You haven't started any lessons yet")
        expect(page).to_have_url(BASE + "/progress")
        tell(page, "go home")
        expect(page).to_have_url(BASE + "/")
        print("ok  voice bar: 'how am I doing' opens progress with a spoken summary; 'go home'")

        # 2. choose percentages from the lesson list (keyboard-reachable link)
        page.get_by_role("link", name="Percentages").first.click()
        expect(page.get_by_role("heading", level=1)).to_have_text("Understanding Percentages")
        page.get_by_role("button", name="Start lesson").click()
        expect(page.get_by_role("heading", name="Introduction")).to_be_visible()
        print("ok  lesson started (welcome + objectives)")

        # 3. listen: next -> first section
        say(page, "next")
        expect(page.get_by_role("heading", name="Section 1 of 4: What is a percentage?")).to_be_visible()
        print("ok  'next' moves to section 1")

        # 4. ask why -> grounded answer + verification question
        say(page, "why do we divide by 100?")
        expect(transcript(page)).to_contain_text("hundred", ignore_case=True)
        expect(page.get_by_test_id("question-prompt")).to_contain_text("40 percent mean")
        print("ok  'why' question answered from the lesson, followed by a verification check")

        # 5. ask for a simpler explanation
        say(page, "explain it more simply")
        expect(transcript(page).locator("li").filter(has_text="VaaNi").last).not_to_be_empty()
        print("ok  'simplify' gives a simpler explanation")

        # 6. wrong answer -> hint, then right answer -> feedback
        say(page, "4")
        expect(transcript(page)).to_contain_text("Not quite")
        say(page, "40 out of 100")
        expect(transcript(page).locator("li").filter(has_text="Correct").first).to_be_visible()
        print("ok  typed answer evaluated: incorrect -> hint -> correct")

        # 7. shortcut: Alt+Shift+N for next (the screen-reader-safe default;
        #    works even with focus in the answer box). The concept ends here,
        #    so VaaNi asks a second, end-of-concept check first.
        page.get_by_test_id("answer-input").focus()
        page.keyboard.press("n")  # a bare letter is just typing, never a command
        expect(page.get_by_test_id("answer-input")).to_have_value("n")
        page.get_by_test_id("answer-input").fill("")
        page.keyboard.press("Alt+Shift+KeyN")
        expect(page.get_by_test_id("question-prompt")).to_contain_text("60 of them are girls")
        print("ok  keyboard shortcut Alt+Shift+N -> end-of-concept check (bare N ignored)")
        say(page, "sixty")
        expect(page.get_by_role("heading", name="Section 2 of 4", exact=False)).to_be_visible()
        print("ok  spoken-style number 'sixty' accepted, moved to section 2")
        say(page, "where am I")
        expect(transcript(page).locator("li").filter(has_text="Section 2 of 4:").last).to_be_visible()
        print("ok  'where am I' gives spoken orientation")
        say(page, "more practice")
        expect(page.get_by_text("Extra practice", exact=True).first).to_be_visible()
        expect(page.get_by_test_id("question-prompt")).not_to_be_empty()
        say(page, "skip")
        expect(transcript(page).locator("li").filter(has_text="Say another one for more practice").last).to_be_visible()
        expect(page.get_by_role("heading", name="Section 2 of 4", exact=False)).to_be_visible()
        print("ok  'more practice' asks a generated question, then returns to the section")
        expect(page.get_by_text("What percent means: Learning", exact=False)).to_be_visible()
        print("ok  mastery shown as text ('Learning')")

        # mastery text is visible
        expect(page.get_by_role("heading", name="Your understanding", exact=False)).to_be_visible()

        # 8. close and come back -> resume the saved concept
        page.wait_for_timeout(500)
        page.goto(BASE + "/learn/math-percentages")
        resume = page.get_by_role("button", name="Continue: Section 2 of 4", exact=False)
        expect(resume).to_be_visible()
        resume.click()
        expect(page.get_by_role("heading", name="Section 2 of 4", exact=False)).to_be_visible()
        print("ok  resumed at the saved concept after reload")

        # 9. progress page shows titles and mastery in words
        page.goto(BASE + "/progress")
        expect(page.get_by_test_id("progress-overview")).to_contain_text("mastered")
        expect(page.get_by_role("heading", name="Understanding Percentages")).to_be_visible()
        expect(page.get_by_text("What percent means", exact=False).first).to_be_visible()
        print("ok  progress page shows lesson and concept titles")

        # 10. home recommendation now continues percentages
        page.goto(BASE + "/")
        expect(page.get_by_test_id("continue-card")).to_contain_text("Percentages")
        print("ok  home recommends continuing Percentages")
        tell(page, "continue")
        expect(page.get_by_role("heading", level=1)).to_have_text("Understanding Percentages")
        expect(page.get_by_test_id("page-command")).to_have_count(0)  # lessons own the mic
        page.goto(BASE + "/settings")
        tell(page, "open ratios")
        expect(page.get_by_role("heading", level=1)).to_have_text("Ratio and Proportion")
        print("ok  voice bar: 'continue' and 'open ratios' open lessons from any page")

        # 11. screen-reader mode: tutor output goes to the live region
        sr = browser.new_context()
        sr.add_init_script(
            "localStorage.setItem('vaani-settings', JSON.stringify({screenReaderMode: true}))"
        )
        srp = sr.new_page()
        srp.on("pageerror", lambda e: errors.append(str(e)))
        srp.goto(BASE + "/learn/math-percentages")
        srp.get_by_role("button", name="Start lesson").click()
        expect(srp.get_by_test_id("announcer-polite")).to_contain_text("Welcome to Understanding Percentages")
        say(srp, "next")
        expect(srp.get_by_test_id("announcer-polite")).to_contain_text("per hundred")
        print("ok  screen-reader mode sends lesson speech to the aria-live region")
        sr.close()

        if errors:
            raise SystemExit("page errors: " + "; ".join(errors))
        browser.close()
        print("\nACCEPTANCE PASSED")


if __name__ == "__main__":
    main()
