# VaaNi: one-page pitch

**Learn by listening. Understand by speaking.**
A voice-first maths, science and AI tutor for visually impaired students in Classes 8 to
10, in English, Hindi and Gujarati. It works on a cheap phone, with a screen reader, and
offline.

## Meet Asha

Asha is in Class 9 at a Gujarati-medium school. She is blind. Her classmates learn
linear equations from a graph on the blackboard. She can't see the graph, the textbook
or her own working, and at home nobody can explain maths in Gujarati.

*(Asha is a made-up student, put together from what teachers of the visually impaired
describe. She is not a tester.)*

## The problem

- At least 210,000 children in India have severe visual impairment or blindness
  ([Indian Journal of Ophthalmology, 2022](https://journals.lww.com/ijo/fulltext/2022/02000/visual_impairment_and_blindness_among_children.51.aspx)).
- Very few visually impaired students continue with science and mathematics beyond
  Class 7 ([Vision Empower](https://visionempowertrust.org/new/wp-content/themes/html5blank/research/INAIS%20Submission%20-%20Creating%20an%20Accessible%20Technology%20Ecosystem.docx.pdf)).
  Maths is taught through graphs, symbols and written working, all of them visual, and
  most learning apps assume the student can see the screen.

## Three moments (about 3 minutes at `/demo`)

| | Asha says | VaaNi does | Why it matters |
| --- | --- | --- | --- |
| **1. She hears a graph** | "Plot y equals 2 x plus 1. Where does it meet the axes?" | Plays the line as a tone that rises from her left ear to her right, describes it, and chimes where it crosses each axis | Graphs are where blind students usually drop maths. Here the shape comes through sound, and a tactile copy can be downloaded for swell paper or an embosser |
| **2. She solves out loud** | "2 x equals 18." | Catches the slip at that step, "you moved 5 but kept its sign", then checks the next steps until x = 4 | Without pen and paper, a mistake usually shows up only in the final answer. VaaNi checks every step and recognises 22 common mistakes |
| **3. She switches to Gujarati** | "ગુજરાતીમાં સમજાવો" | The same lesson continues in Gujarati: explanation, simpler retelling and example, and, for this lesson, the questions and feedback too | A Gujarati-medium student can do a whole lesson in her own language |

Every VaaNi line in the demo comes from the real engines, not a recording of a script.
Judges can press **Try it now** straight after and do the same things themselves.

## What makes it different

- **Audio Graphs.** Lines, parabolas and pairs of lines are played as sound in stereo. A
  student can ask where a graph meets the axes, and download a tactile copy with braille
  labels.
- **Solve with me.** The student says each step of an equation, and VaaNi checks that
  step: the sign slips, wrong divisions and half-done steps that teachers see every day.
- **Teaching, not just answers.** 21 lessons and 80 ideas, with about 165 minutes of
  spoken teaching and 88 worked examples. Bar charts play as notes, and VaaNi
  works out the mean, median and mode with the student. Each lesson has a recap of common mistakes,
  mastery tracked idea by idea, and spaced revision. Students can ask any question, or
  say *talk freely* to chat about the topic and then *back to the lesson*.
- **Built for the ear first.** Every lesson line is checked by a script for words that
  don't work by ear (*"look at the graph"*). *Repeat*, *simpler*, *where am I* and *go
  back* work at any moment. A misheard answer is read back to the student instead of
  being marked wrong. Everything also works by keyboard and screen reader alone.
- **Works where students are.**
  - On a slow, cheap phone (checked in an emulation of a ~₹8,000 Android phone on slow
    3G: a lesson is usable after about 7 s on the first visit and under 1 s after that;
    not yet on a real phone), and offline once saved.
  - With screen readers: built for NVDA, JAWS, VoiceOver and TalkBack, but not yet tested
    with them.
  - On a basic keypad phone, through a missed-call practice line.
  - With a natural recorded voice for the demo lesson, falling back to the phone's own
    voice.
- **Costs nothing to run.** Lessons, grading, graphs and the offline tutor run on the
  phone. The AI tutor and the page reader use a free tier, and VaaNi falls back to the
  lesson text when the AI isn't available.

## Who it helps

Visually impaired students in Classes 8 to 10 (NCERT and CBSE maths from Class 8 to
Class 10 trigonometry, NCERT Class 8 science, CBSE AI subject 417), and their teachers in
inclusive and special schools. A teacher view shows what a class needs to revise. Parents
get a weekly report in their own language.

## Evidence so far (honest)

- **Tested automatically on every change:**
  - 2,455 unit tests;
  - a 46-step walk-through by keyboard alone, including a whole lesson in Gujarati, the
    demo and offline use;
  - an accessibility scan (axe) of every page in three themes, with 0 violations;
  - a slow-phone check (about 7 s to a usable lesson on an emulated low-end phone and slow
    3G).
- **Not yet tested with blind students or with real screen readers.** The lessons are
  drafts written by the team, and no teacher has reviewed them yet. The Hindi and
  Gujarati are drafts awaiting a native speaker. The recorded voice has not been listened
  to by students.
- Ready for a pilot: a tester kit, a session plan, consent forms in three languages and a
  letter for schools ([TESTERS.md](TESTERS.md), [PILOT.md](PILOT.md),
  [OUTREACH.md](OUTREACH.md)).
- *Tester sessions and teacher reviews: to be added here as they happen. We will report
  what went wrong as well as what worked.*

## Next

1. Sessions with 3 to 5 blind students at a school for the visually impaired. Fix what
   breaks, and publish what we changed.
2. A maths teacher reviews the lessons, and native speakers review the Hindi and Gujarati.
3. Every lesson fully in Hindi and Gujarati (three are done in Gujarati, one in Hindi), and more Class 9 and 10
   chapters (statistics next).
4. Science and AI on the keypad-phone line.

## Try it

Open the site and press **Judges: watch Asha's 3-minute demo**, then **Try it now**. Or
follow the 3-step guide at `/guide`. No account needed. Teachers: see `/teachers`.

Built by Krishna Kumar Maurya and Omkar Solat.

Slides for the pitch: [VaaNi_pitch.pptx](VaaNi_pitch.pptx), with the words to say in the speaker notes. The live
demo plan, checklist and backup plan are in [DEMO_SCRIPT.md](DEMO_SCRIPT.md).
