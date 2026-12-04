# Accessibility

VaaNi targets **WCAG 2.2 level AA**. This file separates what has **actually been
tested** from what **still needs testing by people**. Automated tools find only part of
the problems; VaaNi is not "accessible" until blind students have used it.

## Tested (automated, repeatable)

| Check | Tool | Result | How to re-run |
| --- | --- | --- | --- |
| WCAG 2.0/2.1/2.2 A + AA and best-practice rules on `/` (also with revision due), `/learn/…` (before and during a lesson, explaining in Hindi, refresher offered, refresher, warm-up, undo available, restart confirmation), `/progress` (empty and with data), `/revise` (empty, question, done), `/settings`, `/lab` (fresh, and after using each of the five activities), `/phone` (fresh and mid-call), `/progress` with the Hindi weekly report and the share-with-teacher form, `/exam` (set-up, a question, the marked result), `/teacher` (empty and with a class opened), `/author` (report and listen buttons), `/pilot` (empty, and with a study log and the delete confirmation), `/read`, `/demo`, `/guide`, `/privacy`, `/teachers`; 141 scans in all | axe-core 4 in headless Chromium | **0 violations** in light, dark and high-contrast themes | `npm run a11y` |
| Full lesson by keyboard only, no microphone, no AI key: audio tour (focus moves per step), Tell VaaNi bar ("how am I doing", "go home", "continue", "open ratios"), start, next, ask "why", simplify, wrong answer → hint → correct, Alt+Shift+N (bare N is just typing), "where am I", "more practice", reload, resume, progress page; daily revision by voice; prerequisite refresher (offer, yes, where am I, skip, back with a new question, "back to basics", "go back"); warm-up (no hints, known idea skipped, before/after comparison); focus moves to the new page's heading on navigation; "undo" a wrong and a right answer; restart asks first; Maths Lab by voice bar, typing and keyboard (slider arrows, Enter "At 2.", pizza, percent bar, calculator steps and "why", a trick streak); the same loop in Hindi ("प्रतिशत खोलो", "Hindi mein samjhao", "आगे", "समझ नहीं आया", answer "सौ में से चालीस"); offline: save every page, then a lesson with no internet (banner, tutor answer from the lesson, grading, lab); phone simulator from the footer link by keyboard and on-screen keypad; weekly report in Hindi, Gujarati and English with the right `lang`; exam practice (5-question paper with extra time, focus on "Question 1 of 5", hints refused, read again counted, question list by button, hand in after confirmation, focus on the result); share file from Progress (empty name moves focus to the field), teacher view opens it, focus on the class needs, CSV; lesson page shows "Checked by the VaaNi team … Not yet reviewed by a teacher"; lessons grouped by subject, a science lesson with word answers and the right hint, an AI lesson opened by voice with "Artificial Intelligence lesson 3 of 4"; Electricity opened by saying વીજળી ખોલો and explained in Gujarati; streak and badges asked by voice (English and Hindi), a badge announced after a right answer, the Streaks and badges panel and a certificate download; with JavaScript off, no page is stuck on "Loading" and a notice explains why; "Try it now" starts a lesson at once; the guide and privacy pages; the guide's Maths Lab phrases work as typed; Settings shows "Right now" and announces theme and switch changes; `/author` checks a lesson and a broken draft; pilot study log (code not name, empty name rejected with focus, no words in the saved log, combine, delete); screen-reader mode sends speech to the live region | Playwright | **Passes** (46 checks; the newest add Audio Graphs, solving out loud, the judges demo, worked examples and recap, a whole lesson in Gujarati, Talk freely and the recorded voice) | `npm run e2e` |
| Lesson usable on a slow phone (6× CPU, slow 3G, 360×740) | Playwright + Chrome DevTools emulation | 7.2 s first visit, 0.9 s repeat | `npm run lowend` |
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
- **Themes and text size**: night (default; dark indigo, easier for students with light
  sensitivity), light, high contrast (black/yellow); normal, large, extra large. Applied
  before first paint so there is no flash.
- **Voice orb is decorative**: the orb and its rings are `aria-hidden`; the state is a
  written label ("Speaking", "Listening", "Thinking", "Paused"), and every spoken line still
  reaches the screen reader through the existing live region. The orb moves only while VaaNi
  is speaking or listening (so nothing moves for more than a few seconds on its own, WCAG
  2.2.2) and is still under `prefers-reduced-motion`. In high contrast it is a plain yellow
  ring.
- **Colour is never the only signal**: lesson controls are colour coded (teal = hear it
  again, saffron = more help), but each keeps its text label; mastery uses a different icon
  per state (empty circle, dashed circle, tick) plus the written status.
- **Sticky header does not hide focus**: `scroll-padding-top` keeps a focused item below
  the header (WCAG 2.4.11).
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
- **Beyond the browser**: the phone keypad simulator is a labelled group of real
  buttons (star and hash have spoken names); keys 0–9, `*` and `#` also work from the
  keyboard, and focus moves to the keypad when a call starts. Phone prompts say answers
  in words ("3 over 4", never "3/4"). WhatsApp replies use no emoji, which TalkBack would
  read at length. The weekly report text carries `lang="hi-IN"` or `"gu-IN"`.
- **Offline**: the offline banner is a polite status message, shown once; offline state
  and saving progress in Settings are described in words ("Saving for offline use: 3 of
  10 pages").

- **Exam practice** follows exam access arrangements for visually impaired candidates:
  compensatory time (20 minutes per hour, pro rata, at least 5 minutes), every question
  read aloud and re-readable, and a spoken answer read back for a yes before it is saved,
  as a scribe would. There are no hints and no marking until the paper is handed in.
  Time warnings are spoken at half time, 5 minutes and 1 minute. "Question N of M" and the
  result heading take focus; the question list says "answered" or "not answered" in
  words. It is **practice only**, not approved by any board.
- **Teacher view** is a plain table and a ranked list in words; every control is a
  native file input or button, errors are listed in text, and focus moves to the class
  needs after files are opened.

### Settings and first visit

- Every setting shows its state in words as well as visually: switches say "(on)" or
  "(off)" next to the label (hidden from screen readers, which announce the state
  themselves), the selected theme and text size carry a ✓, and a "Right now" line sums up
  language, theme, text size, screen-reader mode and shortcuts.
- Changing the speech language, theme, text size or a switch is announced ("Theme:
  light.", "Vibration: off.").
- Each switch sits inside its label, so a screen reader in browse mode meets one item,
  not the switch and then the same words again. The sound guide has one button per sound,
  named "Play: Correct answer." and so on, read once.
- Shortcuts: **Alt + Shift + letter stays the default** because single letters are
  NVDA and JAWS browse-mode quick-navigation keys (H for headings, B for buttons, E for
  edit fields). Single letters remain an option in Settings for students without a
  screen reader.
- Before JavaScript runs (or if it is off), pages show useful text, not "Loading…": the
  first-lesson suggestion on Home, an empty-state link on Progress, and a notice that
  VaaNi needs JavaScript. Progress and on-device speech checks give up after 4 and 3
  seconds instead of waiting for ever.
- "Try it now" on the home page starts a lesson straight away; the click counts as the
  gesture browsers need before speaking.

### Talk freely and the natural recorded voice

- **Talk freely** is a toggle button ("Talk freely", `aria-pressed`) on the lesson page,
  and also starts by voice ("talk freely", "खुलकर बात करें", "વાત કરીએ"). A status line
  says in words whether it is on. While it is on, whatever the student says or types goes
  to the conversation instead of being read as a command or an answer. "Back to the
  lesson" (or pressing the button again) returns to **the exact step** and reads it
  again. Replies are at most 3 sentences with one question back, so they are
  easy to follow by ear.
- **Natural recorded voice** is a switch in Settings ("Natural recorded voice", on by
  default) with a line saying how many lines this site has recorded. It uses the
  student's speed and volume. Screen-reader mode still silences VaaNi's own voice
  (recorded or not), so two voices never talk over each other. A clip that cannot play
  is spoken by the browser voice, so no line is ever lost.
- Not yet checked with students: whether switching between the recorded voice and the
  device voice within a lesson is distracting.

### Camera reader (`/read`)

- One large "Take a photo of a page" button opens the back camera; "Choose a photo" works
  for files. "Tips for a good photo" are spoken, so framing help is not visual only.
- While the page is read, a status message is announced; when the result arrives, focus
  moves to its heading and it is read aloud. If the photo is blurred, dark, cut off or has
  no text, the student hears what to change, not just "error".
- Symbols are spoken as words, and diagrams and tables are described, so the text works
  with speech and with a screen reader.
- Questions can be spoken or typed; the language select changes explanations and answers
  to Hindi or Gujarati, with the English term kept in brackets.
- Without internet or without a key the page says so plainly and points to what still
  works.

### Streaks, badges and certificates

- Every reward is in words first. Badge tunes are an extra: each badge has its own short
  tune (under one second, different shapes: rising, falling, repeated, leaping), played
  after the "correct" or "complete" sound has finished, never at the same time.
- A badge earned on a wrong answer is held back and announced at the next right answer
  or the lesson summary, so "not quite" is never followed by a celebration.
- On Progress, "Streaks and badges" has real headings, a "Read my rewards aloud" button,
  each badge in words (earned or not, and how to earn it) with a "Play sound: <name>"
  button, and certificates with "Hear" and "Download" buttons whose names include the
  lesson.
- Downloaded certificates are plain HTML with `lang` set, one heading, large high-contrast
  text and no images, so a screen reader reads them in the right voice.
- Settings → "Streaks and badges" turns the announcements off for students who find them
  distracting; nothing is deleted.
- Missing a day is said gently ("Your streak starts again when you practise today") and
  never with a sad sound.

## Needs human testing (not done yet)

- A real ~₹8,000 Android phone with TalkBack: install, offline lesson, on-device speech
  (checklist in [docs/OFFLINE.md](docs/OFFLINE.md)).
- The phone line on a real call: are the prompts too long? Is "star star" for a fraction
  learnable? Are the 7 s and 12 s timeouts right? Does Twilio's hi-IN recogniser handle
  spoken answers?
- WhatsApp with TalkBack: are the plain-text replies easy to follow? Is "I heard: …"
  helpful?
- Weekly report read aloud on a parent's phone in Hindi and Gujarati.
- Exam practice with students who sit board exams with a scribe: is the read-back
  helpful or slow? Are the time warnings well placed? Does it feel like the real thing?
- The pilot protocol itself ([docs/PILOT.md](docs/PILOT.md)) has not been run.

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
| TalkBack on a low-end Android phone, installed app, offline | Chrome | **Not tested** |
| Basic keypad phone on the phone line | phone network | **Not tested** |

Things to watch for in those tests:

- Does screen-reader mode read each tutor reply exactly once, without cutting off?
- Do Alt+Shift shortcuts reach the page in NVDA/JAWS browse mode on every browser?
  (They were chosen because bare letters are quick-navigation keys.)
- Is the "your turn" cue clear without being annoying? Is confirming a misheard answer
  helpful, or too frequent with real accents?
- Is the hands-free (auto-listen) mode usable, or does it pick up the speakers?
- Are spoken numbers ("three by four", "twenty-five percent") recognised reliably?
- Are the ten badge tunes easy to tell apart and remember? Do streaks motivate, or add
  pressure (for example during illness or exams)?
- Can a blind student frame a page with the camera using only the spoken tips? Would
  continuous audio guidance (edge detection) be needed? How often are pages misread?

## Planned

- Run the e2e + axe suite in CI on every push (job added in `.github/workflows/ci.yml`).
- Usability sessions with students from a school for the visually impaired, following
  the pilot kit in [docs/PILOT.md](docs/PILOT.md).

Please report accessibility problems as GitHub issues with the label `accessibility`.
