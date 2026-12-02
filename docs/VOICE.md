# Natural recorded voice

VaaNi speaks with the browser's own voice by default. Browser voices are free and work
offline, but many sound robotic, and good Hindi or Gujarati voices are missing on a lot of
phones. So the most-heard lines can also be **recorded once, before deploying**, with a
natural text-to-speech voice. The recordings are small MP3 files that ship with the site.
They play from the student's phone with no AI call while the student learns, and they work
offline once saved.

Nothing changes for a student when there are no recordings: VaaNi uses the browser voice
exactly as before.

## What is recorded

The **catalogue** (`lib/voice/catalog.ts`) lists the exact lines the pages speak, built
from the same code the pages use (`lib/learning/stepSpeech.ts`, `lib/demo/`). So a
recording always matches its line word for word.

| Target | Lines | What |
| --- | --- | --- |
| `hear` | 4 | The "Hear VaaNi" sample on the home page (English, Hindi, Gujarati) |
| `demo` | 24 | Asha's demo at `/demo`, with three speakers: VaaNi, Asha and the guide |
| `lesson:math-linear-two-variables` | 102 | The demo lesson: every section, worked example, recap and question, in English, Hindi and Gujarati |
| `lesson:<id>` | varies | Any other lesson (English, plus Hindi and Gujarati where the whole lesson is translated) |
| `lessons` | 833 | Every lesson. **Too big for the 25 MB budget** (about 83 MB); the script stops at the budget |

The default is `hear`, `demo` and `lesson:math-linear-two-variables`: **130 lines, about
42 minutes of speech, about 9.6 MB** at 32 kbps.

## Record (on your own computer, once, before deploying)

You need a free Gemini API key. Keep the key on your computer or in Vercel. Never paste
it into a chat, an issue or a commit.

```bash
# 1. See what would be recorded, how long it takes and how big it is. Records nothing,
#    calls nothing, creates no folders.
npm run voice:record -- --dry-run

# 2. Record. The key is read from GEMINI_API_KEY (or LLM_API_KEY, or .env.local).
GEMINI_API_KEY=... npm run voice:record

# 3. Commit the clips and deploy as usual.
git add public/audio/voice && git commit -m "voice: recorded lines" && git push
```

On Windows PowerShell, use `$env:GEMINI_API_KEY="..."; npm run voice:record` instead.

**Free-tier limits.** The script sends 3 requests a minute by default (`--rpm`), so the
default set takes about 45 minutes.
- A "too many requests" reply makes it wait for the time Gemini asks, then go on.
- Server errors are retried 3 times.
- If the **daily** quota runs out, it stops and saves what it has. Run the same command
  the next day and it carries on where it stopped: lines already recorded are skipped.

### Options

| Option | Default | Does |
| --- | --- | --- |
| `--dry-run` | off | Show the plan (lines per target and language, minutes, MB, time); record nothing |
| `--targets a,b` | `hear,demo,lesson:math-linear-two-variables` | What to record (see the table above) |
| `--rpm N` | 3 | Requests a minute. Raise it only if your quota allows |
| `--limit N` | none | Record at most N clips this run |
| `--prune` | off | Delete clips that no line uses any more (after lessons change) |
| `--voice NAME` | Kore | VaaNi's voice |
| `--asha-voice NAME` | Leda | Asha's voice in the demo |
| `--guide-voice NAME` | Charon | The guide's voice in the demo |
| `--model NAME` | `gemini-3.8-flash-tts` (or `TTS_MODEL`) | Speech model |
| `--budget-mb N` | 25 | Stop before the clips pass this size |
| `--kbps N` | 32 | MP3 bit rate (mono speech) |
| `--fake --out DIR` | off | A tone instead of speech, to test the pipeline with no key. It refuses to write tones into `public/audio/voice` |

Other Gemini voices include Puck, Aoede, Zephyr, Fenrir and Orus. Listen before you
choose. The same voice is used for English, Hindi and Gujarati, and the language comes
from the text.

**After editing a lesson,** run the command again. Only changed lines are recorded again,
because a clip's name comes from its exact words. Then run `--prune` to remove the old
clips.

## How it plays

- Files are `public/audio/voice/<key>-<hash>.mp3` plus `manifest.json`. The key is the
  line's script plus a hash of its words, so spacing and curly quotes don't matter but
  any change of words does (`lib/voice/recorded.ts`).
- The recorded-voice player (`lib/speech/adapters/recordedTts.ts`) loads only when the
  site has recordings. For each line it plays the clip if there is one, and otherwise
  speaks with the browser voice, in order, with the student's speed and volume.
- A line that is a recorded line plus a few new words, such as "Correct!" before the next
  section, plays the recorded part from the clip and speaks only the new words
  (`lib/voice/plan.ts`).
- If a clip cannot play (autoplay blocked, missing file, offline and not saved), that
  line is spoken by the browser voice instead. If the browser voice never reports the end
  of a line (a known Chrome bug), a watchdog moves on.
- **Settings → Natural recorded voice** (a switch, on by default) turns it off for a
  student who prefers their own screen-reader-style voice. Settings also says how many
  lines this site has recorded.
- **Offline:** *Save for offline* also saves every clip, so the recorded voice works in
  aeroplane mode ([OFFLINE.md](OFFLINE.md)).

## Licences and cost

- The MP3 encoder (`@breezystack/lamejs`, LGPL) is a **development dependency only**. It
  runs on your computer while recording and is never sent to students' browsers.
- Gemini text-to-speech on the free tier is rate-limited, and recording the default set
  fits comfortably in a day or two of free quota. Check Google's current terms for the
  free tier. Playing the clips costs nothing: they are static files.

## Limits (honest)

- **Nobody has listened to the recordings yet.** There are none in the repository until
  you run the script. Check a few lines in each language before a demo, especially
  numbers and maths words in Hindi and Gujarati.
- Only the chosen lines are recorded. Tutor answers, Talk freely, feedback with the
  student's own numbers and most lessons stay in the browser voice, so a student hears
  both voices.
- Hindi and Gujarati recordings speak draft translations that a native speaker has not
  reviewed yet ([LANGUAGES.md](LANGUAGES.md)).
- Gemini voices are general voices, not voices designed for blind learners. Speed is
  changed by playback rate, which sounds less natural at the extremes.
