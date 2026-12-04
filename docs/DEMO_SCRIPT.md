# Demo day: the 3-minute script, the checklist and the backup plan

A judge should hear all three of VaaNi's moments in under 3 minutes, then get to try one with their own hands.
Everything here uses the real app: the `/demo` page runs the same Audio Graph, step checker and Gujarati lesson
that students use. Nothing is a recording or a mock-up.

- [The 3-minute live pitch](#the-3-minute-live-pitch)
- [Hands-on: let the judge try it](#hands-on-let-the-judge-try-it)
- [Pre-flight checklist](#pre-flight-checklist)
- [If something goes wrong](#if-something-goes-wrong)
- [Questions judges are likely to ask](#questions-judges-are-likely-to-ask)
- [The 90-second video](#the-90-second-video)

The story is in [PITCH.md](PITCH.md), and the slides are [VaaNi_pitch.pptx](VaaNi_pitch.pptx) (slide 4 is where the
live demo goes; the words to say are in the speaker notes). Asha is a made-up Class 9 student, blind and in Gujarati medium. Say that
she is made up whenever you introduce her.

## The 3-minute live pitch

Two people: the **speaker** talks to the judges; the **driver** runs the laptop. One person can do both.

| Time | Speaker says | Driver does | Judges hear |
| --- | --- | --- | --- |
| 0:00–0:12 | "Meet Asha. She is in Class 9, blind, and studies in Gujarati medium. She isn't a real student, but her problem is real: graphs and long blackboard working shut blind students out of maths. Here are three moments with VaaNi." | `/demo` is already open. Press **Play all three moments**. | — |
| 0:12–1:02 | Nothing. Let it play. | Hands off. | **Moment 1, Asha hears a graph.** A tone rises from the left ear to the right for y = 2x + 1. VaaNi says where it crosses the y axis (a knock at 1) and the x axis (a chime at minus one half). |
| 1:02–1:51 | Nothing. | Hands off. | **Moment 2, Asha solves out loud.** She says "2x = 18" for 2x + 5 = 13. VaaNi catches the exact slip: "You moved 5 to the other side but kept its sign." She fixes it and gets x = 4, and VaaNi checks the answer by putting 4 back in. |
| 1:51–2:58 | Nothing. | Hands off. | **Moment 3, Asha switches to Gujarati.** "ગુજરાતીમાં સમજાવો." VaaNi teaches where a line meets the axes in Gujarati, says it more simply, then gives an example. The demo ends with "Graphs by ear, maths out loud, in the student's own language, even offline." |
| 2:58– | "Everything you heard runs on the phone, offline, with no paid service. Would you like to try the graph yourself?" | Open **Try the Audio Graph yourself**. | — |

The demo's own timer says *about 3 minutes*: the device voice decides the exact length. In our estimate it is
2 min 46 s, so the whole pitch fits in about 3 minutes.

**Only 2 minutes?** Instead of *Play all*, press **Play** next to Moment 1, then next to Moment 2 (about 1 min 40 s),
and say in one sentence: "It also teaches whole lessons in Hindi and Gujarati."

**Only 1 minute?** Play Moment 2 only (about 50 s). It is the easiest one to follow without headphones.

### Why the speaker stays quiet

The demo has its own narrator voice between moments. Talking over it makes the point that VaaNi is for listening
hard to hear. If a judge interrupts, press **Escape** (stops everything), answer, then press **Play** next to the
moment you stopped in.

## Hands-on: let the judge try it

Give the judge the keyboard. The links under each moment on `/demo` open the same thing ready to try.

1. **Audio Graph** (*Try the Audio Graph yourself*). The Maths Lab opens with y = 2x + 1 plotted. In **Tell the lab**,
   type `where does it cross the x axis` and press Enter. Then put focus on the graph and press the **left and right
   arrows** to walk along the line (Shift + arrow for 5 steps). **Enter** plays the whole line, and **up or down** switches lines when two are
   plotted. Then try `compare with y equals x` to hear where two lines meet.
2. **Solve with me** (*Try Solve with me yourself*). The solver opens on 2x + 5 = 13. Ask the judge to make a
   mistake on purpose. VaaNi names the slip, not just "wrong":
   - `2x = 18`: "You moved 5 to the other side but kept its sign."
   - `2x + 5 - 5 = 13`: "You took 5 away from the left side only."
   - `x = 6.5`: "Good idea to divide by 2, but check the sum on the left side."
   - `2x = 8`, then `x = 6`: "2 x means 2 times x, not 2 plus x."

   Type `hint` when stuck, `undo` to take a step back, and `read my working` to hear every line.
3. **Gujarati lesson** (*Open the lesson and press ગુજરાતી*). Press **Start lesson**, then the **ગુજરાતી** button,
   then say or type `next`. Questions and feedback come in Gujarati too. Typing `Gujarati ma samjavo` does the same.
4. **Eyes closed.** The strongest moment for a sighted judge: ask them to close their eyes and find where the line
   crosses the x axis using only the arrows and their ears.

## Pre-flight checklist

### The day before

- [ ] Run `npm run smoke -- https://your-site.vercel.app --expect-ai` from the project folder. It should say
      **PASSED**, and that Gemini answered. If it says the lesson answered, check the key and the free-tier quota
      in Google AI Studio; the demo still works without the AI.
- [ ] The deployed site opens, and `/demo`, `/lab` and `/learn/math-linear-two-variables` all load.
- [ ] Open **Settings** once with internet and wait for **Ready to use offline**. Every page is now saved on the
      device.
- [ ] **Gujarati voice.** Play Moment 3 on the exact laptop or phone you will use. If you hear *"This device has no
      Gujarati voice"*, either:
  - use **Chrome on Android** and install Gujarati in Google's speech engine (Settings, Accessibility,
    Text-to-speech output, the settings button next to Google's engine, Install voice data; menu names vary by
    phone); or
  - on Windows, try **Microsoft Edge**, which lists online voices for many languages (check that a Gujarati one
    is among them; it needs internet); or
  - record the natural voice (`npm run voice:record`, see [VOICE.md](VOICE.md)). Recorded lines play on any device;
    or
  - accept it: the Gujarati lines are on screen with the English meaning in brackets, and the demo says so.

  Check which voices your browser lists before the day. They differ by device and browser, and we have not
  checked them all.
- [ ] Do one full practice run with a timer, on the same speakers or headphones.
- [ ] Charge the laptop and phone. Bring a charger and a 3.5 mm or USB speaker.

### 30 minutes before

- [ ] Run `npm run smoke -- https://your-site.vercel.app` once more. It also wakes the site up, so the first page
      the judges see opens quickly.
- [ ] Volume at about 70 percent. Turn off notifications (Focus Assist on Windows, Do Not Disturb on phones).
- [ ] Close other tabs that might play sound.
- [ ] In **Settings**: **Speak automatically** on, **Screen-reader mode** off (for the demo only; with it on, the
      lines go to the screen reader instead), speed at the default.
- [ ] Open `/demo` and click once anywhere on the page. Browsers block speech until the page has been touched.
- [ ] If the room is loud, use a small speaker pointed at the judges. The left-to-right movement in Moment 1 needs
      headphones; with a speaker, say "with headphones this moves from your left ear to your right."

### Just before you start

- [ ] `/demo` is on screen, scrolled to the top, with **Play all three moments** visible.
- [ ] A second tab has the Maths Lab open, for the hands-on part.

## If something goes wrong

| Problem | What to do |
| --- | --- |
| **No internet** | Nothing to change. The demo, lessons, Lab, grading and offline tutor all work offline once the pages are saved (the day-before step). Say so: it is a strength. |
| **No sound at all** | Check the volume and output device. If it can't be fixed in 20 seconds, turn on **Screen-reader mode** in Settings or simply read the transcript on `/demo` aloud: every line appears there with who said it. |
| **Gujarati is silent or sounds wrong** | The demo says when the device has no Gujarati voice. Point to the Gujarati text on screen with its English meaning, and move on. |
| **The microphone mishears** (hands-on) | Type instead: every voice command can also be typed. If VaaNi says "I heard … Is that right?", show it: reading a misheard answer back instead of marking it wrong is a feature. |
| **A judge wants to talk to the AI tutor** | It needs the Gemini key on the server. Without the key, or without internet, VaaNi answers from the lesson and says so. That is the honest answer. |
| **The page reader** (photo of a textbook) | It needs internet and the key. Show it only if you checked it that morning. |
| **The laptop dies** | Open the site on a phone. Every page works on a phone screen and by touch. |
| **Total failure** | Play the 90-second video (below) from a USB stick or phone. Bring it. |

## Questions judges are likely to ask

Answer honestly. Saying "not yet" earns more trust than a stretch.

- **Have blind students used it?** Not yet. We have a pilot protocol ready, with consent forms in English, Hindi and
  Gujarati, a letter for schools and an observation sheet ([PILOT.md](PILOT.md)), and we are contacting a school for the blind
  and a maths teacher. Everything you saw has been tested automatically, not with students.
- **Who checked the lessons?** The VaaNi team checked them against NCERT, with a script that catches words that
  don't work by ear. No teacher has reviewed them yet, and every lesson says *draft, teacher review pending*. The
  Hindi and Gujarati text is waiting for a native-speaker review.
- **Does it work with screen readers?** It is built for NVDA, JAWS, VoiceOver and TalkBack, and the code is
  checked automatically for accessibility (0 axe violations in 141 page scans). It has not yet been tested by
  a screen-reader user. That is the first thing the pilot will check.
- **What does it cost to run?** Lessons, grading, graphs and the offline tutor run on the phone, so they cost
  nothing per student. The AI tutor and page reader use Gemini's free tier, and VaaNi falls back to offline answers
  when the quota runs out.
- **Why not just use ChatGPT with a screen reader?** A chatbot can't let you *hear* a graph, doesn't check your
  working step by step against the mistakes Class 9 students actually make, needs internet, and isn't built
  around the NCERT syllabus or Gujarati and Hindi medium.
- **How is the grading done? Is it the AI?** No. Answers are graded by rules on the phone: numbers, fractions
  and expressions are compared exactly, and 22 common mistakes are recognised by name. The AI only answers free
  questions.
- **What about children's data?** Progress stays on the device. Nothing is uploaded unless a student saves a file
  for their teacher, and India's DPDP rules on children's data are covered on the `/privacy` page
  and [PILOT.md](PILOT.md).
- **How many lessons?** 21 lessons: 13 maths (Class 8, plus 6 for Classes 9 and 10), 4 science and 4 AI. That's about
  2 hours 16 minutes of teaching on the main path (about 2 hours 45 minutes with the extras), and every lesson has
  Hindi and Gujarati files.
- **What next?** The pilot with a school, a teacher review of the lessons, native-speaker checks, and then more
  Class 9–10 chapters.

## The 90-second video

For the submission, and as the backup if the live demo fails. Record real sound from the device; don't add a
voice-over on top of VaaNi's own speech.

### Set-up

- Screen recording **with system sound**: Windows Game Bar (Win + G) or OBS. On Android, the built-in screen
  recorder with device audio.
- Headphones on while recording, so the Audio Graph's left-to-right movement is captured in stereo.
- Settings as in the 30-minute checklist above.
- If you film a student's hands, get written consent first ([PILOT.md](PILOT.md), section 3). Never show a child's
  face without written parental consent.

### Shot list

| Time | On screen | Heard |
| --- | --- | --- |
| 0:00–0:08 | Title card: "VaaNi: maths by ear" | Your voice: "Meet Asha. She's in Class 9, blind, and studies in Gujarati medium. She's made up; her problem isn't." |
| 0:08–0:35 | `/lab?graph=2x%2B1`. Type `plot y equals 2x plus 1`, then press the right arrow a few times | The rising tone, the knock at the y axis, the chime at the x axis; VaaNi: "It crosses the y axis at 1 and the x axis at minus 1 half." |
| 0:35–0:60 | `/lab?solve=2x%2B5%3D13`. Type `2x = 18`, then `subtract 5 from both sides`, then `divide both sides by 2` | "You moved 5 to the other side but kept its sign…", then "x equals 4", and the check. |
| 0:60–0:82 | `/learn/math-linear-two-variables`. Start lesson, press **ગુજરાતી**, type `next` | VaaNi teaching in Gujarati. Caption the English meaning. |
| 0:82–0:90 | End card: the site address and "Works offline. Free. Built for the ear first." | Your voice: "Graphs by ear, maths out loud, in your own language. Try it at (your site address)." |

### Tips

- Do one practice run. Speech recognition likes a quiet room and a headset mic, but typing is fine for the video.
- Add captions (YouTube auto-captions, then correct them), including the English meaning of the Gujarati lines,
  so Deaf and deaf-blind viewers can follow.
- Keep it honest. If a step needed a retry, say so in the description. Say that Asha is made up.
