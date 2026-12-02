# Audit

An honest audit of the repository: where it started, what was broken, what was done,
and what is still missing. Every "implemented" claim was **verified by running it**
(type check, lint, unit/API tests, production build, Playwright walk-through, axe scan),
not by the presence of a file.

## 1. Starting point — commit `a4be9ac`

The last four commits before this work (`0e17ad0`, `deb8e9e`, `15dd5bb`, `a4be9ac`) were
pushed by an AI coding agent under the author `VaaNi Dev <dev@vaani.local>`.

| Check | Result at `a4be9ac` |
| --- | --- |
| `tsc --noEmit` | **Failed** — `TS1005` (a stray `[]n` typo in `app/learn/LearnClient.tsx`), `TS2686` (`Announcer.tsx` used React without importing it), `TS2305` (`QuizItem` imported but not exported in `Quiz.tsx`) |
| `next lint` / ESLint | **Failed** |
| `next build` | **Failed** |
| GitHub Actions | **Failed every run** at `actions/setup-node` — `cache: npm` needs `package-lock.json`, which is deliberately untracked |
| Tests | None |
| Commits | Large mixed commits, duplicate/orphan files (`app/learn/LearnClient.tsx` next to `app/learn/[id]/LearnClient.tsx`), a generic author identity |

## 2. Known bugs found in review

| ID | Problem | Status |
| --- | --- | --- |
| B1 | Interrupt stopped speech but the LLM stream kept arriving, so VaaNi started talking again | **Fixed** — `useTutor.abort()`; Stop/Esc cancel the stream, speech and listening |
| B2 | Browser sent the whole message list including the system prompt — the API key was an open chatbot; no limits | **Fixed** — server builds prompts from `{lessonId, mode, text, conceptId, history}`; strict zod schema; length caps; rate limit; 20 s timeout; offline fallback |
| B3 | Greedy intent regexes ("what is the next step?" → next; answers containing "stop" → stop) | **Fixed** — anchored `parseCommand`, answer-mode aware, 27 tests |
| B4 | STT/TTS hard-coded to `en-US` | **Fixed** — `en-IN` default + language setting |
| B5 | "Speaking." announced for every chunk; app voice and screen reader talked over each other | **Fixed** — state-change announcements only (batched) + screen-reader mode |
| B6 | `speaking` became false after each queued sentence | **Fixed** — pending-utterance counter |
| B7 | Decimals split when streaming ("12." pause "5 percent") | **Fixed** — sentence splitter aware of decimals |
| B8 | Practice items had no expected answers; the LLM guessed grades | **Fixed** — every question has expected/accepted answers, hints, misconceptions; deterministic grading; spoken numbers |
| B9 | No resume; progress saved only at the summary | **Fixed** — saved every step, exact resume, v1 migration |
| B10 | No keyboard shortcuts | **Fixed** — single-key shortcuts, `?` help, can be disabled (Space was not used because it activates buttons; M = talk) |
| B11 | Dark mode made headings nearly invisible | **Fixed** — design tokens and light/dark/high-contrast themes |
| B12 | `lib/i18n/strings.ts` unused | **Partly fixed** — catalogue with `t()` + fallback used on the home page; other pages still have inline English |
| B13 | Only lesson was a stub | **Fixed** — 4 full lessons |
| B14 | README promised tests that didn't exist | **Fixed** — Vitest tests (523 now), Playwright walk-through, axe scan |
| — | Progress page showed raw lesson ids | **Fixed** — titles and per-concept text |

## 3. Bugs found *by* the new tests during this work

| Found by | Problem | Fix |
| --- | --- | --- |
| Unit test | `"  ...  "` treated as an answer by the number normaliser | Lookbehind regex |
| Production build | `new Date()` during render broke the Cache Components prerender | Clock read moved to the Start handler |
| Production build | Theme script read `undefined` (string exported from a `"use client"` module) | Constant moved to a shared module, verified in built HTML |
| E2E walk-through | Wrong → right-with-hint was flagged "needs revision" | Mastery rule changed and documented |
| E2E walk-through | Double punctuation in spoken section titles; screen readers said "Correct. Correct!" | Fixed |
| Screenshots | Raw `synthesis-failed` banner; invisible key badge on primary buttons | Friendly TTS errors + live-region fallback; CSS fix |
| axe-core | Conversation history not keyboard-scrollable (serious) | Focusable region |
| Demo with `LLM_PROVIDER=mock` | Mock reply leaked `<student` tag fragments | Mock extracts the question cleanly |

## 4. Feature audit

| Area | Implemented | Partial | Missing | Action |
| --- | --- | --- | --- | --- |
| Build, lint, CI | tsc, ESLint (0 warnings), Vitest, build; CI with e2e + axe job | | | Watch the first CI run of the e2e job |
| Adaptive learning loop | explain → ask → intent → simplify/example → verification check → evaluate → mastery → remediation/next → save | | | User testing |
| Voice I/O | browser STT/TTS adapters, sentence streaming, pause/resume, stop, speed, earcons, haptics | hands-free auto-listen (experimental) | server STT/TTS, Indian-language voices | Evaluate Bhashini / cloud TTS |
| Commands | 19 lesson commands (incl. go back, where am I, read the question, spell it, louder/quieter) plus page commands on every page, answer-mode aware; Hinglish, Hindi and Gujarati phrase lists | phrase lists need native-speaker review | | Review with students |
| Trust & independence | misheard-answer confirmation from recogniser alternatives, Alt+Shift shortcuts, Space push-to-talk, audio tour + mic coach, "your turn" cue, break reminders | | | Validate with blind students (pilot) |
| AI tutor | grounded prompts, NDJSON streaming, abort, timeout, rate limit, strict validation, injection defences, structured `KIND`, offline fallback | | content moderation API, persistent rate limit store | Add moderation for production; Redis/Upstash limiter for multi-instance |
| Grading | deterministic numeric/fraction/phrase grading, tolerance, misconceptions | conceptual free text (keyword based) | | More accepted phrasings from real answers |
| Mastery & recommendations | per-concept score/status/misconceptions, revision, explained next step | | spaced repetition | Add review scheduling |
| Progress | IndexedDB v2, migration, memory fallback + warning, clear data | | sync across devices, teacher view | Optional account + export |
| Curriculum | 4 NCERT-aligned lessons, zod schema, every answer tested | | teacher review | Teacher review checklist in CURRICULUM.md |
| UI | home with Continue Learning, lesson list, player, tutor transcript, voice state, quiz, progress & revision, settings | | | |
| Accessibility | landmarks, focus, live regions, shortcuts, screen-reader mode, themes, text sizes; axe 0 violations | | **real screen-reader testing** | See ACCESSIBILITY.md |
| Privacy | local-only progress, VaaNi stores no audio, server-side keys, honest voice-privacy notice | browser STT sends audio to Google/Microsoft (disclosed) | privacy policy page, on-device STT | Prefer on-device recognition where available; add a policy page |
| i18n | catalogue + fallback (home page); Hindi explanations for all lessons; mid-lesson switch | Hindi/Gujarati UI strings; other pages inline English | Gujarati lessons | Native-speaker review; move remaining strings into the catalogue |

## 5. Commit history

- Kept the original history intact (no force-push needed). The four `dev@vaani.local`
  commits remain as they were; rewriting them would require a force-push and break
  anyone who has cloned the repo.
- All new work is in small, single-purpose commits with conventional-commit subjects and
  explanatory bodies, authored with the repository owner's GitHub identity. Each one
  passed type check, lint and the unit tests before committing.

## 6. How to verify this audit yourself

```bash
npm install
npm run check          # typecheck + lint + 1592 tests
npm run build
LLM_PROVIDER=offline npm start &
pip install playwright && python -m playwright install --with-deps chromium
npm run e2e            # keyboard-only acceptance walk-through
npm run a11y           # axe-core WCAG 2.2 AA, three themes
```

## 6. Next-level batch (trust and independence)

From the gap analysis in the next-level plan, the blockers for a blind student using
VaaNi alone were fixed first, each verified by unit tests and the e2e walk-through:

| Gap | Fix |
| --- | --- |
| G1 Privacy wording overclaimed "no audio leaves the device" | One shared, honest notice (`lib/privacy/notice.ts`), Settings › Voice and privacy |
| G2 No way to go back or ask where you are | `go back`, `where am I`, `read the question`, `spell it`, context help |
| G3 Voice only inside lessons | Tell VaaNi bar on every other page |
| G4 Misheard answers graded silently | Recogniser alternatives + confidence; wrong-sounding answers are confirmed first |
| G5 Single-letter shortcuts collide with NVDA/JAWS | Alt+Shift default, Space push-to-talk |
| G9 No onboarding; blocked mic = dead end | Audio tour with mic test; per-platform mic coach |

## 7. Adaptive practice batch

| Gap | Fix | Verified by |
| --- | --- | --- |
| G6 Tiny question bank (a student runs out after one pass) | 23 seeded generators, one or more per concept; "more practice"; one targeted follow-up after a misconception (never in the quiz, never chained) | property tests over 150–300 seeds per template; e2e |
| G10 No spaced revision | Leitner boxes (1, 3, 7, 14, 30 days) stored with lesson progress; `/revise` session; home card, voice command, "how am I doing", Progress shows "Revision due" / "Fading" | unit tests; e2e with progress planted in IndexedDB |
| Stuck on an idea whose roots are in an earlier lesson | `buildsOn` links (checked at build time), a refresher offer after two wrong in a row, "back to basics"; results update the earlier lesson | unit tests; e2e |
| No pre/post measure; students re-hear what they know | Warm-up: one question per idea, known ideas skipped, summary compares warm-up and quiz; saved as `pretest` | unit tests; e2e |

Bugs the new checks caught before commit:

- Revision never ended: a wrong answer kept the idea "needs revision", which made it due
  again at once. Now the saved schedule wins unless a newer lesson answer was wrong.
- A ratio question could say "There are 1 mangoes". Counts are now at least 2, and a
  property test scans every template for "1" before a plural noun.
- Next and Quiz (buttons and shortcuts) could skip lesson content during a refresher;
  they now act on the refresher.
- The welcome still said "press N" after shortcuts moved to Alt+Shift.

State after this batch: 632 unit tests, 21/21 acceptance checks, axe 0 violations in
every state listed in ACCESSIBILITY.md, in all three themes.


## 8. Orientation, undo and the Audio Maths Lab

| Gap | Fix | Verified by |
| --- | --- | --- |
| After a link or voice command the student didn't know what page opened or what to press | Focus moves to the new `h1`; pages introduce themselves (setting); "Section N of M", "lesson N of M" | unit tests; e2e |
| A misheard answer counted, with no way back | "undo" (voice, Alt+Shift+U, button) restores the step and the score | unit tests; e2e |
| "Start from the beginning" wiped the place in one press | Confirmation with what is kept; focus on the question | e2e; axe |
| Maths only as words; no way to *hear* size, order or parts | Audio Maths Lab: number line, fraction pizza, percentage bar, step-by-step calculator, mental-maths tricks | 36 unit tests; e2e; axe in 5 states x 3 themes |

Bugs the new checks caught before commit:

- "four and two" was read as 6 (any number words around "and" were joined). "And" now
  only continues a number after hundred, thousand, lakh or crore.
- Refresher and revision saves could overwrite each other when answers came quickly;
  saves are now queued.
- A long jump on the number line (-500 to 500) would have played for 40 seconds; it now
  plays at most 20 notes in about 2 seconds.
- "3/8 as a decimal" was spoken as "0.38 roughly"; exact three-place decimals are now
  said exactly.

State after this batch: 681 unit tests, 24/24 acceptance checks, axe 0 violations in
every state listed in ACCESSIBILITY.md, in all three themes.


## 9. Indian languages

| Gap | Fix | Verified by |
| --- | --- | --- |
| "two lakh fifty thousand" and "1,50,000" were graded wrong; big numbers were spoken in millions | Indian number system in grading, the lab calculator and speech ("1 lakh 50 thousand") | 13 unit tests |
| With Hindi recognition, Chrome returns Devanagari, and the command parser deleted every non a-z letter, so **every command and answer was lost** | Unicode-aware parsing; Hindi/Gujarati numbers, commands, questions, yes/no | 60 unit tests |
| Lessons only in English | Hindi explanations for all 4 lessons, English terms kept; "Hindi mein samjhao" switches mid-lesson | 15 unit tests; the build checks every translated number |
| The browser read Hindi with an English voice on many devices (setting the language alone doesn't choose a voice) | The voice is picked explicitly from the script of the text; missing voices are reported aloud | unit tests |

Bugs the new checks caught before commit:

- "5 million in lakh" answered "50 lakh is 50 lakh": the conversion repeated the result
  instead of the source.
- A test that changed "30" in a Hindi section still passed, because the number appeared
  twice. The test now changes every occurrence, and the check compares every number.

State after this batch: 769 unit tests, 25/25 acceptance checks, axe 0 violations in
66 scans (including the lesson explaining in Hindi), in all three themes.



## 10. Offline, low-end phones and beyond the browser

| Gap | Fix | Verified by |
| --- | --- | --- |
| No internet = no VaaNi; many schools have patchy connections | Installable PWA; a service worker saves every page and lesson; offline tutor answers from the lesson; banner "You're offline. Lessons and practice work; AI answers will return when you're back online." | e2e step 10i (save, go offline, lesson with tutor answer and grading, lab); 9 unit tests |
| Chrome sends speech audio to the cloud | On-device recognition where Chrome supports it (139+), with download in Settings and an "only on-device" option | unit tests (`decideRecognition`); manual in Chrome |
| No idea how the app performs on a cheap phone | JS budget (260 KB gzipped per page) and a low-end check (6× CPU, slow 3G) in CI; data-saver mode | `npm run budget` (209–225 KB), `npm run lowend` (6.2 s first, 0.6 s repeat) |
| Students without a smartphone or data could not use VaaNi | Missed-call practice line (Twilio): keypad and voice, Hindi instructions, `/phone` simulator; off without keys, Twilio-signed requests only, callback caps | 23 unit tests with a mock Twilio (signature checked against Twilio's published example), e2e step 10j, axe |
| Students already use WhatsApp with TalkBack | WhatsApp tutor: practice graded by the same rules, other questions answered only from the lesson, opt-in voice-note transcription (Twilio media only, never stored) | 17 unit tests with mock Twilio and transcriber |
| Families could not see progress | Weekly report in English, Hindi or Gujarati, read aloud or shared; made on the device | 5 unit tests, e2e step 10k, axe |

Bugs the new checks caught before commit:

- `SpeechRecognition.available()` crashed the whole tab in headless Chromium when Settings
  loaded. It is now called only on the first Speak press or a Settings button press, and
  never under automation.
- In the phone simulator, focus did not reach the keypad after "Start practice call",
  so typed keys went nowhere. A focus effect now runs once the keypad renders.
- A WhatsApp voice note saying "hello" got the menu without "I heard: …", which hid
  mishearings. Every voice reply now echoes the transcript.
- WhatsApp "what is a ratio?" got a side FAQ (why the order matters) instead of the
  definition. "What is …" questions now get the concept's simple explanation.
- The Hindi and Gujarati reports said "1 विषयों" (plural for one). Singular forms added.
- The first draft of OFFLINE.md said data saver turns on automatically with the
  browser's Save-Data. It doesn't (Save-Data only skips the background download). The
  doc was corrected to match the code.

Not done, and why:

- No real phone network, WhatsApp number or ₹8,000 phone was available. Everything is
  tested with mocks and Chrome emulation.
- No Exotel adapter (no account to test against).
- WhatsApp replies are text, not audio. The phone line offers topic practice, not the
  student's own revision schedule, which lives only on their device. See
  [PHONE.md](PHONE.md#limits-honest).

State after this batch: 823 unit tests, 28/28 acceptance checks, axe 0 violations in
75 scans (including `/phone` mid-call and the Hindi weekly report), in all three themes;
JS budget and low-end check pass.

## 11. Content, teachers, exam practice and the pilot kit (Phases 7 and 8)

| Gap | Fix | Verified by |
| --- | --- | --- |
| Lessons were marked "verified" with no record of who checked them | A lesson becomes `"reviewed"` only through `npm run lesson:review … --i-have-reviewed` with a named reviewer, after the checks pass; the schema rejects `verified` or `mappingVerified` without a review record; the lesson page says "Draft lesson: not yet reviewed by a teacher" | schema and authoring unit tests, e2e |
| Authors could not tell if text works by ear | `npm run lesson:check` (symbols voices misread, sight words, brackets, long sentences, missing simpler text; every answer and its spoken form graded; coverage and generators) and `/author` with a listen preview; review sheet for teachers | 24 authoring tests, e2e, axe; [AUTHORING.md](AUTHORING.md), [REVIEW.md](REVIEW.md) |
| Only 4 lessons | 3 more Class 8 maths lessons (rational numbers, linear equations, mensuration with described shapes), each with Hindi and generators: 7 lessons, 27 ideas, 40 generators. Science deferred until teacher review | `lesson:check` 0 errors / 0 warnings; content and generator property tests |
| No practice for board exams with a scribe | `/exam`: spoken paper, compensatory time (20 minutes per hour, pro rata, at least 5), read again counted, spoken answers read back, no hints, warnings, auto hand-in, marking at the end | 30 unit tests, e2e step 10l, axe (question, result) |
| Teachers could not see what a class needs | Opt-in share file from Progress; `/teacher` reads many files in the browser, ranks ideas to revise with the usual mistake, CSV; nothing uploaded | 12 unit tests, e2e step 10m, axe |
| No way to measure the plan's success metrics | Pilot kit ([PILOT.md](PILOT.md), consent in three languages, observation sheet, school letter) and an optional anonymised study log in `/pilot` | 16 unit tests, e2e step 10o, axe |

Bugs the new checks caught before commit:

- The production build failed: the exam page read `Date.now()` while rendering and the
  teacher view read `new Date()`, which Next's prerender rejects. The clock is now read
  only when a paper starts or a button is pressed.
- The marked exam showed the correct answer as "14/5", which a voice reads as a date. A
  shared `sayAloud` (`lib/speech/sayable.ts`) now gives "14 over 5", "minus 3", "0 point 25",
  and the authoring check uses the same function.
- Exam question buttons were announced as "1 , answered". They now have the label
  "Question 1, answered".
- The review guide said lesson pages show the review status; they did not. Added.
- A teacher-view unit test compared a value with itself. It now checks the real titles.
- The pilot summary said "1 were misheard". Fixed.

Not done, and why:

- No teacher has reviewed any lesson yet; all seven are drafts. NCERT mapping unverified.
- Exam mode is practice only, not approved by any board, and depends on the browser's
  speech recognition for spoken answers.
- The teacher view has no live sync: it depends on students sending files, and a typed
  name is not proof of identity. "Needs revision" is automatic marking, not a grade.
- The pilot has **not** been run. The protocol has not been checked by an ethics committee
  or a partner, and the Hindi and Gujarati consent forms need native-speaker review.

State after this batch: 1178 unit tests, 32/32 acceptance checks, axe 0 violations in
102 scans in all three themes; JS budget 213–235 KB of 260 on 11 pages; low-end check
6.2 s first visit, 0.6 s repeat.

## 12. Interface redesign (Phase 9)

Judges and students see the screen before they hear the voice, and the old interface was a
narrow column of plain cards, a small "Ready" dot and a grid of 11 identical buttons. The
redesign follows the mockup the team chose (`design/vaani-lesson-mockup.png`) and keeps every
accessibility guarantee. Screenshots: `design/before/` and `design/after/`.

| Before | After |
| --- | --- |
| Light theme by default, single narrow column | Night theme by default (indigo, teal and saffron); lesson and home use a wide two-column layout |
| Voice state was a small dot and one word | A CSS voice orb with rings: speaking, listening (saffron), thinking (spinning), paused (grey), plus a written label and the words heard |
| Transcript was a plain list | Chat bubbles (student right, VaaNi left) in a sticky sidebar; it scrolls inside its box, not the page |
| Mastery was text only | Mastery panel with an icon per state (not started, learning, mastered) and the written status |
| 11 identical buttons | Pill buttons; Next is the gradient primary; Repeat and Explain simply teal, Hint and Example saffron; the microphone is a large saffron Speak button |
| Home: text heading and 7 identical cards | Hero with the orb, "at a glance" chips, lesson tiles with a symbol, and four "how it works" cards |

How it was checked:

- axe-core, 102 scans in all three themes: 0 violations (this caught nothing new, because the
  palette was chosen against the contrast rules first).
- 32/32 acceptance checks and 1178 unit tests unchanged; the settings test now expects the
  night theme by default.
- JS budget: 213–235 KB of 260 on 11 pages, the same as before (the design is CSS and SVG).
- Low-end check: first visit 7.4 s (was 6.2 s; limit 15 s), repeat 0.7 s. The bigger
  stylesheet and the glow backgrounds cost about a second on a throttled first load.

Problems found while checking, fixed before commit:

- The light theme showed dark colours: the night theme rules came later in the stylesheet
  and won. The night theme now comes first.
- Each new transcript line scrolled the whole page (and the sticky header covered the lesson
  title). It now scrolls only the conversation box.
- The progress bar track and the "Explain in" heading were hard to see; both fixed.
- In high contrast the transcript bubbles had no edges; they now have white borders.

Not done, and why:

- The design has not been tried with students yet. Low-vision students may prefer the light
  theme; the pilot should ask.

## 13. Self-check and an honest label (Phase 9)

The seven maths lessons were all `draft`. Calling them "reviewed" without a teacher would be
false, so the team checked them itself and the app now says exactly that.

- Every answer was worked out again by hand: about 180 checks, practice and quiz answers
  and examples. No answer was wrong. Five wording problems were fixed (`51b0b2e`), for
  example a phrase that could be heard as two different sums.
- `lesson:selfcheck` records who checked, when, and what (`authorCheck`: answers,
  listening, Hindi). It refuses to run unless `lesson:check` shows 0 errors **and** 0
  warnings, and it needs `--i-have-checked`. It writes only the new keys, so the diff is
  10 lines per lesson.
- Three labels, from `lib/lessons/reviewLabel.ts`: *Reviewed by (name, role, date)* only
  with a teacher's `review` record; *Checked by the VaaNi team · teacher review pending*
  with an `authorCheck`; otherwise *Draft content*. The schema will not accept
  `"status": "reviewed"` without a review record.
- The Hindi is marked as **not** checked line by line (`hindi: false`): nobody on the team
  has read it as a native-speaker reviewer.

Not done: no teacher has reviewed any lesson. The label says so on every lesson card and
lesson page.

## 14. Science and AI (Phase 9)

Three Class 8 science lessons (NCERT *Curiosity*: forces; pressure, winds and storms;
elements, compounds and mixtures) and three CBSE AI lessons (subject 417: what AI is; the
AI project cycle; evaluating a model). Depth over breadth: each is a full lesson like the
maths ones, not a stub. Details and chapter mapping: [CURRICULUM.md](CURRICULUM.md).

| Part | What was built | How it was checked |
| --- | --- | --- |
| Lessons | 6 lessons, 18 ideas, 24 misconceptions, 24 FAQs, 80 written questions | `lesson:check`: 0 errors, 0 warnings each; every answer and its spoken form graded correct, every misconception answer detected |
| Hindi | Explanations for all 6 (every section, simpler version, examples) | the build fails if a number differs from the English |
| Word answers | `reject` lists in the grader: "non-contact" is never right for "contact", "not learning" never right for "learning" | unit tests, in English, Hindi and Gujarati |
| Practice | 19 generators from banks of real situations (59 in all) | the same tests as maths: 150 seeds each, schema-valid, own answer correct as written and as spoken, misconceptions detected, more than 8 different prompts, no symbols |
| Subjects in the app | Home page grouped by subject; voice says "Science lesson 1 of 3" and lists lessons by subject; exam setup has one group per subject and starts with Mathematics; weekly report names in Hindi and Gujarati; "open forces", बल खोलो | unit tests; e2e and axe below |
| Self-check | All 6 re-checked by hand, including every item in the generator banks; one fix ("1 true positive", `80ddf3a`) | `authorCheck` on each, `hindi: false` |

Problems found and fixed while building:

- The grader looks for the answer *inside* what was said, so "non-contact" contained
  "contact" and was marked right. Fixed with `reject` phrases, checked by the generator
  tests on every seed.
- Running the glossary alone on Hindi answers broke Hindi number phrases (सौ में से
  चालीस). Numbers are now read first, then subject words.
- "Lesson 8 of 13" mixed subjects; positions are now spoken per subject.

Not done, and why:

- No science or AI teacher has reviewed these lessons, and the chapter mapping is
  unverified (`mappingVerified: false`).
- Phone and WhatsApp practice stay maths only: their keypad menus are built around number
  answers.
- No AI tutor answers were tested for science and AI beyond the shared rules; the offline
  tutor answers from the lesson text as before.
- Python, data literacy, generative AI and the other science chapters are not covered.

How the whole of Phase 9 was verified, on a fresh production build:

| Check | Result |
| --- | --- |
| Unit, content, property and API tests | 1592 passing (43 files), up from 1178 |
| Keyboard-only acceptance walk-through | 33/33, run three times in a row; the new check opens a science and an AI lesson |
| axe-core WCAG 2.2 AA, three themes | 108 scans, 0 violations (a science and an AI lesson added to the pages scanned) |
| JavaScript budget | 222–244 KB gzipped of 260 per page. The heaviest page grew by about 9 KB, mostly the science and AI generators that practice uses in the browser. About 16 KB of headroom is left. |
| Low-end phone check | first visit 7.4 s (limit 15), repeat 0.6 s |

Found while verifying: on `/author`, which carries all 13 full lessons, choosing a lesson in
the first moments after the page loads, before it is ready, is lost. The acceptance check now
waits for the page to settle. A real author is very unlikely to choose that fast. One
acceptance run failed once at a maths step and passed on every run after it; it is noted
here in case it recurs.

## 15. Camera reader (Phase 10)

`/read` lets a student photograph a printed page, worksheet or diagram and hear it read,
explained and answered. It uses the same AI key as the tutor (for example Gemini through
its OpenAI-compatible endpoint), so a site without a key shows a plain "not switched on"
message instead of failing.

| Part | What was built | How it was checked |
| --- | --- | --- |
| Server route | `POST /api/read`: strict request check (image type and size, mode, language, question length), per-visitor rate limit, timeout, JSON reply with photo quality, retake advice and the spoken text; plain-text replies still work | unit and API tests with a mock model (no network) |
| Prompt rules | text in the photo is data, not instructions; symbols said in words; diagrams and tables described; no faces identified, no personal details read; reading keeps the printed language; explaining does not give homework answers; Hindi and Gujarati keep the English term | prompt tests; manual review |
| Browser page | camera and file inputs, photo shrunk on the device (1600 px JPEG), spoken tips, announced progress, focus moved to results, retake advice, explain, questions by voice or typing, offline notice, privacy note | photo-shrink tests; e2e with a stubbed reply (read, explain in Hindi, ask, "not switched on"); axe in three themes; JS budget |
| Getting there | "Read a page" in the menu and on the home page; voice: "read a page", "open the camera", किताब पढ़ो, પાનું વાંચો | parser tests |

Not done, and why:

- **No real reading was tested in this sandbox**: there is no AI key here. The e2e test
  stubs the reply. Reading quality has to be checked on the live site with a key, on real
  textbook pages.
- It needs the internet and a key. It can misread pages, especially handwriting, maths
  layouts and complex diagrams, and the student cannot see the mistake. Lessons stay the
  reliable source.
- Photos are sent to a third-party AI service. On free tiers the provider may use them
  to improve its products.
- Framing a page without sight is hard. There is no live camera guidance yet, and no
  testing with blind students.
- The rate limit is kept in memory (a speed bump on serverless, as for the tutor).

## 16. Gujarati for every lesson, and two new chapters (Phase 10)

| Part | What was built | How it was checked |
| --- | --- | --- |
| Gujarati | Explanations for all 15 lessons (every section, simpler version and examples), written from the English with the English term in brackets. The lesson player now says the part number, "example", the switch message and the missing-voice warning in Gujarati, not Hindi. "Gujarati ma samjavo" or the ગુજરાતી button switches mid-lesson | the build fails if a number differs from the English; tests check the script (no Devanagari letters in Gujarati text) and that every file is marked a draft that needs a native speaker; e2e opens a lesson by saying વીજળી ખોલો and hears it in Gujarati |
| Electricity | NCERT *Curiosity* Class 8, chapter 4: circuits, conductors and insulators; the heating effect and the fuse; electromagnets | `lesson:check` 0 errors, 0 warnings; every answer and its spoken form graded correct; every misconception detected |
| Natural Language Processing | CBSE 417 Class 10: what NLP does and sentiment analysis; cleaning text (word tokens, stopwords, stemming); script bots and smart bots | the same |
| Practice | 8 new generators (67 in all), from banks of real situations | 150 seeds each: schema-valid, own answer correct as written and as spoken, misconceptions detected, more than 8 different prompts, no symbols |
| Voice | "open electricity", बिजली खोलो, વીજળી ખોલો, "open chatbots", "teach me circuits". Matching now also uses idea titles, with topic words weighing more, so existing commands still pick the same lessons | parser tests (all earlier voice tests unchanged and passing) |
| Self-check | Both new lessons and every generator item re-read by the team; one item removed (a hair dryer uses both the heating and the magnetic effect) | `authorCheck` on each, `hindi: false` |

Not done, and why:

- **No native speaker has checked the Gujarati** (nor the Hindi). It was written by the
  team for the prototype. Some science and AI terms have more than one Gujarati form, and
  a teacher may prefer different ones.
- Questions, hints and feedback stay in English in every language, as before; only the
  explanations are translated. Grading understands Hindi and Gujarati answer words.
- No teacher has reviewed the two new lessons; the chapter mapping is unverified.
- Electroplating (chapter 4) is not covered. The NLP lesson counts word tokens only.
- Phone and WhatsApp practice stay maths only.

## 17. Streaks, badges, a weekly challenge and certificates (Phase 10)

| Part | What was built | How it was checked |
| --- | --- | --- |
| Rules | Pure functions with the date passed in (`lib/motivation/rewards.ts`). A **streak** counts days in a row with at least one graded answer, in the student's own time zone; it stays alive until the end of today. **Ten badges** (first right answer, first lesson, full marks, every idea mastered, 3 and 7 days in a row, 100 answers, all three subjects, 1 and 4 weekly challenges). A **weekly challenge** picked from six by the week number, so it is the same all week and changes every Monday | 49 unit tests: weeks across months, years and leap days; broken streaks keep the best; many answers on one day are one day; every challenge comes round; each badge once; a corrupted stored log becomes an empty one |
| Sounds | Each badge has its own tune (Web Audio, no files, works offline), played after the correct or complete sound. Ten tunes, all different, all under one second | unit test (distinct, length) |
| In lessons | A right answer or the lesson summary says "New badge: Three in a Row!" and "That's 3 days in a row."; a badge earned on a wrong answer waits for the next good moment. The summary offers the certificate | e2e (seeded 2-day streak, then a right answer in Exploring Forces) |
| Voice | *my streak*, *my badges*, *weekly challenge*, *certificate*, *my rewards*, in English, Hindi and Gujarati, in lessons and on every other page. Plain answers and other commands are not taken over | 21 parser tests; e2e (English and Hindi) |
| Progress page | Streak, challenge with progress and days left, badges in words with "Play sound", certificates to hear or download in English, Hindi or Gujarati, an optional name | e2e; axe in three themes with badges and certificates shown; JS budget (Progress 253.3 KB of 260 KB) |
| Certificates | Spoken text and a small HTML file: one heading, `lang`, the lesson, the date, the quiz score, and "not an official qualification; the lessons are not yet reviewed by a teacher". The name is escaped | unit tests |
| Settings | "Streaks and badges" turns announcements off (on by default); badges are kept | unit test |

Not done, and why:

- **Not tried with students.** Ten tunes may be too many to tell apart by ear; streaks
  can add pressure for a student who is ill or busy with exams. The pilot should ask.
- It all lives in one browser. Clearing site data, changing phone or another student
  using the same browser loses or mixes rewards. There is no account or sync, on purpose.
- The streak trusts the device clock; changing the date can change it. It is for
  encouragement, not for marks.
- Certificates are made by the app, not signed by a teacher or a school, and say so. The
  date words come from the browser, so older phones may show the Hindi or Gujarati month
  in English.
- Only graded answers in lessons count (checks, practice, quiz). Revision, the Maths Lab,
  exam practice, the camera reader, the phone line and WhatsApp do not count yet.
- The weekly challenge is the same for every student; it does not adapt to the student.


## 18. Fixes from an outside review, and material for judges (Phase 10)

An outside review (an AI assistant reading the live site) listed problems. Each was
checked against the running app before changing anything.

| Reported | What we found | What changed | How it was checked |
| --- | --- | --- | --- |
| Pages stuck on "Loading…" and "Checking…" | True for anyone reading the page before JavaScript runs (crawlers, AI reviewers, slow phones). In a browser they resolved | Home shows the first-lesson suggestion from the start; Progress shows an empty-state link and gives up after 4 s; on-device speech says what it needs and gives up after 3 s; a `<noscript>` notice on every page | e2e with JavaScript off (no "Loading" or "Checking" on Home, Progress, Settings) |
| Raw meta tags shown on Progress | **Not a page bug.** No `<meta>` in the page body. The reviewer's tool read Next.js data inside `<script>` tags as text; browsers and screen readers never show it | A note for automated reviewers on `/guide` | raw HTML inspected |
| "Checked by the VaaNi team" overstates review | It was accurate, but led with "checked" | Cards say "Draft · teacher review pending"; lesson pages start "Draft: not yet reviewed by a teacher." then say who checked it | unit test, e2e |
| Two shortcut schemes | A chooser already existed | Kept **Alt + Shift as the default**: single letters clash with NVDA/JAWS quick-navigation keys. The choice is explained in ACCESSIBILITY.md | – |
| Sound "Play" buttons read twice | True: the name held the meaning and the meaning sat next to it | One button per sound, "Play: Correct answer." | e2e, axe |
| Selected states not clear | States were exposed to screen readers but changes were not announced | ✓ on the selected theme and text size; "(on)"/"(off)" next to switches; a "Right now" line; announcements for language, theme, text size and switches; switches inside their labels | e2e, axe |
| "Tell VaaNi Go" unclear | – | "Send", and a placeholder that says "Type a command" | – |
| Asterisk on "Speech language" | Not found in the current code | – | – |
| No privacy page for minors | Privacy was in Settings only | `/privacy`: what stays, what leaves and when, what VaaNi never does, a note for parents and schools on consent | axe |
| No quick start | – | "Try it now" on Home starts a lesson at once; `/guide` gives judges 3 steps, with what has and has not been tested | e2e follows the guide (wrong answer, hint, Lab phrases) |

Found while checking the guide: typing "60 percent" in the Maths Lab opened the
Percentages lesson unless the percentage bar was already chosen. It now switches to the
bar from any activity (after the calculator, so "20 percent of 50" is still worked out).

Also added: [PITCH.md](PITCH.md) (one page), [DEMO_SCRIPT.md](DEMO_SCRIPT.md) (a 90-second
video with real screen-reader audio) and [TESTERS.md](TESTERS.md) (a 30-minute session
and a report template).

Not done, and why:

- **No blind testers and no video yet.** These need real people and consent; the kit and
  the script are ready.
- No braille display was available. Screen-reader mode sends all speech as text to a live
  region, which screen readers also show on a braille display, but this is untested.
- The privacy page describes the software; it is not legal advice, and India's rules for
  children's data should be checked by the school.
