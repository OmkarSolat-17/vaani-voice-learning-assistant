# Offline and low-end phones

Many schools for the visually impaired have patchy internet, and students often use a
low-cost Android phone (around ₹8,000) with TalkBack. Phase 5 makes VaaNi work there.

## What works with no internet

Once the app has been opened online, **everything except AI answers works offline**:
every lesson, checks, practice, the quiz, warm-up, daily revision, the Audio Maths Lab,
progress, settings and the phone-call simulator.

- **Tutor questions**: answered from the lesson text by the on-device tutor
  (`lib/tutor/offline.ts`), with the note "You're offline, so I'm answering from the
  lesson."
- **Talk freely**: replies come from the lesson text, each followed by a question so the
  conversation can go on.
- **Natural recorded voice**: clips are saved with the pages, so recorded lines still
  play ([VOICE.md](VOICE.md)).
- **Grading**: deterministic, so it never needed the internet.
- **Speech recognition**: in Chrome, the browser normally sends audio to Google to
  transcribe it, so voice input offline needs **on-device recognition** (below). Typing
  always works.

The banner says exactly that:
"You're offline. Lessons and practice work; AI answers will return when you're back
online."

## Install and save for offline

- **Installable app** (`app/manifest.ts`): standalone, VaaNi icons (including maskable
  and Apple touch), and shortcuts to *Continue*, *Revise* and *Maths Lab*.
- **Settings → Use without internet**: shows the status in words, for example
  "Ready to use offline: all 10 pages and every lesson are saved on this device."
  It also has **Save for offline** and **Install app** buttons, with written install steps
  for browsers that don't show a prompt.
- The page list comes from `/offline-manifest.json` (`lib/offline/pages.ts`): 6 pages
  plus every lesson. The list changes with each build (`VAANI_BUILD`), so an update
  replaces old saved pages.

### Service worker strategy (`public/sw.js`)

| Request | Strategy | Why |
| --- | --- | --- |
| Page navigations | Network first with a **4 s timeout**, then the saved copy, then a small offline page | Fresh when online; doesn't hang on a weak 2G signal |
| `/_next/static/*` (hashed build files) | Saved copy first | They never change |
| `/audio/voice/*` (recorded voice clips and their list) | Saved copy first | Saved with *Save for offline*; a missing list just means "use the browser voice" |
| `/api/*` (AI tutor, phone, WhatsApp) | Never cached | Answers must be live; offline the app answers from the lesson |
| Next.js router data (RSC) | Network only | When it fails, Next falls back to a normal page load, which the saved pages serve. The console then shows "Failed to fetch RSC payload … falling back"; that is expected |

*Save for offline* saves the files each page names, then follows the chunk names inside
those JavaScript files. So the parts that load later also work offline: the on-device
tutor, the end-of-lesson summary, the certificate, braille notes, the graph player and the
recorded-voice player. Replies for missing files are read to the end, so no request is
left open.

The service worker is registered only in production builds. The only audio it saves is
the site's own recorded voice clips. No recording of the student, progress or personal
data passes through its cache.

## On-device speech recognition (privacy)

Chrome 139 and later can recognise speech **on the device** after a one-time language
download. VaaNi:

- checks support with `SpeechRecognition.available({ langs, processLocally: true })`
  only when the student first presses Speak, or in Settings. It never checks on page
  load (see the limits below);
- uses `processLocally = true` when the language pack is installed;
- offers **Download speech for offline use** in Settings, which calls
  `SpeechRecognition.install()` (it needs a button press);
- has a setting **Prefer on-device / Only on-device**. With *Only*, VaaNi never falls back
  to cloud recognition and asks the student to type instead.

Code: `lib/speech/onDevice.ts` and `lib/speech/useVoice.ts`. The privacy notice in
Settings explains the difference.

## Data saver

On a normal connection, the app saves every page in the background on the first visit.

**Settings → Data saver**:

- AI answers come from the lesson on the device, so no tutor requests are made;
- nothing is downloaded in the background; the student presses *Save for offline* when
  they are on Wi-Fi.

When the browser itself asks to save data (Chrome's `Save-Data` / Lite mode), VaaNi also
skips the background download and says so in Settings, but AI answers stay on unless
Data saver is switched on.

## Small and fast on low-end phones

| Check | Result | How to re-run |
| --- | --- | --- |
| JavaScript per page, gzipped | **208–260 KB** against a **260 KB** budget: home 213, guide 208, lesson pages 259.8 (about 155 KB of that is the React/Next runtime; lesson code and the question generators load only where they are needed; the summary, certificate, on-device tutor and recorded-voice player load when used). HTML is 7–24 KB, `/author` 74 KB | `npm run budget` (CI fails over budget; `JS_BUDGET_KB` to change it) |
| Lesson usable (Start responds), 6× slower CPU, slow 3G, 360×740 screen | **7.2 s** first visit (limit 15 s), **0.9 s** repeat visit from the saved copy (limit 6 s); measured 30 Nov 2026, varies by a second between runs | `npm run lowend` |
| Full offline flow: save, go offline, lesson with tutor answer and grading, then the lab | Passes | `npm run e2e` (step 10i) |

## Testing on a real ₹8,000 phone with TalkBack (to do)

Emulation is not a real phone. Before the pilot, test on a real device, for example a
2–3 GB RAM Android Go phone, using this checklist:

1. Install from Chrome (menu → *Add to Home screen* / *Install app*). Does TalkBack read
   the icon name "VaaNi"?
2. Settings → *Save for offline*. Wait for "Ready to use offline". Turn on aeroplane mode.
3. Open VaaNi from the home screen. Is the offline banner read once?
4. Do a whole lesson with TalkBack: start, next, ask "why", answer by typing, then the
   quiz. Note any lag, double reading or lost focus.
5. Settings → *Download speech for offline use* (Chrome 139+). Then try voice answers in
   aeroplane mode.
6. Note the first-load time on the school's real network, and battery use over 30 minutes.

## Limits (honest)

- **Not yet tested on a real low-end phone or with TalkBack.** All numbers above come
  from Chrome emulation.
- **Lesson pages are at the edge of the budget** (259.8 of 260 KB). New lesson-page code
  must be loaded on demand or paid for elsewhere. The question generators (about 24 KB)
  are the largest part; splitting them by subject is the next saving.
- On-device recognition needs Chrome 139+ and is not available on every device (for
  example, it is off on ChromeOS). Hindi and Gujarati language packs may not exist.
  Headless test browsers always report "unsupported", so this path is checked by unit
  tests, not end to end.
- Calling `SpeechRecognition.available()` crashed the tab in headless Chromium, which is
  why it is never called on page load and is skipped under automation.
- The app must be opened online once to save pages. A page that was never saved shows
  the offline message instead.
