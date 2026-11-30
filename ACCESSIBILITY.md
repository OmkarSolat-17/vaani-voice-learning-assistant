# Accessibility

VaaNi targets **WCAG 2.2 level AA**. This file separates what has **actually been
tested** from what **still needs testing by people**. Automated tools find only part of
the problems; VaaNi is not "accessible" until blind students have used it.

## Tested (automated, repeatable)

| Check | Tool | Result | How to re-run |
| --- | --- | --- | --- |
| WCAG 2.0/2.1/2.2 A + AA and best-practice rules on `/` (also with revision due), `/learn/…` (before and during a lesson, explaining in Hindi, refresher offered, refresher, warm-up, undo available, restart confirmation), `/progress` (empty and with data), `/revise` (empty, question, done), `/settings`, `/lab` (fresh, and after using each of the five activities) | axe-core 4 in headless Chromium | **0 violations** in light, dark and high-contrast themes | `npm run a11y` |
| Full lesson by keyboard only, no microphone, no AI key: audio tour (focus moves per step), Tell VaaNi bar ("how am I doing", "go home", "continue", "open ratios"), start, next, ask "why", simplify, wrong answer → hint → correct, Alt+Shift+N (bare N is just typing), "where am I", "more practice", reload, resume, progress page; daily revision by voice; prerequisite refresher (offer, yes, where am I, skip, back with a new question, "back to basics", "go back"); warm-up (no hints, known idea skipped, before/after comparison); focus moves to the new page's heading on navigation; "undo" a wrong and a right answer; restart asks first; Maths Lab by voice bar, typing and keyboard (slider arrows, Enter "At 2.", pizza, percent bar, calculator steps and "why", a trick streak); the same loop in Hindi ("प्रतिशत खोलो", "Hindi mein samjhao", "आगे", "समझ नहीं आया", answer "सौ में से चालीस"); screen-reader mode sends speech to the live region | Playwright | **Passes** (25 checks) | `npm run e2e` |
| Shortcut rules: Alt+Shift chords by physical key (macOS Option safe), bare letters ignored by default, single-letter scheme never fires while typing, Esc always stops, no duplicates | Vitest | Passes | `npm test` |
| Misheard-answer confirmation, orientation text, digit-by-digit numbers, mic-permission steps per platform | Vitest | Passes | `npm test` |
| Friendly messages for every speech-recognition and speech-synthesis error | Vitest | Passes | `npm test` |

The first axe run found one serious issue — the conversation history scrolled but could
not be reached by keyboard — which was fixed (`scrollable-region-focusable`).

## Implemented (checked by reading code and in the browser, not yet with real users)

- **Landmarks**: header/nav (`aria-current`), `main` with skip link, footer; one `h1` per page and a logical heading order.
- **Keyboard**: every action is a native `button`, link or form control. Visible focus
  ring (3 px, high contrast) on everything, including the visually hidden radio inputs
  in Settings. Shortcuts default to Alt+Shift+letter so they don't collide with
  screen-reader browse-mode keys; single letters are optional; all can be turned off
  (WCAG 2.1.4). Alt+Shift+? lists them.
- **No unstoppable audio**: nothing speaks until the student presses Start. Esc, the Stop
  button and the `stop` command stop speech *and* cancel a streaming AI answer.
- **Screen-reader mode**: the app voice is silenced and all tutor output goes to a
  polite `aria-live` region, so the screen reader is the only voice.
- **Live announcements** (batched, polite/assertive) for state changes: listening,
  stopped, correct/incorrect, speed changes, cleared progress.
- **Text alternatives**: every spoken line appears in the conversation transcript;
  correct/incorrect is stated in words, not only colour; progress is plain sentences.
- **Speech controls**: speed − / + (0.6–1.6×) on the lesson page and in Settings,
  Repeat, Pause/Resume.
- **Mic indicator**: icon + colour + text ("Listening… speak now"), with the live
  interim transcript; pulse animation respects `prefers-reduced-motion`.
- **Denied microphone / unsupported browser**: clear messages that always offer typing;
  the mic button is hidden where speech recognition does not exist.
- **Speech synthesis failure**: plain-language message and the text is sent to the
  screen reader instead of being lost.
- **Storage blocked** (private mode): warning that progress will not be kept; the
  lesson still works.
- **Themes and text size**: light, dark, high contrast (black/yellow); normal, large,
  extra large. Applied before first paint so there is no flash.
- **Touch targets** at least 44×44 px (WCAG 2.5.8).
- **Modes always announce themselves**: the refresher, the warm-up and daily revision each
  move focus to their own heading ("Refresher: What a fraction means", "Warm-up: question
  1 of 4", "Question 1 of 3"), answer "where am I" with where they are and how to leave,
  and keep the same commands (hint, skip, read the question, spell it, repeat). "Go back"
  (Alt+Shift+B) always leaves a refresher or warm-up; Next and Quiz cannot skip lesson
  content by accident while one is running.
- **Offers never trap**: a refresher offer is a spoken yes/no with visible Yes / No
  buttons; anything other than yes carries on with the lesson.
- **More practice** (say "another one", or Alt+Shift+A) gives a new question on the
  same idea and returns to the same place without re-reading it.

- **Pages introduce themselves**: on arrival VaaNi says the page, what matters now and
  the next key to press (setting "Say where I am when a page opens"; never in
  screen-reader mode, where focus moves to the heading instead and the screen reader
  reads it). "where am I" repeats it on any page.
- **Nothing irreversible by mistake**: "undo" / Alt+Shift+U / the Undo answer button take
  back the last graded answer; restarting a lesson and clearing progress ask first, and
  the question gets focus.
- **Audio Maths Lab**: the number line is a native-pattern `role="slider"` with
  `aria-valuetext` ("minus 3"), so screen readers read it without extra announcements.
  Pitch carries the meaning; stereo position only repeats it, so one-ear listening and
  mono speakers still work. Sounds play first, then words, so speech never covers the
  sound. Every sound has a spoken or written equivalent; every activity works by typing.

- **Language of parts (WCAG 3.1.2)**: Hindi and Gujarati text carries `lang`
  (transcript entries, the "Explain in" buttons, language names in Settings, translated
  home strings), so screen readers switch voice. VaaNi's own voice also follows the
  script, so Devanagari is never read by an English voice. The "Explain in" toggle uses
  `aria-pressed`. Every voice language command also has a button.

## Needs human testing (not done yet)

- Audio Maths Lab with blind students: are the pitch range, step speed and chime useful
  or tiring? Is stereo panning helpful with cheap earphones? Does the slider behave in
  NVDA, JAWS, VoiceOver and TalkBack (arrow keys in browse mode vs focus mode)?

| Assistive technology | Browser | Status |
| --- | --- | --- |
| NVDA (Windows) | Chrome, Firefox | **Not tested** |
| JAWS (Windows) | Chrome | **Not tested** |
| VoiceOver (macOS) | Safari, Chrome | **Not tested** |
| VoiceOver (iOS) | Safari | **Not tested** |
| TalkBack (Android) | Chrome | **Not tested** |
| Braille display | any | **Not tested** |
| Voice input with real Indian-English accents in a classroom | Chrome | **Not tested** |
| Hindi / Gujarati recognition and voices (Android Chrome, Windows Edge) | Chrome, Edge | **Not tested** |

Things to watch for in those tests:

- Does screen-reader mode read each tutor reply exactly once, without cutting off?
- Do Alt+Shift shortcuts reach the page in NVDA/JAWS browse mode on every browser?
  (They were chosen because bare letters are quick-navigation keys.)
- Is the "your turn" cue clear without being annoying? Is confirming a misheard answer
  helpful, or too frequent with real accents?
- Is the hands-free (auto-listen) mode usable, or does it pick up the speakers?
- Are spoken numbers ("three by four", "twenty-five percent") recognised reliably?

## Planned

- Run the e2e + axe suite in CI on every push (job added in `.github/workflows/ci.yml`).
- Usability sessions with students from a school for the visually impaired.

Please report accessibility problems as GitHub issues with the label `accessibility`.
