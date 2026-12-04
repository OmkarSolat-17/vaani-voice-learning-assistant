"""End-to-end acceptance walk-through (keyboard only, no microphone, no AI key).

open -> percentages -> listen -> ask "why" -> simpler explanation ->
answer a verification question by typing -> feedback -> close -> resume,
plus the same core loop in Hindi, the Maths Lab and screen-reader mode.

Usage: start the app (`LLM_PROVIDER=offline npm start`), then
    pip install playwright && python -m playwright install chromium
    python scripts/acceptance.py [base_url]
"""

import re
import json
import base64
import sys

from playwright.sync_api import expect, sync_playwright

QUIZ_LEN = 6  # Understanding Percentages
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
        # The shortcut can land while the 'Correct' reply is still being
        # spoken and get swallowed; press again once if nothing happened.
        page.keyboard.press("Alt+Shift+KeyN")
        try:
            expect(page.get_by_test_id("question-prompt")).to_contain_text("60 of them are girls", timeout=3000)
        except AssertionError:
            # Press again only if the first press really was lost (not just slow).
            page.wait_for_timeout(500)
            if not page.get_by_test_id("question-prompt").filter(has_text="60 of them are girls").count():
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

        # 10b. spaced revision: a concept that needs revision is due today
        rv = browser.new_context()
        rv.add_init_script(
            "localStorage.setItem('vaani-student-id','student-rev');"
            "localStorage.setItem('vaani-settings', JSON.stringify({onboarded: true}));"
        )
        rp = rv.new_page()
        rp.on("pageerror", lambda e: errors.append(str(e)))
        rp.goto(BASE + "/settings")
        rp.evaluate(
            """() => new Promise((res, rej) => {
              const r = indexedDB.open('vaani', 1);
              r.onupgradeneeded = () => r.result.createObjectStore('progress', { keyPath: ['lessonId', 'studentId'] });
              r.onsuccess = () => {
                const t = r.result.transaction('progress', 'readwrite');
                const now = new Date().toISOString();
                t.objectStore('progress').put({ version: 2, lessonId: 'math-percentages', studentId: 'student-rev',
                  position: { kind: 'welcome' }, completed: false, completedSections: [], quizScores: [], asked: [],
                  concepts: { meaning: { conceptId: 'meaning', attempts: 2, correct: 0, streak: 0, wrongStreak: 2,
                    score: 20, hintsUsed: 0, misconceptions: [], status: 'needs-revision', lastAttemptAt: now } },
                  startedAt: now, lastVisited: now, updatedAt: now });
                t.oncomplete = () => res(true); t.onerror = () => rej(t.error);
              };
              r.onerror = () => rej(r.error);
            })"""
        )
        rp.goto(BASE + "/")
        expect(rp.get_by_test_id("revision-card")).to_contain_text("1 quick revision question today")
        tell(rp, "revision")
        expect(rp.get_by_test_id("revision-ready")).to_contain_text("What percent means")
        rp.get_by_role("button", name="Start revision").click()
        expect(rp.get_by_role("heading", name="Question 1 of 1", exact=False)).to_be_focused()
        expect(rp.get_by_test_id("revision-prompt")).not_to_be_empty()
        say(rp, "where am I")
        expect(transcript(rp)).to_contain_text("Revision, question 1 of 1")
        say(rp, "skip")
        expect(rp.get_by_role("heading", name="Revision done: 0 of 1 right")).to_be_focused()
        expect(rp.get_by_test_id("revision-done")).to_contain_text("next revision is tomorrow")
        rp.reload()
        expect(rp.get_by_test_id("revision-empty")).to_contain_text("No revision due today")
        rp.goto(BASE + "/progress")
        expect(rp.get_by_test_id("revision-status")).to_contain_text("No revision due today")
        print("ok  revision: due concept invited on home, asked fresh, rescheduled for tomorrow")
        rv.close()

        # 10c. prerequisite repair: stuck -> refresher on the earlier idea -> back
        pr = browser.new_context()
        pr.add_init_script("localStorage.setItem('vaani-settings', JSON.stringify({onboarded: true}))")
        pp = pr.new_page()
        pp.on("pageerror", lambda e: errors.append(str(e)))
        pp.goto(BASE + "/learn/math-percentages")
        pp.get_by_role("button", name="Start lesson").click()
        say(pp, "next")
        say(pp, "next")
        expect(pp.get_by_test_id("question-prompt")).to_contain_text("40 percent mean")
        say(pp, "banana")
        expect(transcript(pp)).to_contain_text("Try again")
        say(pp, "banana")
        expect(pp.get_by_test_id("refresher-offer")).to_contain_text("What a fraction means")
        expect(transcript(pp)).to_contain_text("Shall we do a quick refresher")
        say(pp, "yes")
        expect(pp.get_by_role("heading", name="Refresher: What a fraction means")).to_be_focused()
        expect(pp.get_by_test_id("refresher-prompt")).not_to_be_empty()
        say(pp, "where am I")
        expect(transcript(pp)).to_contain_text("Refresher on What a fraction means, from Fractions and Decimals. Question 1 of 2")
        say(pp, "skip")
        expect(pp.get_by_test_id("refresher")).to_contain_text("question 2 of 2")
        say(pp, "skip")
        expect(transcript(pp)).to_contain_text("Refresher done: 0 of 2 right")
        expect(pp.get_by_test_id("refresher")).to_have_count(0)
        expect(pp.get_by_role("heading", name="Extra practice", exact=False)).to_be_visible()
        expect(pp.get_by_test_id("question-prompt")).not_to_be_empty()
        say(pp, "skip")  # the retry question, then on to section 2
        expect(pp.get_by_role("heading", name="Percent as a fraction and a decimal", exact=False)).to_be_visible()
        say(pp, "back to basics")
        expect(pp.get_by_role("heading", name="Refresher: Fractions as decimals")).to_be_focused()
        say(pp, "go back")
        expect(transcript(pp)).to_contain_text("Okay, back to Percent as a fraction and a decimal")
        expect(pp.get_by_test_id("refresher")).to_have_count(0)
        pp.wait_for_timeout(800)  # let the progress save settle before leaving
        pp.goto(BASE + "/progress")
        expect(pp.get_by_role("heading", name="Fractions and Decimals")).to_be_visible()
        expect(pp.locator("main")).to_contain_text("What a fraction means — Needs revision", timeout=10000)
        print("ok  repair: stuck -> refresher on the earlier idea -> back with a new question; 'back to basics'")
        pr.close()

        # 10d. warm-up: known ideas are skipped; the summary compares before/after
        wu = browser.new_context()
        wu.add_init_script("localStorage.setItem('vaani-settings', JSON.stringify({onboarded: true}))")
        wp = wu.new_page()
        wp.on("pageerror", lambda e: errors.append(str(e)))
        wp.goto(BASE + "/learn/math-percentages")
        wp.get_by_role("button", name="Warm up first (4 quick questions)").click()
        expect(wp.get_by_role("heading", name="Warm-up: question 1 of 4")).to_be_focused()
        prompt = wp.get_by_test_id("warmup-prompt").inner_text()
        m = re.search(r"of 100 students, (\d+)", prompt)
        assert m, prompt
        say(wp, "hint")
        expect(transcript(wp)).to_contain_text("No hints in the warm-up")
        say(wp, m.group(1))
        expect(wp.get_by_role("heading", name="Warm-up: question 2 of 4")).to_be_visible()
        for _ in range(3):
            say(wp, "I don't know")
        expect(transcript(wp)).to_contain_text("Warm-up done: 1 of 4 right. You already know What percent means")
        expect(wp.get_by_role("heading", name="Percent as a fraction and a decimal", exact=False)).to_be_visible()
        say(wp, "quiz me")
        for _ in range(QUIZ_LEN):
            say(wp, "skip")
        expect(wp.get_by_test_id("improvement")).to_contain_text("In the warm-up you got 1 of 4, 25 percent. In the quiz you got 0 percent.")
        wp.goto(BASE + "/progress")
        expect(wp.locator("main")).to_contain_text("warm-up 1 of 4")
        print("ok  warm-up: a known idea is skipped; summary compares warm-up and quiz")
        wu.close()

        # 10e. moving between pages puts focus on the new page's heading
        nav = browser.new_context()
        nav.add_init_script("localStorage.setItem('vaani-settings', JSON.stringify({onboarded: true}))")
        npg = nav.new_page()
        npg.on("pageerror", lambda e: errors.append(str(e)))
        npg.goto(BASE + "/")
        npg.get_by_role("navigation").get_by_role("link", name="Progress").click()
        expect(npg.get_by_role("heading", level=1, name="Your progress")).to_be_focused()
        # The menu has 5 student items plus For teachers; revision opens from Learn.
        menu = npg.get_by_role("navigation", name="Main").get_by_role("link")
        expect(menu).to_have_text(["Learn", "Maths Lab", "Read a page", "Progress", "Settings", "For teachers"])
        npg.get_by_role("navigation").get_by_role("link", name="Learn").click()
        npg.get_by_role("link", name="Daily revision", exact=True).click()
        expect(npg.get_by_role("heading", level=1, name="Daily revision")).to_be_focused()
        expect(npg.get_by_role("navigation").get_by_role("link", name="Learn")).to_have_attribute("aria-current", "page")
        tell(npg, "where am I")
        expect(npg.get_by_test_id("page-reply")).to_contain_text("Daily revision page. No revision due today")
        npg.get_by_role("navigation").get_by_role("link", name="For teachers").click()
        expect(npg.get_by_role("heading", level=1, name="For teachers and researchers")).to_be_focused()
        for name in ["Play Asha's demo", "Teacher view", "Lesson authoring and review", "Pilot study tools"]:
            expect(npg.get_by_role("link", name=name, exact=True)).to_be_visible()
        npg.get_by_text("Review status of every lesson").click()
        expect(npg.get_by_text("Linear Equations in Two Variables and Their Graphs: Draft")).to_be_visible()
        tell(npg, "home")
        expect(npg.get_by_role("heading", level=1, name="VaaNi")).to_be_visible()
        tell(npg, "for teachers")
        expect(npg.get_by_role("heading", level=1, name="For teachers and researchers")).to_be_visible()
        print("ok  navigation: a 5-item menu plus For teachers; focus moves to the new page heading; 'where am I' says what's next")
        nav.close()

        # 10f. undo a graded answer; restarting asks first
        ud = browser.new_context()
        ud.add_init_script("localStorage.setItem('vaani-settings', JSON.stringify({onboarded: true}))")
        up = ud.new_page()
        up.on("pageerror", lambda e: errors.append(str(e)))
        up.goto(BASE + "/learn/math-percentages")
        up.get_by_role("button", name="Start lesson").click()
        say(up, "next")
        say(up, "next")
        expect(up.get_by_test_id("question-prompt")).to_contain_text("40 percent mean")
        expect(up.get_by_role("button", name="Undo answer")).to_have_count(0)
        say(up, "banana")
        expect(transcript(up)).to_contain_text("Try again")
        up.get_by_role("button", name="Undo answer").click()
        expect(transcript(up)).to_contain_text("Undone. Your last answer doesn't count.")
        expect(up.get_by_role("button", name="Undo answer")).to_have_count(0)
        say(up, "40 out of 100")
        expect(transcript(up)).to_contain_text("Correct")
        say(up, "undo")
        expect(up.get_by_test_id("question-prompt")).to_contain_text("40 percent mean")
        say(up, "40 out of 100")
        up.reload()
        up.get_by_role("button", name="Start from the beginning").click()
        expect(up.get_by_test_id("restart-confirm")).to_contain_text("You will lose your place")
        expect(up.locator("#restart-q")).to_be_focused()
        up.get_by_role("button", name="No, keep my place").click()
        expect(up.get_by_test_id("restart-confirm")).to_have_count(0)
        expect(up.get_by_role("button", name="Continue:", exact=False)).to_be_visible()
        print("ok  undo: a graded answer can be taken back; restarting asks first")
        ud.close()

        # 10g. Audio Maths Lab: by voice bar, typed commands and keyboard alone
        lb = browser.new_context()
        lb.add_init_script("localStorage.setItem('vaani-settings', JSON.stringify({onboarded: true}))")
        lp = lb.new_page()
        lp.on("pageerror", lambda e: errors.append(str(e)))
        lp.goto(BASE + "/")
        tell(lp, "open maths lab")
        expect(lp).to_have_url(BASE + "/lab")
        expect(lp.get_by_role("heading", level=1, name="Audio Maths Lab")).to_be_focused()
        reply = lp.get_by_test_id("lab-reply")

        def lab(text):
            lp.get_by_test_id("lab-input").fill(text)
            lp.get_by_test_id("lab-input").press("Enter")

        # number line: keyboard first (slider), then voice-style phrases
        line = lp.get_by_role("slider", name="Number line")
        line.focus()
        line.press("ArrowRight")
        line.press("ArrowRight")
        expect(line).to_have_attribute("aria-valuenow", "2")
        line.press("Enter")
        expect(reply).to_have_text("At 2.")
        lab("move five left")
        expect(reply).to_have_text("5 steps left, to minus 3. 2 minus 5 is minus 3. You crossed zero.")
        expect(line).to_have_attribute("aria-valuetext", "minus 3")
        tell(lp, "move 10 right")  # the global bar routes lab phrases to the lab
        expect(reply).to_contain_text("to 7.")
        lab("where am I")
        expect(reply).to_have_text("At 7.")

        # fraction pizza
        lab("fraction pizza")
        expect(lp.get_by_test_id("lab-pizza")).to_be_visible()
        lab("cut into eight, take two")
        expect(reply).to_contain_text("2 eighths. In simplest form that's 1 quarter.")
        lab("compare three over four and two over three")
        expect(reply).to_contain_text("3 quarters is bigger")
        lp.get_by_label("Slices").select_option("4")
        expect(lp.get_by_test_id("pizza-value")).to_have_text("2 of 4 slices: 2 quarters")

        # percentage bar
        lab("percentage bar")
        lab("75 percent")
        expect(reply).to_contain_text("75 percent: three quarters of the way. You heard 3 ticks.")

        # calculator: steps, why, and a sum from another activity switches to it
        lab("fifteen percent of eight hundred")
        expect(lp.get_by_test_id("lab-calc")).to_be_visible()
        expect(reply).to_contain_text("15 percent of 800. 3 steps. Step 1 of 3:")
        lab("why")
        expect(reply).to_contain_text("Why: Percent means per hundred.")
        lp.get_by_role("button", name="Next step").click()
        lab("next step")
        expect(reply).to_contain_text("That's the last step. 15 percent of 800 is 120.")
        expect(lp.get_by_test_id("calc-steps").locator("li")).to_have_count(3)

        # mental-maths tricks with a streak
        lab("mental maths")
        lp.get_by_role("button", name="2. Times 11").click()
        for _ in range(3):
            q = lp.get_by_test_id("drill-question").inner_text()
            n = int(q.split()[2])
            lab(str(n * 11))
        expect(lp.get_by_test_id("streak")).to_contain_text("Streak: 3.")
        lab("1")
        expect(lp.get_by_test_id("streak")).to_contain_text("Streak: 0. Best: 3.")
        lab("help")
        expect(reply).to_contain_text("Mental maths tricks.")
        print("ok  maths lab: number line by keys and voice, pizza, percent bar, calculator steps, trick streak")
        lb.close()

        # 10h. Indian languages: Hindi page command, mid-lesson switch, Hindi answer
        hi = browser.new_context()
        hi.add_init_script("localStorage.setItem('vaani-settings', JSON.stringify({onboarded: true}))")
        hp = hi.new_page()
        hp.on("pageerror", lambda e: errors.append(str(e)))
        hp.goto(BASE + "/")
        tell(hp, "प्रतिशत खोलो")
        expect(hp).to_have_url(BASE + "/learn/math-percentages")
        hp.get_by_role("button", name="Start lesson").click()
        say(hp, "Hindi mein samjhao")
        expect(transcript(hp)).to_contain_text("हिंदी में समझाया जाएगा")
        expect(hp.get_by_role("button", name=re.compile(r"^हिन्दी"))).to_have_attribute("aria-pressed", "true")
        say(hp, "आगे")
        expect(hp.get_by_role("heading", name="Section 1 of 4: What is a percentage?")).to_be_visible()
        expect(transcript(hp)).to_contain_text("प्रतिशत (percent)")
        expect(transcript(hp).locator('li[lang="hi-IN"]').first).to_be_visible()
        say(hp, "समझ नहीं आया")
        expect(transcript(hp)).to_contain_text("100 मिठाइयाँ")
        expect(hp.get_by_test_id("question-prompt")).to_contain_text("40 percent mean")
        say(hp, "सौ में से चालीस")
        expect(transcript(hp).locator("li").filter(has_text="Correct").first).to_be_visible()
        hp.get_by_role("button", name="English", exact=True).click()
        expect(transcript(hp)).to_contain_text("Okay, I'll explain in English again.")
        print("ok  Hindi: 'प्रतिशत खोलो', 'Hindi mein samjhao', 'आगे', 'समझ नहीं आया', answer 'सौ में से चालीस'")
        hi.close()

        # 10i. Offline: every page saved, then a lesson with no internet
        of = browser.new_context()
        of.add_init_script("localStorage.setItem('vaani-settings', JSON.stringify({onboarded: true}))")
        op = of.new_page()
        op.on("pageerror", lambda e: errors.append(str(e)))
        op.goto(BASE + "/settings")
        expect(op.get_by_test_id("offline-status")).to_contain_text("Ready to use offline", timeout=30000)
        of.set_offline(True)
        op.goto(BASE + "/learn/math-percentages")
        expect(op.get_by_test_id("offline-banner")).to_contain_text("You're offline. Lessons, practice")
        op.get_by_role("button", name="Start lesson").click()
        say(op, "next")
        say(op, "why do we divide by 100?")
        expect(transcript(op)).to_contain_text("You're offline, so I'm answering from the lesson.")
        say(op, "40 out of 100")
        expect(transcript(op).locator("li").filter(has_text="Correct").first).to_be_visible()
        op.get_by_role("link", name="Maths Lab").first.click()
        expect(op.get_by_role("heading", level=1, name="Audio Maths Lab")).to_be_visible()
        # Page voice commands load on first use; they must still work offline.
        tell(op, "for teachers")
        expect(op.get_by_role("heading", level=1, name="For teachers and researchers")).to_be_visible()
        tell(op, "list lessons")
        expect(op.get_by_test_id("page-reply")).to_contain_text("Percentages")
        of.set_offline(False)
        print("ok  offline: all pages saved; with no internet a lesson, tutor answers, grading, the lab and voice commands work")
        of.close()

        # 10j. Phone line: webhooks are off without keys; the simulator runs a call
        for path in ("/api/phone/twilio", "/api/phone/missed-call", "/api/whatsapp/twilio"):
            r = page.request.post(BASE + path, form={"From": "+919876543210"})
            assert r.status == 404, f"{path} should be off without keys, got {r.status}"
        ph = browser.new_context()
        ph.add_init_script("localStorage.setItem('vaani-settings', JSON.stringify({onboarded: true}))")
        pp2 = ph.new_page()
        pp2.on("pageerror", lambda e: errors.append(str(e)))
        pp2.goto(BASE + "/")
        pp2.get_by_role("link", name="Practise maths on any phone").click()
        expect(pp2.get_by_role("heading", level=1, name="Practise by phone")).to_be_visible()
        pp2.get_by_role("button", name="Start practice call").click()
        sim = pp2.get_by_test_id("phone-sim")
        expect(sim).to_contain_text("This is VaaNi, the maths practice line")
        expect(pp2.get_by_role("group", name="Phone keypad").get_by_role("button", name="1")).to_be_focused()
        pp2.keyboard.press("3")
        expect(sim).to_contain_text("Ratio and proportion.")
        expect(sim).to_contain_text("Question 1 of 5.")
        for k in ["9", "9", "9"]:
            pp2.keyboard.press(k)
        expect(pp2.get_by_test_id("phone-typed")).to_have_text("Typed: 999")
        pp2.get_by_role("button", name="hash").click()
        expect(sim).to_contain_text("You entered 999.")
        expect(sim).to_contain_text("Not quite.")
        pp2.get_by_role("button", name="Hang up").click()
        expect(sim).to_contain_text("Call ended.")
        print("ok  phone line: webhooks off without keys; simulator call by keyboard and on-screen keypad")
        ph.close()

        # 10k. Weekly report for a parent, in Hindi
        wr = browser.new_context()
        wr.add_init_script(
            "localStorage.setItem('vaani-student-id','student-wr');"
            "localStorage.setItem('vaani-settings', JSON.stringify({onboarded: true}));"
        )
        wrp = wr.new_page()
        wrp.on("pageerror", lambda e: errors.append(str(e)))
        wrp.goto(BASE + "/settings")
        wrp.evaluate(
            """() => new Promise((res, rej) => {
              const r = indexedDB.open('vaani', 1);
              r.onupgradeneeded = () => r.result.createObjectStore('progress', { keyPath: ['lessonId', 'studentId'] });
              r.onsuccess = () => {
                const t = r.result.transaction('progress', 'readwrite');
                const now = new Date().toISOString();
                t.objectStore('progress').put({ version: 2, lessonId: 'math-percentages', studentId: 'student-wr',
                  position: { kind: 'welcome' }, completed: false, completedSections: [], quizScores: [], asked: [],
                  concepts: { meaning: { conceptId: 'meaning', attempts: 4, correct: 4, streak: 4, wrongStreak: 0,
                    score: 90, hintsUsed: 0, misconceptions: [], status: 'mastered', lastAttemptAt: now } },
                  startedAt: now, lastVisited: now, updatedAt: now });
                t.oncomplete = () => res(true); t.onerror = () => rej(t.error);
              };
              r.onerror = () => rej(r.error);
            })"""
        )
        wrp.goto(BASE + "/progress")
        rep = wrp.get_by_test_id("weekly-report")
        expect(rep.get_by_role("radio", name="हिंदी")).to_be_checked()
        rep.get_by_label("Student's name (optional)").fill("Asha")
        rep.get_by_role("button", name="Make report").click()
        text = wrp.get_by_test_id("report-text")
        expect(text).to_have_attribute("lang", "hi-IN")
        expect(text).to_contain_text("Asha की वाणी साप्ताहिक रिपोर्ट")
        expect(text).to_contain_text("प्रतिशत में 1 विषय का अभ्यास किया")
        rep.get_by_role("radio", name="ગુજરાતી").check()
        expect(text).to_have_attribute("lang", "gu-IN")
        expect(text).to_contain_text("ટકાવારીમાં 1 વિષયનો અભ્યાસ કર્યો")
        rep.get_by_role("radio", name="English").check()
        expect(text).to_contain_text("This week: practised 1 concept in Percentages.")
        for b in ("Read aloud", "Share", "Copy", "Download"):
            expect(rep.get_by_role("button", name=b)).to_be_visible()
        print("ok  weekly report: Hindi, Gujarati and English summaries of this week, ready to read aloud or share")
        wr.close()

        # 10l. Exam practice: spoken paper, read again, read back, no hints, hand in
        ex = browser.new_context(accept_downloads=True)
        ex.add_init_script("localStorage.setItem('vaani-settings', JSON.stringify({onboarded: true}))")
        exp_ = ex.new_page()
        exp_.on("pageerror", lambda e: errors.append(str(e)))
        exp_.goto(BASE + "/")
        tell(exp_, "exam practice")
        expect(exp_.get_by_role("heading", level=1, name="Exam practice")).to_be_visible()
        setup = exp_.get_by_test_id("exam-setup")
        for lesson in ("Fractions and Decimals", "Understanding Percentages", "Ratio and Proportion",
                       "Profit, Loss and Discount", "Rational Numbers", "Mensuration: Area and Volume"):
            setup.get_by_label(lesson).uncheck()
        setup.get_by_label("Number of questions").select_option("5")
        expect(setup).to_contain_text("With extra time: 13 minutes (includes 5 minutes of compensatory time")
        setup.get_by_role("button", name="Start exam").click()
        expect(exp_.get_by_role("heading", name="Question 1 of 5")).to_be_focused()
        expect(transcript(exp_)).to_contain_text("5 questions, 1 mark each. You have 13 minutes")
        say(exp_, "hint")
        expect(transcript(exp_)).to_contain_text("There are no hints in the exam")
        say(exp_, "read again")
        expect(transcript(exp_)).to_contain_text("Question 1 of 5, again.")
        say(exp_, "minus 4")
        expect(exp_.get_by_role("heading", name="Question 2 of 5")).to_be_focused()
        exp_.get_by_role("navigation", name="Questions in this paper").get_by_role("button", name="Question 1, answered").click()
        expect(exp_.get_by_test_id("exam-saved")).to_contain_text("minus 4")
        exp_.get_by_role("button", name="Finish exam").click()
        expect(transcript(exp_)).to_contain_text("Questions 2, 3, 4 and 5 are not answered. Say finish exam again")
        exp_.get_by_role("button", name="Yes, hand in now").click()
        expect(exp_.get_by_role("heading", name=re.compile(r"^Result: \d out of 5"))).to_be_focused()
        expect(exp_.get_by_test_id("exam-result")).to_contain_text("You asked for 1 repeat. 4 not answered.")
        exp_.get_by_role("button", name="New paper").click()
        expect(exp_.get_by_test_id("exam-setup")).to_contain_text("Earlier papers on this device")
        print("ok  exam practice: spoken paper with extra time, no hints, read-again counted, answers read back, hand in")

        # 10m. Share with a teacher (opt-in file), and the teacher view (nothing uploaded)
        exp_.goto(BASE + "/learn/math-rational-numbers")
        # Honest label: a draft until a teacher signs it off, even though the authors checked it.
        expect(exp_.get_by_test_id("review-status")).to_have_text(
            re.compile(r"^Draft: not yet reviewed by a teacher\. Checked by the VaaNi team on \d{4}-\d{2}-\d{2}: ")
        )
        exp_.get_by_role("button", name="Start lesson").click()
        expect(transcript(exp_)).to_contain_text("Welcome to Rational Numbers")
        exp_.goto(BASE + "/progress")
        share = exp_.get_by_test_id("share-teacher")
        share.get_by_role("button", name="Save file for my teacher").click()
        expect(share.get_by_label("Your name or initials")).to_be_focused()
        share.get_by_label("Your name or initials").fill("Asha")
        with exp_.expect_download() as dl:
            share.get_by_role("button", name="Save file for my teacher").click()
        share_path = dl.value.path()
        assert dl.value.suggested_filename.startswith("vaani-asha-"), dl.value.suggested_filename
        exp_.goto(BASE + "/")
        exp_.get_by_role("navigation", name="Main").get_by_role("link", name="For teachers").click()
        exp_.get_by_role("link", name="Teacher view", exact=True).click()
        expect(exp_.get_by_role("heading", level=1, name="Teacher view")).to_be_visible()
        exp_.get_by_test_id("teacher-files").set_input_files(share_path)
        expect(exp_.get_by_role("heading", name="What the class needs to revise")).to_be_focused()
        expect(exp_.get_by_test_id("teacher-summary")).to_contain_text("1 student. Revise first:")
        expect(exp_.get_by_role("table")).to_contain_text("Asha")
        with exp_.expect_download() as csv_dl:
            exp_.get_by_role("button", name="Save class spreadsheet (CSV)").click()
        assert open(csv_dl.value.path()).readline().startswith("student,class,shared_on,lesson,idea")
        print("ok  teacher: student saves an opt-in share file; teacher opens it, sees class needs, saves a CSV")

        # 10n. Authoring kit: check a lesson and a broken draft in the browser
        exp_.goto(BASE + "/author")
        expect(exp_.get_by_test_id("author-report")).to_contain_text("Checks: 0 errors, 0 warnings")
        # The page carries every full lesson; let it hydrate before choosing one.
        exp_.wait_for_load_state("networkidle")
        exp_.get_by_test_id("author-pick").select_option("math-mensuration")
        expect(exp_.get_by_test_id("author-listen")).to_contain_text("Perimeter and area")
        exp_.get_by_text("Check a draft lesson").click()
        exp_.get_by_test_id("author-paste").fill('{"id": "x", "sections": []}')
        exp_.get_by_role("button", name="Check pasted lesson").click()
        expect(exp_.get_by_test_id("author-report")).to_contain_text("schema")
        print("ok  authoring: lessons checked in the browser with listen buttons; a broken draft lists its errors")

        # 10o. Science and AI: grouped by subject, a science lesson with word answers,
        #      and an AI lesson opened by voice with its position in the subject.
        sp = ex.new_page()
        sp.on("pageerror", lambda e: errors.append(str(e)))
        sp.goto(BASE + "/")
        for subject in ("Mathematics", "Science", "Artificial Intelligence"):
            expect(sp.get_by_role("heading", level=3, name=subject)).to_be_visible()
        sp.get_by_role("link", name="Exploring Forces").click()
        expect(sp.get_by_role("heading", level=1)).to_have_text("Exploring Forces")
        expect(sp.get_by_test_id("review-status")).to_contain_text("Draft: not yet reviewed by a teacher.")
        sp.get_by_role("button", name="Start lesson").click()
        say(sp, "next")
        expect(sp.get_by_role("heading", name="Section 1 of 3: Pushes and pulls")).to_be_visible()
        say(sp, "next")
        expect(sp.get_by_test_id("question-prompt")).to_contain_text("push or a pull")
        say(sp, "pull")
        expect(transcript(sp)).to_contain_text("A push moves something away from you")
        say(sp, "push")
        expect(transcript(sp).locator("li").filter(has_text="Correct").first).to_be_visible()
        sp.goto(BASE + "/")
        tell(sp, "open evaluating models")
        expect(sp.get_by_role("heading", level=1)).to_have_text("Evaluating an AI Model")
        sp.get_by_role("button", name="Start lesson").click()
        say(sp, "where am I")
        expect(transcript(sp)).to_contain_text("Evaluating an AI Model, Artificial Intelligence lesson 3 of 4.")
        sp.close()
        print("ok  science and AI: lessons grouped by subject; word answers marked with the right hint; AI lesson opened by voice")

        # 10p. New lessons and Gujarati: open Electricity in Gujarati by voice, switch the
        #      explanation to Gujarati, and answer an electromagnet question.
        gp = ex.new_page()
        gp.on("pageerror", lambda e: errors.append(str(e)))
        gp.goto(BASE + "/")
        tell(gp, "વીજળી ખોલો")
        expect(gp.get_by_role("heading", level=1)).to_have_text("Electricity: Heating and Magnetic Effects")
        gp.get_by_role("button", name="Start lesson").click()
        gp.get_by_role("button", name=re.compile(r"^ગુજરાતી")).click()
        expect(transcript(gp)).to_contain_text("સારું, હવેથી ગુજરાતીમાં સમજાવીશ")
        say(gp, "next")
        expect(transcript(gp)).to_contain_text("ભાગ 1, 3 માંથી: બંધ અને ખુલ્લો પરિપથ.")
        expect(gp.locator('[lang="gu"]').first).to_be_visible()
        gp.goto(BASE + "/")
        tell(gp, "open chatbots")
        expect(gp.get_by_role("heading", level=1)).to_have_text("Natural Language Processing")
        gp.close()
        print("ok  new lessons: Electricity opened in Gujarati and explained in Gujarati; NLP opened by voice")
        ex.close()

        # 10q. Motivation: a 2-day streak (seeded), asked by voice; a right answer today
        #      earns badges that are spoken; Progress shows them; a certificate downloads.
        mc = browser.new_context(accept_downloads=True)
        mc.add_init_script("""
          if (!localStorage.getItem('vaani-rewards')) {
            const day = (n) => { const d = new Date(Date.now() - n * 864e5);
              return new Date(d.getTime() - d.getTimezoneOffset() * 6e4).toISOString().slice(0, 10); };
            localStorage.setItem('vaani-settings', JSON.stringify({onboarded: true}));
            localStorage.setItem('vaani-rewards', JSON.stringify({v: 1, answers: {[day(2)]: 1, [day(1)]: 1}, correct: {},
              best: 2, badges: [], challenges: [], name: 'Asha', lessons: [{id: 'sci-matter',
              topic: 'Elements, Compounds and Mixtures', subject: 'Science', day: day(1), correct: 4, total: 5}]}));
          }""")
        mp = mc.new_page()
        mp.on("pageerror", lambda e: errors.append(str(e)))
        mp.goto(BASE + "/")
        tell(mp, "my streak")
        expect(mp.get_by_test_id("page-reply")).to_contain_text("You have a 2 day streak. Practise today to keep it going.")
        tell(mp, "मेरे बैज")
        expect(mp.get_by_test_id("page-reply")).to_contain_text("No badges yet.")
        tell(mp, "open forces")
        mp.get_by_role("button", name="Start lesson").click()
        say(mp, "next")
        say(mp, "next")
        expect(mp.get_by_test_id("question-prompt")).to_contain_text("push or a pull")
        say(mp, "push")
        expect(transcript(mp)).to_contain_text("New badge: Three in a Row!")
        expect(transcript(mp)).to_contain_text("That's 3 days in a row.")
        say(mp, "certificate")
        expect(transcript(mp)).to_contain_text("Finish this lesson to get its certificate.")
        mp.goto(BASE + "/progress")
        rw = mp.get_by_test_id("rewards")
        expect(rw.get_by_test_id("streak")).to_contain_text("You have practised 3 days in a row.")
        expect(rw.get_by_test_id("badges")).to_contain_text("Three in a Row: earned.")
        expect(rw.get_by_role("button", name="Play sound: Week Streak")).to_be_visible()
        expect(rw.get_by_label("Name on the certificate", exact=False)).to_have_value("Asha")
        with mp.expect_download() as mdl:
            rw.get_by_role("button", name="Download the certificate for Elements, Compounds and Mixtures").click()
        assert mdl.value.suggested_filename == "vaani-certificate-sci-matter.html", mdl.value.suggested_filename
        cert = open(mdl.value.path(), encoding="utf-8").read()
        assert "This certifies that Asha completed the lesson Elements, Compounds and Mixtures" in cert, cert[:400]
        tell(mp, "weekly challenge")
        expect(mp.get_by_test_id("page-reply")).to_contain_text("This week's challenge")
        mc.close()
        print("ok  motivation: streak and badges by voice (English and Hindi), badge spoken in a lesson, Progress panel, certificate download")

        # 10r. A judge's first minute: no stuck "Loading" without JavaScript, "Try it now"
        #      starts a lesson at once, the guide and privacy pages, clear settings states.
        nj = browser.new_context(java_script_enabled=False)
        njp = nj.new_page()
        for path in ("/", "/progress", "/settings"):
            njp.goto(BASE + path)
            body = njp.inner_text("body")
            assert "Loading" not in body and "Checking" not in body, (path, body[:300])
            assert "VaaNi needs JavaScript" in body, path
        njp.goto(BASE + "/")
        assert "Start: Fractions and Decimals" in njp.inner_text("body")
        njp.goto(BASE + "/progress")
        assert "Start your first lesson" in njp.inner_text("body")
        nj.close()
        jc = browser.new_context()
        jc.add_init_script("localStorage.setItem('vaani-settings', JSON.stringify({onboarded: true}))")
        jp = jc.new_page()
        jp.on("pageerror", lambda e: errors.append(str(e)))
        jp.goto(BASE + "/")
        jp.get_by_test_id("try-now").click()
        expect(jp.get_by_role("heading", level=1)).to_have_text("Understanding Percentages")
        expect(transcript(jp)).to_contain_text("Welcome to Understanding Percentages")
        expect(jp).to_have_url(BASE + "/learn/math-percentages")
        # the guide's lab examples work as typed, from the number line
        jp.goto(BASE + "/lab")
        lab_reply = jp.get_by_test_id("lab-reply")
        for text, want in (("go to minus 5", "minus 5"), ("compare 3/4 and 2/3", "3 quarters is bigger"), ("60 percent", "60 percent")):
            jp.get_by_test_id("lab-input").fill(text)
            jp.get_by_test_id("lab-input").press("Enter")
            expect(lab_reply).to_contain_text(want)
        expect(jp).to_have_url(BASE + "/lab")
        jp.goto(BASE + "/guide")
        expect(jp.get_by_role("heading", level=1)).to_have_text("Try VaaNi in 3 steps")
        jp.get_by_role("link", name="Privacy", exact=True).click()
        expect(jp.get_by_role("heading", level=1)).to_have_text("Privacy and children's data")
        jp.goto(BASE + "/settings")
        expect(jp.get_by_test_id("settings-now")).to_contain_text("night theme")
        jp.get_by_text("Learn the sounds").click()
        expect(jp.get_by_role("button", name="Play: Correct answer.", exact=True)).to_be_visible()
        jp.get_by_role("radio", name="Light").check(force=True)
        expect(jp.get_by_test_id("settings-now")).to_contain_text("light theme")
        expect(jp.get_by_test_id("announcer-polite")).to_contain_text("Theme: light.")
        jp.get_by_role("switch", name="Vibration").uncheck()
        expect(jp.get_by_test_id("announcer-polite")).to_contain_text("Vibration: off.")
        jc.close()
        print("ok  judges: no stuck Loading without JavaScript, Try it now starts a lesson, guide and privacy pages, settings states shown and announced")

        # 10o. Pilot study log: off by default, participant code (never a name), no words kept
        pc = browser.new_context(accept_downloads=True)
        pc.add_init_script("localStorage.setItem('vaani-settings', JSON.stringify({onboarded: true}))")
        pp = pc.new_page()
        pp.on("pageerror", lambda e: errors.append(str(e)))
        pp.goto(BASE + "/pilot")
        expect(pp.get_by_test_id("pilot-state")).to_have_text("Off. Nothing is being logged.")
        pp.get_by_label("Participant code").fill("Asha")
        pp.get_by_role("button", name="Turn on study log").click()
        expect(pp.get_by_label("Participant code")).to_be_focused()
        expect(pp.get_by_text("Never a name.")).to_be_visible()
        pp.get_by_label("Participant code").fill("p07")
        pp.get_by_role("button", name="Turn on study log").click()
        expect(pp.get_by_test_id("pilot-state")).to_contain_text("On for participant P07.")
        pp.goto(BASE + "/learn/math-percentages")
        pp.get_by_role("button", name="Start lesson").click()
        expect(transcript(pp)).to_contain_text("Welcome to")
        say(pp, "repeat")
        say(pp, "why do shops love percent signs")
        pp.goto(BASE + "/pilot")
        expect(pp.get_by_test_id("pilot-summary")).to_contain_text("Participant P07: 1 lesson started, 0 finished.")
        expect(pp.get_by_test_id("pilot-summary")).to_contain_text("2 requests for help")
        with pp.expect_download() as pdl:
            pp.get_by_role("button", name="Save study log (JSON)").click()
        assert pdl.value.suggested_filename.startswith("vaani-pilot-p07-"), pdl.value.suggested_filename
        log_text = open(pdl.value.path()).read()
        assert '"kind": "vaani-pilot-log"' in log_text and "why do shops" not in log_text and "Asha" not in log_text
        pp.get_by_test_id("pilot-files").set_input_files(pdl.value.path())
        expect(pp.get_by_test_id("pilot-combined")).to_contain_text("1 study log opened: P07.")
        with pp.expect_download() as cdl:
            pp.get_by_role("button", name="Save study spreadsheet (CSV)").click()
        assert open(cdl.value.path()).read().splitlines()[1].startswith("P07,")
        pp.get_by_role("button", name="Delete study log").click()
        pp.get_by_role("button", name="Yes, delete").click()
        expect(pp.get_by_test_id("pilot-state")).to_have_text("Off. Nothing is being logged.")
        pc.close()
        print("ok  pilot: study log off by default, code not name, logs no words, saves, combines to CSV, deletes")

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

        # 12. camera reader: a photographed page is read, explained and questioned (AI reply stubbed)
        rc = browser.new_context()
        rp = rc.new_page()
        rp.on("pageerror", lambda e: errors.append(str(e)))
        sent = []

        def fake_read(route):
            body = route.request.post_data_json
            sent.append(body)
            replies = {
                "read": {"quality": "good", "guidance": "", "title": "Friction",
                         "speech": "Chapter 5. Friction. Friction is a force that opposes motion between two surfaces in contact."},
                "explain": {"quality": "good", "guidance": "", "title": "Friction",
                            "speech": "घर्षण (friction) एक बल है जो सतहों के बीच गति का विरोध करता है।"},
                "ask": {"quality": "good", "guidance": "", "title": "Friction",
                        "speech": "Friction acts between two surfaces in contact, so it is a contact force."},
            }
            route.fulfill(json=replies[body["mode"]])

        rp.route("**/api/read", fake_read)
        rp.goto(BASE + "/")
        rp.get_by_role("link", name="Read a page").first.click()
        expect(rp).to_have_url(BASE + "/read")
        expect(rp.get_by_role("heading", level=1)).to_have_text("Read a page")
        expect(rp.get_by_test_id("reader-camera-input")).to_have_attribute("capture", "environment")
        rp.get_by_test_id("reader-lang").select_option("hi-IN")
        png = base64.b64decode(
            "iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mP8z8BQDwAEhQGAhKmMIQAAAABJRU5ErkJggg=="
        )
        rp.get_by_test_id("reader-camera-input").set_input_files(
            files=[{"name": "page.png", "mimeType": "image/png", "buffer": png}]
        )
        expect(rp.get_by_test_id("reader-speech")).to_contain_text("opposes motion")
        assert sent[0]["mode"] == "read" and sent[0]["image"].startswith("data:image/")
        rp.get_by_role("button", name="Explain this page").click()
        expect(rp.get_by_test_id("reader-explanation")).to_contain_text("(friction)")
        assert sent[1]["mode"] == "explain" and sent[1]["lang"] == "hi-IN"
        rp.get_by_test_id("reader-question").fill("is friction a contact force?")
        rp.get_by_test_id("reader-question").press("Enter")
        expect(rp.get_by_test_id("reader-answers")).to_contain_text("contact force")
        assert sent[2]["question"] == "is friction a contact force?"
        rp.unroute("**/api/read")
        rp.route("**/api/read", lambda r: r.fulfill(status=503, json={
            "error": "not_configured", "message": "The page reader is not switched on for this website yet."}))
        rp.reload()
        rp.get_by_test_id("reader-camera-input").set_input_files(
            files=[{"name": "page.png", "mimeType": "image/png", "buffer": png}]
        )
        expect(rp.get_by_test_id("reader-problem")).to_contain_text("not switched on")
        rc.close()
        print("ok  camera reader: photo is read aloud, explained in Hindi, answers a question, says plainly when it is off")

        # 13. Audio Graphs and Solve with me (Class 9-10 maths), from a lesson and in the lab
        gc = browser.new_context(accept_downloads=True)
        gc.add_init_script("localStorage.setItem('vaani-settings', JSON.stringify({onboarded: true}))")
        gp = gc.new_page()
        gp.on("pageerror", lambda e: errors.append(str(e)))
        gp.goto(BASE + "/lab?graph=2x%2B1")
        g_reply = gp.get_by_test_id("lab-reply")
        expect(g_reply).to_contain_text("crosses the y axis at 1 and the x axis at minus 1 half")
        walker = gp.get_by_test_id("graph-walker")
        expect(walker).to_have_attribute("aria-label", re.compile("Walk along y equals 2 x plus 1"))
        walker.focus()
        walker.press("ArrowRight")
        expect(walker).to_have_attribute("aria-valuetext", "x 1, y 3")

        def glab(text):
            gp.get_by_test_id("lab-input").fill(text)
            gp.get_by_test_id("lab-input").press("Enter")

        glab("where does it cross the x axis")
        expect(g_reply).to_contain_text("x axis at x minus 1 half")
        print("ok  audio graph: y = 2x + 1 plotted from a link, walked by arrow key, x axis crossing found by ear (minus 1 half)")

        glab("solve 2x + 3 = 11")
        glab("2x = 14")
        expect(g_reply).to_contain_text("kept its sign")
        glab("subtract 3 from both sides")
        expect(g_reply).to_contain_text("2 x equals 8")
        glab("divide both sides by 2")
        expect(gp.get_by_test_id("solve-done")).to_be_visible()
        expect(g_reply).to_contain_text("x equals 4")
        print("ok  solve with me: a sign slip is caught at its step, then subtract 3 and divide by 2 solve it")

        gp.goto(BASE + "/learn/math-linear-two-variables")
        gp.get_by_role("button", name="Start lesson").click()
        for _ in range(14):
            if gp.get_by_test_id("hear-graph").count():
                break
            if gp.get_by_test_id("question-prompt").count():
                say(gp, "skip")
            else:
                say(gp, "next")
            gp.wait_for_timeout(250)
        expect(gp.get_by_test_id("hear-graph")).to_be_visible()
        say(gp, "hear the graph")
        expect(transcript(gp)).to_contain_text("crosses the y axis at 1", timeout=12000)
        with gp.expect_download() as dl:
            gp.get_by_test_id("braille-gu-IN").click()
        assert dl.value.suggested_filename == "vaani-math-linear-two-variables-gu.brf", dl.value.suggested_filename
        gc.close()
        print("ok  lesson: 'hear the graph' plays the line then describes it; Gujarati braille notes download as .brf")

        # 13b. Bar charts by ear: a statistics lesson, then mean and median in the lab
        bc = browser.new_context()
        bc.add_init_script("localStorage.setItem('vaani-settings', JSON.stringify({onboarded: true}))")
        bp = bc.new_page()
        bp.on("pageerror", lambda e: errors.append(str(e)))
        bp.goto(BASE + "/learn/math-statistics")
        bp.get_by_role("button", name="Start lesson").click()
        for _ in range(6):
            if bp.get_by_test_id("hear-bars").count():
                break
            say(bp, "next")
            bp.wait_for_timeout(250)
        expect(bp.get_by_test_id("hear-bars")).to_be_visible()
        say(bp, "hear the bar chart")
        expect(transcript(bp)).to_contain_text("The tallest is bar 2, Tuesday, at 18", timeout=12000)
        bp.get_by_role("link", name=re.compile("Explore the bar chart in the Maths Lab")).click()
        b_reply = bp.get_by_test_id("lab-reply")
        expect(b_reply).to_contain_text("5 bars, from left to right: 12, 18, 9, 15, 6")
        bp.get_by_test_id("lab-input").fill("what is the median")
        bp.get_by_test_id("lab-input").press("Enter")
        expect(b_reply).to_contain_text("So the median is 12")
        bp.get_by_test_id("lab-input").fill("mean")
        bp.get_by_test_id("lab-input").press("Enter")
        expect(b_reply).to_contain_text("60 divided by 5 gives a mean of 12")
        bc.close()
        print("ok  bar chart: a statistics lesson plays its bar chart, then the lab finds the median and mean with the working")

        # 14. Demo mode for judges, and the home page's Hear VaaNi sample
        dc = browser.new_context()
        dc.add_init_script("localStorage.setItem('vaani-settings', JSON.stringify({onboarded: true}))")
        dp = dc.new_page()
        dp.on("pageerror", lambda e: errors.append(str(e)))
        dp.goto(BASE + "/")
        expect(dp.get_by_test_id("hear-vaani")).to_have_text(re.compile("Hear VaaNi"))
        tell(dp, "judges demo")
        expect(dp).to_have_url(BASE + "/demo")
        expect(dp.get_by_role("heading", level=1)).to_have_text("Demo: Asha's three moments")
        expect(dp.get_by_test_id("demo-play-all")).to_contain_text(re.compile(r"about [23] minutes"))
        dp.goto(BASE + "/demo?fast=1")
        dp.get_by_test_id("demo-play-all").click()
        dt = dp.get_by_test_id("demo-transcript")
        expect(dt).to_contain_text("Demo finished", timeout=20000)
        for line in ("crosses the y axis at 1 and the x axis at minus 1 half", "kept its sign", "x equals 4", "ગુજરાતીમાં સમજાવો", "y અક્ષ"):
            expect(dt).to_contain_text(line)
        dp.get_by_test_id("demo-moment-solve").get_by_role("link").click()
        expect(dp.get_by_test_id("lab-reply")).to_contain_text("2 x plus 5 equals 13")
        dc.close()
        # A device with no Gujarati voice: Moment 3 says so instead of going silent.
        fake_voices = """
          window.SpeechSynthesisUtterance = class { constructor(t) { this.text = t; } };
          speechSynthesis.getVoices = () => VOICES;
          speechSynthesis.speak = (u) => setTimeout(() => u.onend && u.onend(), 20);
          speechSynthesis.cancel = () => {};
        """
        for voices, warned in (('[{name: "Test English", lang: "en-US", default: true, localService: true}]', True),
                               ('[{name: "Test English", lang: "en-US", default: true, localService: true}, {name: "Test Gujarati", lang: "gu-IN", default: false, localService: true}]', False)):
            nc = browser.new_context()
            nc.add_init_script("localStorage.setItem('vaani-settings', JSON.stringify({onboarded: true}))")
            nc.add_init_script(fake_voices.replace("VOICES", voices))
            np_ = nc.new_page()
            np_.on("pageerror", lambda e: errors.append(str(e)))
            np_.goto(BASE + "/demo")
            np_.get_by_role("button", name="Play Moment 3: Asha switches to Gujarati").click()
            ndt = np_.get_by_test_id("demo-transcript")
            expect(ndt).to_contain_text("ગુજરાતીમાં સમજાવો", timeout=20000)
            if warned:
                expect(ndt).to_contain_text("This device has no Gujarati voice")
            else:
                expect(ndt).not_to_contain_text("no Gujarati voice")
            np_.keyboard.press("Escape")
            nc.close()
        print("ok  demo mode: 'judges demo' opens Asha's 3 moments; graph, solve slip and Gujarati all play; try-it link opens the solver; warns when the device has no Gujarati voice")

        # 15. Deeper lessons: worked example spoken in the section, then recap and common mistakes before practice
        rv = browser.new_context()
        rv.add_init_script("localStorage.setItem('vaani-settings', JSON.stringify({onboarded: true}))")
        rvp = rv.new_page()
        rvp.on("pageerror", lambda e: errors.append(str(e)))
        rvp.goto(BASE + "/learn/sci-forces")
        rvp.get_by_role("button", name="Start lesson").click()
        say(rvp, "next")
        expect(transcript(rvp)).to_contain_text("Worked example. Is each of these a push or a pull?")
        for _ in range(12):
            if rvp.get_by_test_id("review").count():
                break
            say(rvp, "skip" if rvp.get_by_test_id("question-prompt").count() else "next")
            rvp.wait_for_timeout(250)
        expect(rvp.get_by_role("heading", name="Recap and common mistakes")).to_be_visible()
        expect(rvp.get_by_test_id("review")).to_contain_text("Common mistakes to watch out for")
        expect(transcript(rvp)).to_contain_text("Mistake 1.")
        say(rvp, "where am I")
        expect(transcript(rvp)).to_contain_text("Recap and common mistakes, before the practice questions")
        say(rvp, "next")
        expect(rvp.get_by_role("heading", name="Practice 1 of", exact=False)).to_be_visible()
        rv.close()
        print("ok  deeper lessons: worked example spoken in the section; recap and common mistakes come before practice")

        # 16. Phase D: a whole lesson in Gujarati (questions and feedback too), the natural
        #     recorded voice (a stubbed clip list) with the browser voice for the rest, and Talk freely.
        wl = browser.new_context()
        wl.add_init_script("localStorage.setItem('vaani-settings', JSON.stringify({onboarded: true}))")
        wp = wl.new_page()
        wp.on("pageerror", lambda e: errors.append(str(e)))
        wp.goto(BASE + "/learn/math-linear-two-variables")
        wp.get_by_role("button", name="Start lesson").click()
        guj = wp.get_by_role("button", name=re.compile(r"^ગુજરાતી"))
        expect(guj).to_have_text(re.compile(r"whole lesson"))
        guj.click()
        expect(transcript(wp)).to_contain_text("ગુજરાતીમાં સમજાવીશ")
        for _ in range(6):
            if wp.get_by_test_id("question-prompt").count():
                break
            say(wp, "next")
            wp.wait_for_timeout(250)
        qp = wp.get_by_test_id("question-prompt")
        expect(qp).to_have_attribute("lang", re.compile(r"^gu"))
        expect(qp).to_contain_text(re.compile(r"[\u0A80-\u0AFF]"))
        prompt = qp.inner_text()
        answer = "છ" if "10 માં" in prompt else "ઘણા" if "કેટલા ઉકેલ" in prompt else None
        assert answer, "unexpected first question: " + prompt
        say(wp, answer)
        expect(transcript(wp)).to_contain_text("સાચું!")
        for _ in range(6):
            if wp.get_by_test_id("question-prompt").count():
                break
            say(wp, "next")
            wp.wait_for_timeout(250)
        say(wp, "99")
        expect(transcript(wp)).to_contain_text("બરાબર નથી.")
        expect(transcript(wp)).to_contain_text("ફરી પ્રયત્ન કરો:")
        print("ok  whole lesson in Gujarati: question shown and spoken in Gujarati, answered in Gujarati, Gujarati feedback")

        # Talk freely (no AI key here, so replies come from the lesson)
        talk = wp.get_by_test_id("talk-freely")
        talk.click()
        expect(talk).to_have_attribute("aria-pressed", "true")
        expect(wp.get_by_test_id("talk-status")).to_be_visible()
        expect(transcript(wp)).to_contain_text("પાઠ પર પાછા")
        say(wp, "where does a line meet the x axis")
        expect(transcript(wp)).to_contain_text(re.compile(r"બીજું શું જાણવું છે|What else would you like"), timeout=15000)
        say(wp, "back to the lesson")
        expect(talk).to_have_attribute("aria-pressed", "false")
        expect(transcript(wp)).to_contain_text("સારું, પાઠ પર પાછા.")
        wl.close()
        print("ok  talk freely: on by button, a reply that keeps the conversation going, 'back to the lesson' returns")

        rc = browser.new_context()
        rc.add_init_script("localStorage.setItem('vaani-settings', JSON.stringify({onboarded: true}))")
        clip_requests = []
        tone = base64.b64decode("//NAxAAU0Ep4N1gYAjq0xYGds7Xeu9U6x3HZ4BAHF5vWAlo/uPL6entggCAIHMH8/wI7QD/KO7/ggCAIA+D4Pg+DgIAgCAYB8P8oCAIAgD4Pg+D4EBAEDn/8/s/LvxP6UxBTUUAAAAD/80LEAAAAA0gBgAAATEFNRQMACQgABAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAD/80DEAAAAA0gBgAAATEFNRQMACQgABAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAP/zQsQAAAADSAGAAABMQU1FAwAJCAAEAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAP/zQMQAAAADSAGAAABMQU1FAwAJCAAEAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAA//NCxAAAAANIAYAAAExBTUUDAAkIAAQAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAA//NAxAAAAANIAYAAAExBTUUDAAkIAAQAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAD/80LEAAAAA0gBgAAATEFNRQMACQgABAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAD/80DEAAAAA0gBgAAATEFNRQMACQgABAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAP/zQsQAAAADSAGAAABMQU1FAwAJCAAEAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAP/zQMQAAAADSAGAAABMQU1FAwAJCAAEAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAA//NCxAAAAANIAYAAAExBTUUDAAkIAAQAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAA//NAxAAAAANIAYAAAExBTUUDAAkIAAQAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAD/80LEAAAAA0gBwAAATEFNRQMACQgABAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAA=")
        rc.route("**/audio/voice/manifest.json", lambda r: r.fulfill(status=200, content_type="application/json", body=json.dumps(
            {"version": 1, "model": "test", "generated": "", "bytes": len(tone),
             "clips": {"en-be207b70": {"f": "en-be207b70-test.mp3", "ms": 300}}})))
        def serve_clip(r):
            clip_requests.append(r.request.url)
            r.fulfill(status=200, content_type="audio/mpeg", body=tone)
        rc.route("**/audio/voice/*.mp3", serve_clip)
        rp = rc.new_page()
        rp.on("pageerror", lambda e: errors.append(str(e)))
        rp.goto(BASE + "/")
        rp.wait_for_timeout(500)
        rp.get_by_test_id("hear-vaani").click()
        rp.wait_for_timeout(1500)
        assert clip_requests, "the recorded clip for the first Hear VaaNi line was not requested"
        rp.goto(BASE + "/settings")
        expect(rp.get_by_role("switch", name="Natural recorded voice")).to_be_checked()
        expect(rp.get_by_test_id("recorded-voice-status")).to_contain_text("This site has 1 recorded lines")
        rc.close()
        print("ok  natural recorded voice: a recorded line plays from its clip; Settings shows the switch and how many lines are recorded")

        if errors:
            raise SystemExit("page errors: " + "; ".join(errors))
        browser.close()
        print("\nACCEPTANCE PASSED")


if __name__ == "__main__":
    main()
