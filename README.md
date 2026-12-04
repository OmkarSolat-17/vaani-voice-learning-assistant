# VaaNi — Voice-First Learning Companion

> **Learn by listening. Understand by speaking.**

VaaNi is a voice-first, screen-reader-friendly tutor for **visually impaired
students in Classes 8–10** in India, in **mathematics, science and artificial
intelligence**. It explains each idea out loud, answers the
student's own questions *from the lesson*, checks understanding with a short question
after every explanation, tracks mastery concept by concept, and remembers exactly where
the student stopped.

Everything works **by keyboard and screen reader alone**, even with no microphone, no
speech recognition and no AI provider.

![status](https://img.shields.io/badge/status-prototype-orange) ![tests](https://img.shields.io/badge/unit%20tests-2637%20passing-brightgreen) ![wcag](https://img.shields.io/badge/axe%20WCAG%202.2%20AA-0%20violations-brightgreen) ![license](https://img.shields.io/badge/license-MIT-blue)

**Judges and teachers:** open **`/demo`** (or say "judges demo") to hear Asha's three
moments in under 3 minutes: an Audio Graph, a sign slip caught while solving out loud,
and the same lesson in Gujarati. Every VaaNi line in the demo comes from the real
engines. Then press **Try it now**, or follow the 3-step guide at `/guide`. No account needed. One-page pitch: [docs/PITCH.md](docs/PITCH.md).
Demo day (3-minute script, checklist, backup plan, likely questions, 90-second video):
[docs/DEMO_SCRIPT.md](docs/DEMO_SCRIPT.md). Slides: [docs/VaaNi_pitch.pptx](docs/VaaNi_pitch.pptx)
(speaker notes included; rebuild with `python3 scripts/make_slides.py`). Teachers and
researchers: `/teachers`. Tester kit: [docs/TESTERS.md](docs/TESTERS.md). Reaching schools,
teachers and testers: [docs/OUTREACH.md](docs/OUTREACH.md). How children's
data is handled: `/privacy`.

---

## What a session looks like

```
VaaNi:   What is a percentage? Percent means per hundred... Say next, or ask me anything.
Student: why do we divide by 100?                      (voice, or typed)
VaaNi:   Because percent means out of one hundred. 25 percent is really 25 over 100...
VaaNi:   Let's check you've got it. In your own words, what does 40 percent mean?
Student: explain it more simply
VaaNi:   Imagine a box with 100 sweets. If you take 30, you have taken 30 percent...
Student: 4
VaaNi:   Not quite. Percent means out of one hundred. So 40 percent means 40 out of how many?
Student: 40 out of 100
VaaNi:   Correct! 40 percent means 40 out of every 100.      (sound cue + vibration)
          ...close the tab, come back tomorrow...
VaaNi:   Welcome back. Let's continue. Percent as a fraction and a decimal...
```

This exact walk-through is automated in [`scripts/acceptance.py`](scripts/acceptance.py)
and runs in CI.

## The Adaptive Voice Learning Loop

```
 listen ──► ask (voice / keyboard) ──► intent + misconception detection
   ▲                                              │
   │                                              ▼
 resume ◄── save ◄── mastery update ◄── evaluate ◄── verification question
 (exact concept)        (rules)        (deterministic)    ▲
                                                          │
                              simpler explanation / worked example
```

- **Grounded tutor.** Answers come from the lesson's FAQ, explanations, simpler
  versions and worked examples. With an LLM configured, the model is given *only* the
  lesson as context and told to say "that's not in this lesson" rather than invent.
  Without one, the on-device tutor answers from the lesson text.
- **Deterministic grading.** Answers are graded by rules (spoken numbers like
  "twenty five", "point two five", "three by four", tolerances, accepted phrasings).
  The LLM never grades.
- **Misconception detection.** Known wrong answers (e.g. `2.5` for "25% as a decimal" →
  *divided by ten instead of a hundred*) trigger targeted remediation, then a retry.
- **Rule-based mastery** per concept (see [docs/MASTERY.md](docs/MASTERY.md)) drives
  "needs revision", the Continue Learning card and the end-of-lesson recommendation.
- **Endless fresh practice.** 23 seeded question generators (every concept) give new
  numbers on "more practice", and after a misconception VaaNi asks one more question
  that can reveal the same mistake. Wrong answers are computed from the misconception
  itself, so detection works on generated questions too.
- **Prerequisite repair.** Stuck on an idea (two wrong in a row)? VaaNi offers a
  three-minute refresher on the earlier idea it builds on (from the prerequisite lesson),
  then comes back with a new question. "Back to basics" starts one any time.
- **Warm-up.** Up to four quick questions before a lesson; ideas already known are
  skipped, and the summary compares warm-up and quiz ("up 55 points").
- **Daily revision.** Spaced revision (Leitner boxes: 1, 3, 7, 14, 30 days) on the
  `/revise` page: "You have 3 quick revision questions today. About 2 minutes."
- **Always knows where it is.** Each page introduces itself when it opens ("Understanding
  Percentages, lesson 2 of 4. The Start lesson button is next: press Tab, then Enter."),
  focus lands on the new heading, and sections say "Section 3 of 4". Misheard? Say
  "undo" (or "that's not what I said") and the last answer doesn't count. Restarting a
  lesson or clearing progress always asks first.
- **Audio Maths Lab** (`/lab`, or say "open maths lab"). Maths you can hear, built with
  Web Audio (no files, works offline):
  - *Number line*: pitch rises and the sound moves from left to right as numbers grow;
    zero clicks, every ten chimes. Arrow keys or "move 3 right"; "where am I" → "At 7."
  - *Fraction pizza*: "cut into 8, take 3" plays one tone per slice; "compare 3/4 and
    2/3" plays two tone bars and explains with a common denominator.
  - *Percentage bar*: a rising tone with ticks at 25, 50 and 75 percent.
  - *Step-by-step calculator*: "15 percent of 800", "2 thirds plus 1 quarter",
    "cost 400, sold for 500"… then "next step", "repeat step", "why?".
  - *Mental-maths tricks*: times 11, squares ending in 5, 10 percent and more, with
    drills and streaks.
  - *Audio Graphs*: "plot y = 2x + 1" plays the line and finds where it crosses the axes;
    walk along it with the arrow keys.
  - *Bar charts*: "bar chart 12, 18, 9, 15, 6" plays one note per bar (a higher note for a
    taller bar). Then ask "mean", "median", "mode", "range" or "tallest", and VaaNi says
    the working, not just the answer (also औसत, મધ્યસ્થ, બહુલક…). Arrow keys or "right"
    step bar by bar. Statistics lessons open their charts here with `/lab?bars=12,18,9`.

## Quick start

```bash
git clone https://github.com/krishnakumarmaurya0897-dev/vaani-voice-learning-assistant
cd vaani-voice-learning-assistant
npm install
cp .env.example .env.local      # optional — works without any key
npm run dev                     # http://localhost:3000
```

Voice input needs a browser with the Web Speech API (Chrome or Edge). Firefox and
Safari work fully with typing and the screen reader.

**Put it online for free:** [docs/DEPLOY.md](docs/DEPLOY.md) walks through GitHub and
Vercel's free Hobby plan step by step (about 15 minutes, no AI key or credit card needed).

### Tutor provider (`LLM_PROVIDER`)

| Value | What happens | Needs |
| --- | --- | --- |
| `openai` (default) | Any OpenAI-compatible endpoint (OpenAI, Groq, OpenRouter, Gemini's OpenAI endpoint) | `LLM_API_KEY`, optional `LLM_BASE_URL`, `LLM_MODEL` |
| `ollama` | Local model via Ollama's OpenAI-compatible API | Ollama running; `LLM_MODEL` (default `llama3.1`) |
| `mock` | Canned streaming reply — for demos and tests | nothing |
| `offline` / `none` | No LLM; the on-device tutor answers from the lesson | nothing |

If `openai` is selected without a key, or the provider fails or times out
(`LLM_TIMEOUT_MS`, default 20 s), VaaNi falls back to the on-device tutor and tells the
student in plain words: *busy* when the free tier's limit is reached (429 or 503), *taking
too long* when the AI has said nothing within 8 seconds (a listener cannot see a spinner),
and if the AI stops part-way the lesson's answer finishes the reply. The browser also gives
up after 15 seconds of silence. The page reader says when the free limit is used up and
reassures every 15 seconds while a photo is read. Keys are only ever read on the server.

### Scripts

| Command | Does |
| --- | --- |
| `npm run dev` / `build` / `start` | Next.js dev server / production build / serve |
| `npm run check` | typecheck + lint (0 warnings) + unit tests |
| `npm test` | 2637 Vitest unit, content, property and API tests |
| `npm run e2e` | Keyboard-only acceptance walk-through, 46 checks (needs a running app + Playwright) |
| `npm run a11y` | axe-core WCAG 2.2 AA scan of every page in all three themes (141 scans) |
| `npm run budget` | Fails if any page loads more than 260 KB of gzipped JavaScript |
| `npm run smoke -- <url>` | 30-second check of a running site: every page, whether Gemini or the lesson answers, the reader's key, the recorded voice (`--expect-ai` fails without the AI) |
| `npm run lowend` | Lesson load time with a 6× slower CPU and slow 3G (a ~₹8,000 phone) |
| `npm run lesson:check` | Checks every lesson for the ear (symbols, sight words, long sentences) and grades every answer, also as spoken ([docs/AUTHORING.md](docs/AUTHORING.md)) |
| `npm run lesson:sheet -- <id>` | Printable review sheet for a teacher |
| `npm run lesson:selfcheck -- <file> …` | Records the authors' own check (every answer re-worked, every line read by ear); the lesson stays a draft ([docs/AUTHORING.md](docs/AUTHORING.md)) |
| `npm run lesson:review -- <file> …` | Records a teacher's sign-off; the only way a lesson becomes "reviewed" ([docs/REVIEW.md](docs/REVIEW.md)) |
| `npm run lesson:stats` | Minutes of teaching audio and number of questions per lesson |
| `npm run voice:record -- --dry-run` | Plans the natural recorded voice; without `--dry-run` (and with `GEMINI_API_KEY`) records it once, before deploying ([docs/VOICE.md](docs/VOICE.md)) |

E2E setup: `pip install playwright && python -m playwright install --with-deps chromium`,
then `LLM_PROVIDER=offline npm start` in another terminal.

## Status

Verified by running it — not by the presence of files. Details in
[docs/AUDIT.md](docs/AUDIT.md).

| Area | Implemented | Partial | Missing | How it was verified |
| --- | --- | --- | --- | --- |
| Build & CI | typecheck, lint (0 warnings), unit tests, build, e2e + axe job | | | `npm run check && npm run build` locally; CI config |
| Lesson player | welcome → sections (with worked examples) → checks → recap and common mistakes → practice → quiz → summary, resume; **Talk freely**: an optional conversation about the lesson (say "talk freely" or press the button; "back to the lesson" returns to the exact step), in English, Hindi or Gujarati | Talk freely with the AI is untested live (offline replies are tested) | | e2e acceptance |
| Voice | STT/TTS adapters, **natural recorded voice** for the demo, home sample and demo lesson (recorded once with Gemini TTS, under 25 MB, browser voice as fallback, switch in Settings; [docs/VOICE.md](docs/VOICE.md)), sentence streaming, pause/resume, stop, speed, volume, earcons incl. "your turn", recogniser alternatives + misheard-answer confirmation | hands-free mode (experimental); recordings not made or heard yet (run `voice:record`) | server-side STT/TTS | unit tests; manual in Chrome |
| Commands | lesson: next, go back, where am I, repeat, read the question, spell it, simplify, example, hint, skip, more practice, back to basics, warm up, quiz me, pause, resume, stop, slower, faster, louder, quieter, help; undo; every other page: continue, revision, maths lab, open <topic>, list lessons, how am I doing, settings, home; anywhere: my streak, my badges, weekly challenge, certificate, my rewards; lab: move 3 right, where am I, cut into 4 take 3, compare 3/4 and 2/3, 60 percent, next step, why, trick 2, hint, skip; the same in Hinglish, Hindi and Gujarati (*aage*, *phir se bolo*, *samajh nahi aaya*, *pharithi*, प्रतिशत खोलो) | Indian-language phrase lists await native-speaker review | | parser tests, e2e |
| Onboarding | one-minute audio tour with mic test, blocked-microphone coach per platform, replay from Settings | | | unit tests, e2e |
| Tutor | grounded prompts, NDJSON streaming, abort, timeout, rate limit, zod validation, prompt-injection defences, offline fallback | | moderation API | API tests with mocks, curl |
| Grading | numeric + spoken numbers incl. lakh/crore and 1,50,000, Hindi/Gujarati numbers (सौ में से चालीस, ૧૫૦), fractions, tolerance, accepted phrasings, misconceptions | free-text conceptual answers (keyword-based) | | evaluator + number tests; generators property-tested over 150+ seeds each |
| Practice | 109 generators (82 maths, 27 science and AI), more practice, targeted follow-up after misconceptions, warm-up (pretest) with skipping and before/after comparison | | | unit + property tests, e2e |
| Mastery & recommendation | per-concept score/status, next-step reasons, spaced revision (Leitner) with daily `/revise` session, prerequisite repair via `buildsOn` | | | unit tests, e2e |
| Audio Maths Lab | sonified number line (pitch + stereo, slider), fraction pizza and comparison, percentage bar, step-by-step calculator with reasons, mental-maths tricks with streaks, Audio Graphs, bar charts with mean, median, mode and range explained step by step | | user testing with blind students | unit tests, e2e, axe |
| Progress | IndexedDB v2 with migration from v1, memory fallback + warning, clear data | | cross-device sync | unit tests, e2e reload |
| Curriculum | 21 lessons, 80 ideas, 332 questions, 136 minutes of teaching audio along the lesson path (165 with simpler retellings and extra examples), each with Hindi and Gujarati, zod-validated, checked by the team (`authorCheck`) except the 6 newest maths lessons, whose self-check is still to be recorded. 88 worked examples are spoken inside the sections, and a recap with common mistakes comes before practice. **Mathematics** (13): Class 8 fractions & decimals, percentages, ratio & proportion, profit/loss/discount, rational numbers, linear equations, mensuration as described shapes; Class 9–10 linear equations in two variables (with Audio Graphs), coordinate geometry, polynomials, statistics (bar charts you can hear; mean, median and mode), quadratic equations, trigonometry. **Science** (4, NCERT *Curiosity* Class 8): forces; pressure, winds and storms; elements, compounds and mixtures; electricity, its heating and magnetic effects. **Artificial Intelligence** (4, CBSE subject 417): what AI is; the AI project cycle; evaluating a model; natural language processing | science and AI answers are words, graded with accept and reject lists | teacher review (all 21 are drafts); curriculum mapping unverified; phone and WhatsApp practice are maths only | schema tests, `lesson:check` (0 errors, 0 warnings), 109 generators over 150 seeds each, every answer and its spoken form checked against the evaluator |
| Authoring & review | `lesson:check` (write-for-the-ear rules, grading, coverage, generators), `/author` with listen preview and draft check in the browser, review sheet, `lesson:review` sign-off, review status on every lesson page | | a real teacher's review | unit tests, e2e, axe; see [docs/AUTHORING.md](docs/AUTHORING.md), [docs/REVIEW.md](docs/REVIEW.md) |
| Exam practice | `/exam`: spoken paper over chosen lessons, timed / extra time (PwBD rule: 20 minutes per hour, pro rata, at least 5) / untimed, read again (counted), spoken answers read back before saving, no hints, time warnings, auto hand-in, marked only at the end with spoken answers, history on the device | | board approval (practice only) | 30 unit tests, e2e, axe |
| Teacher view | student saves an opt-in share file from Progress; `/teacher` opens many files in the browser, ranks the ideas the class needs to revise with the usual mistake and section to reteach, saves a CSV; nothing uploaded | | live sync; identity checks | unit tests, e2e, axe |
| Pilot kit | [docs/PILOT.md](docs/PILOT.md) protocol, consent in English/Hindi/Gujarati, observation sheet, school letter; optional anonymised study log in `/pilot` (code, not name; no words kept) with summary and CSV | consent translations are drafts | **the pilot itself has not been run** | unit tests, e2e, axe |
| Accessibility | landmarks, skip link, focus management, live regions, shortcuts, screen-reader mode, themes, text sizes | | | axe (0 violations, 3 themes); **screen-reader testing still needed** |
| Offline & low-end phones | installable PWA, every page and lesson saved, offline tutor and grading, clear offline banner, data saver, on-device speech recognition (Chrome 139+), JS budget and low-end check in CI | | test on a real ₹8,000 phone with TalkBack | e2e (offline lesson), budget, lowend; see [docs/OFFLINE.md](docs/OFFLINE.md) |
| Phone & WhatsApp | missed-call practice line (Twilio, keypad and voice, Hindi instructions), `/phone` simulator, WhatsApp tutor (practice + lesson-grounded answers, opt-in voice-note transcription); off without keys, signed requests only | | real network test; Exotel adapter; spoken WhatsApp replies | unit tests with mock Twilio, e2e (simulator), axe; see [docs/PHONE.md](docs/PHONE.md) |
| Camera reader | `/read`: photograph a page, worksheet or diagram (phone camera or a file); shrunk on the device and read by a vision model; spoken in the printed language with symbols said in words and diagrams and tables described; "Explain this page" and questions by voice or typing in English, Hindi or Gujarati; tells the student how to retake a blurred, dark or cut-off photo; text in the photo is treated as data, not instructions; off without a key, with a plain message | reading quality depends on the model and the photo | offline reading; testing with blind students (framing a page without sight is hard) | 19 unit and API tests with a mock model, 11 voice-command tests, e2e with a stubbed reply, axe |
| Motivation | daily streak (days with at least one answer, in the student's own time zone), 10 badges each with its own short tune ("Play sound" to learn them by ear), a weekly challenge that changes every Monday, a certificate for each finished lesson to hear or download (English, Hindi, Gujarati; optional name); new badges are spoken after a right answer or the lesson summary, never on top of "not quite"; voice: *my streak*, *my badges*, *weekly challenge*, *certificate*, *my rewards*, मेरी स्ट्रीक, મારા બેજ; can be turned off in Settings | badge tunes are untested with blind students (are they distinct enough? motivating or distracting?) | sync across devices; a teacher or school signing certificates | 49 unit tests, e2e (seeded streak, voice in English and Hindi, badge spoken in a lesson, Progress panel, certificate file), axe |
| Weekly report | English / Hindi / Gujarati summary for a parent or teacher, read aloud, share, copy, download; made on the device | Hindi/Gujarati wording awaiting native-speaker review | | unit tests, e2e, axe |
| Indian languages | Hindi and Gujarati explanations for all 21 lessons; **a whole lesson in Hindi or Gujarati** (questions, answers and feedback too, graded with the same key) for linear equations in two variables, and **fully in Gujarati** for Class 8 linear equations and percentages too (3 lessons); Gujarati and Hindi answers such as *પોણું*, *3 બટા 4*, *સોમાંથી ચાલીસ*, *ઓછા ત્રણ* and *एक चौथाई* are understood; "Hindi mein samjhao" / "Gujarati ma samjavo" mid-lesson switch, voice chosen by script, `lang` on translated text, build fails if a translated number differs | Hindi/Gujarati UI strings (home page), all drafts awaiting native-speaker review | a natural Indian voice for everything (the recorded voice covers chosen lines only, [docs/VOICE.md](docs/VOICE.md); live options evaluated in [docs/LANGUAGES.md](docs/LANGUAGES.md)) | unit tests, e2e (a whole lesson in Gujarati) |

## Accessibility

- **Screen-reader mode** silences VaaNi's own voice and sends everything to an
  `aria-live` region, so NVDA / JAWS / VoiceOver / TalkBack read it in the student's
  own voice — two voices never talk over each other.
- **Never stuck, never lost**: say *where am I*, *go back*, *read the question*,
  *spell it* (numbers digit by digit) or *what can I say* at any moment. Outside lessons,
  the **Tell VaaNi** bar takes spoken or typed commands: *continue*, *open percentages*,
  *how am I doing*.
- **Misheard answers are confirmed, not graded**: if the recogniser is unsure, or another
  hypothesis would grade differently, VaaNi asks "I heard 2.5. Is that right?" first.
- **Screen-reader-safe shortcuts**: Alt+Shift+M talk, N next, B back, W where am I,
  R repeat, S simplify, E example, H hint, P pause, Q quiz, T type, +/− speed, ? help;
  Esc stops. Alt+Shift chords don't collide with NVDA/JAWS browse-mode keys and work in
  the answer box; single letters are an option; all can be turned off (WCAG 2.1.4).
  Hold **Space** in the empty answer box to talk.
- **First-run audio tour** with a microphone test, and step-by-step help (TalkBack,
  iPhone, Chrome, Safari) when the microphone is blocked.
- **Sound cues** with a "Learn the sounds" guide in Settings, and a gentle break
  reminder after 25 minutes.
- Every spoken line is also shown as text; every voice action has a button and a typed
  equivalent; nothing auto-plays until the student presses Start, and Esc always stops.
- **Designed to impress, built to be heard**: a night theme (indigo with teal and saffron)
  by default, with a voice orb that shows when VaaNi is speaking, listening or thinking, a
  chat-style transcript and a mastery panel. Light and high-contrast (black/yellow) themes
  are one setting away; three text sizes; animations stop under reduced motion. The look is
  pure CSS and SVG, so no extra JavaScript: every page stays under the 260 KB budget.
- **Streaks and badges you can hear**: a daily streak, a weekly challenge and ten
  badges, each with its own short tune. VaaNi announces a new badge after a right answer
  or at the end of a lesson; ask *my streak*, *my badges* or *certificate* at any time.
  Each finished lesson gets a certificate to hear or download as a simple, accessible web
  page. Announcements can be turned off; everything is also shown in words on Progress.
- **Indian languages** (experimental): say commands and answers in Hindi, Hinglish or
  Gujarati, and *Hindi mein samjhao* to hear the lesson explained in Hindi, with the
  English term kept: "प्रतिशत (percent)". Numbers work the Indian way: *two lakh fifty
  thousand*, 1,50,000. See [docs/LANGUAGES.md](docs/LANGUAGES.md).

- **Works offline and on cheap phones**: install it, save it once, and lessons, practice,
  revision and the lab work with no internet ([docs/OFFLINE.md](docs/OFFLINE.md)).
- **No smartphone needed**: a missed-call practice line for keypad phones, a WhatsApp
  tutor, and a weekly report for parents in Hindi or Gujarati
  ([docs/PHONE.md](docs/PHONE.md)).

What was tested automatically and what still needs human testing is listed honestly in
[ACCESSIBILITY.md](ACCESSIBILITY.md).

## Privacy and responsible AI

- No accounts. Progress lives only in the browser (IndexedDB). VaaNi never records,
  uploads or stores audio. **Note:** speech recognition is done by the browser; in Chrome
  and Edge the Web Speech API sends the audio to Google/Microsoft to transcribe it, and
  VaaNi only receives the text. Typing avoids this entirely, and so does **on-device
  recognition** (Chrome 139+, Settings → Download speech for offline use). (Earlier
  versions of this README wrongly said audio never left the device.)
- The phone line and WhatsApp tutor are **off unless a school sets keys**. Phone numbers
  are only used as hashed rate-limit keys and are never stored or logged. WhatsApp voice
  notes are transcribed only if the school opts in, and are never stored.
- **Streaks, badges and certificates** are kept in this browser only (localStorage),
  like progress. The optional name for certificates never leaves the device; a downloaded
  certificate is a file the student chooses to share.
- The full plain-language privacy page for students, parents and schools is at `/privacy`
  (what stays on the device, what leaves it and when, and what VaaNi never does).
- **Camera reader** (`/read`) is off unless the site has an AI key. When on, the photo
  (shrunk to at most 1600 pixels) is sent to that AI provider to be read; VaaNi does not
  store it. The page says this before the student takes a photo. The model is told not to
  identify faces or read out personal details, but it can make mistakes.
- The weekly report is made on the device and leaves it only when the student shares it.
- **Teacher view is opt-in and has no server.** A student chooses to save a share file
  (the name they type, class, mastery per idea, common mistakes, optional exam scores;
  never the device id, recordings or what they said) and sends it themselves. The teacher
  opens it in `/teacher`; nothing is uploaded and closing the tab forgets it. A typed name
  is not proof of identity.
- **Pilot study log** (`/pilot`) is off unless a researcher turns it on for a participant
  code. It keeps what happened (results, command names, timings), never words, names or
  recordings. See [docs/PILOT.md](docs/PILOT.md).
- The tutor API accepts a strict schema (unknown fields and `system` roles are
  rejected), limits length, rate-limits per client, wraps student text in
  `<student>` tags treated as data, and keeps replies short, kind and age-appropriate.
  Off-topic or unsafe requests get a gentle redirect back to the lesson.
- Lesson content is **draft** and marked as such until reviewed by a teacher
  ([docs/CURRICULUM.md](docs/CURRICULUM.md)).

## Project structure

```
app/                     routes: / (home), /learn/[id], /progress, /revise, /lab, /phone,
                         /exam, /read, /demo, /guide, /privacy, /teachers, /teacher,
                         /author, /pilot, /settings, /api/tutor, /api/read,
                         /api/phone/*, /api/whatsapp/*
components/              Learn (VoiceStatus, AnswerInput, TranscriptLog), VoiceControls,
                         Home, Progress, Settings, Layout, AccessibleUI (Announcer)
content/lessons/         lesson JSON (schema v2): math/, science/, ai/, each with hi/
lib/learning/            flow state machine, mastery, recommendations, useLearningSession
lib/lessons/             zod schema, loader (prerequisite ordering), subjects, labels
lib/quiz/                spoken-number normalisation, deterministic evaluator
lib/tutor/               commands, prompts, providers, offline tutor, validation,
                         rate limit, NDJSON protocol, route handler, useTutor
lib/speech/              STT/TTS adapters, useVoice, sentence splitter, friendly errors
lib/progress/            progress model + migration, IndexedDB repository
lib/offline/             service-worker control, offline status, install prompt
lib/phone/               phone-line call logic, TwiML + Twilio signatures, webhooks
lib/whatsapp/            WhatsApp tutor logic, transcription, webhook
lib/report/              weekly report for parents and teachers (en/hi/gu)
lib/authoring/           earLint, lesson check, translation check, review sheet, sign-off
lib/exam/                exam papers, compensatory time, read-back, marking, history
lib/teacher/             student share file, class summary, CSV
lib/pilot/               anonymised pilot study log and summary
lib/settings/, lib/a11y/, lib/audio/, lib/i18n/
public/sw.js             service worker (offline pages and build files)
scripts/                 acceptance.py (e2e), axe_audit.py (WCAG scan),
                         js_budget.mjs, lowend.py (low-end phone check),
                         make_slides.py (pitch deck)
tests/unit/              Vitest unit + API tests
docs/                    AUDIT, MASTERY, CURRICULUM, AUTHORING, REVIEW, PILOT (+ pilot/),
                         VISION, LANGUAGES, OFFLINE, PHONE, DEPLOY
```

## Roadmap

1. Run the pilot in [docs/PILOT.md](docs/PILOT.md) with a partner such as Blind People's
   Association, Ahmedabad: real-user testing with NVDA, JAWS, VoiceOver and TalkBack users,
   and a teacher review of all fifteen lessons with `lesson:review` (a maths teacher, a
   science teacher and a teacher of CBSE AI, subject 417).
2. Native-speaker review of the Hindi/Gujarati content; a Bhashini TTS
   pilot behind the existing speech interface (see [docs/LANGUAGES.md](docs/LANGUAGES.md)).
3. Test on a real ₹8,000 Android phone with TalkBack, and a first real call on the phone
   line and WhatsApp with a school's Twilio (or Exotel) account.
4. More science and AI chapters, after the first four of each pass teacher review; phone
   and WhatsApp practice for science and AI.
5. Ask pilot students whether streaks and badge sounds help or distract; count revision,
   the Maths Lab and exam practice towards the streak.

## Licence

[MIT](LICENSE) © 2026 Krishna Kumar Maurya
