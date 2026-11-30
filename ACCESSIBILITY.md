# Accessibility

VaaNi targets **WCAG 2.2 level AA**. This file separates what has **actually been
tested** from what **still needs testing by people**. Automated tools find only part of
the problems; VaaNi is not "accessible" until blind students have used it.

## Tested (automated, repeatable)

| Check | Tool | Result | How to re-run |
| --- | --- | --- | --- |
| WCAG 2.0/2.1/2.2 A + AA and best-practice rules on `/`, `/learn/…` (before and during a lesson), `/progress` (empty and with data), `/settings` | axe-core 4 in headless Chromium | **0 violations** in light, dark and high-contrast themes | `npm run a11y` |
| Full lesson by keyboard only, no microphone, no AI key: start, next, ask "why", simplify, wrong answer → hint → correct, N shortcut, reload, resume, progress page; screen-reader mode sends speech to the live region | Playwright | **Passes** | `npm run e2e` |
| Shortcut rules: never fire while typing (except Esc), ignore Ctrl/Alt/Meta, no duplicates | Vitest | Passes | `npm test` |
| Friendly messages for every speech-recognition and speech-synthesis error | Vitest | Passes | `npm test` |

The first axe run found one serious issue — the conversation history scrolled but could
not be reached by keyboard — which was fixed (`scrollable-region-focusable`).

## Implemented (checked by reading code and in the browser, not yet with real users)

- **Landmarks**: header/nav (`aria-current`), `main` with skip link, footer; one `h1` per page and a logical heading order.
- **Keyboard**: every action is a native `button`, link or form control. Visible focus
  ring (3 px, high contrast) on everything, including the visually hidden radio inputs
  in Settings. Single-key shortcuts (`?` lists them) can be turned off (WCAG 2.1.4).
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

## Needs human testing (not done yet)

| Assistive technology | Browser | Status |
| --- | --- | --- |
| NVDA (Windows) | Chrome, Firefox | **Not tested** |
| JAWS (Windows) | Chrome | **Not tested** |
| VoiceOver (macOS) | Safari, Chrome | **Not tested** |
| VoiceOver (iOS) | Safari | **Not tested** |
| TalkBack (Android) | Chrome | **Not tested** |
| Braille display | any | **Not tested** |
| Voice input with real Indian-English accents in a classroom | Chrome | **Not tested** |

Things to watch for in those tests:

- Does screen-reader mode read each tutor reply exactly once, without cutting off?
- Do single-key shortcuts conflict with browse-mode keys (NVDA/JAWS quick navigation)?
  If so, students should turn shortcuts off or use focus mode in the text box.
- Is the hands-free (auto-listen) mode usable, or does it pick up the speakers?
- Are spoken numbers ("three by four", "twenty-five percent") recognised reliably?

## Planned

- Run the e2e + axe suite in CI on every push (job added in `.github/workflows/ci.yml`).
- Usability sessions with students from a school for the visually impaired.

Please report accessibility problems as GitHub issues with the label `accessibility`.
