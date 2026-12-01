# Pilot study kit

**Status: not run yet.** VaaNi has not been tested with blind students. This kit is
here so that a school, an organisation or a researcher can run a small, careful pilot
and so that the results can be trusted. Until a pilot has been run, don't claim
"tested with blind students" anywhere.

The kit:

| File | What it is |
| --- | --- |
| `docs/PILOT.md` (this file) | Protocol: partners, consent, set-up, three sessions, metrics, data handling, publishing |
| [`pilot/consent-en.md`](pilot/consent-en.md), [`pilot/consent-hi.md`](pilot/consent-hi.md), [`pilot/consent-gu.md`](pilot/consent-gu.md) | Information sheet and consent form for the parent or guardian, and the student's spoken assent, in English, Hindi and Gujarati |
| [`pilot/school-letter.md`](pilot/school-letter.md) | Request for permission to the head of the school or organisation |
| [`pilot/observation-sheet.md`](pilot/observation-sheet.md) | One sheet per student per session: tasks, sighted help, stuck moments, misheard answers, ratings |
| `/pilot` page in the app | Turns on an anonymised study log for a participant code, shows a summary, saves the log, combines logs into one spreadsheet |

## 1. Goal

From the plan (section 4): *a blind student opens VaaNi, learns a concept, asks
questions, recovers from mistakes and resumes the next day, with no sighted help, using
voice, keyboard or a screen reader.*

The pilot answers two questions:

1. Can students do this **alone**? If not, where exactly do they get stuck?
2. Do they **learn**? We compare the warm-up (start-of-lesson test) with the end quiz.

It is a small usability pilot, not a controlled trial. With 5 to 10 students the numbers
show problems to fix; they do not prove that VaaNi works.

## 2. Partners

Work through an organisation that already teaches visually impaired students, so that a
teacher who knows the students is present:

- **Blind People's Association (BPA), Ahmedabad**, in Gujarat.
- **National Association for the Blind (NAB) India**, or its state branch.
- A school for the blind, or an inclusive school with a resource teacher.

Ask for one named contact teacher. Send the [school letter](pilot/school-letter.md) and
this file. Offer a short demonstration to teachers first; their feedback on the lessons
is also the teacher review the lessons still need (see [REVIEW.md](REVIEW.md)).

## 3. Permission and consent

Get **all three** before any session:

1. **The school or organisation** agrees in writing (school letter, signed).
2. **A parent or guardian** gives written consent after the information sheet has been
   read to them in their language ([English](pilot/consent-en.md),
   [Hindi](pilot/consent-hi.md), [Gujarati](pilot/consent-gu.md)). A guardian who cannot
   read the form, or is blind, has it read aloud and may sign or give a thumbprint in front
   of a witness, who also signs.
3. **The student** agrees, out loud, at the start of every session (the assent script is
   in each consent form). A student may say no or stop at any time, without giving a
   reason, and nothing happens to them.

If the pilot is part of a college or university project, ask its ethics committee for
approval first. In India, research with children is guided by the ICMR national ethical
guidelines. The Digital Personal Data Protection Act, 2023 (section 9) requires
verifiable consent of a parent or lawful guardian to process a child's personal data, and
forbids tracking or behavioural monitoring of children; the DPDP Rules, 2025 were notified
on 13 November 2025 and their provisions on children's data apply from May 2027. This kit
is designed to collect as little as possible and to keep names off every file, but it is
**not legal advice**: check with the school and, if there is one, the ethics committee.
The study log is optional. The pilot can be run with the paper observation sheet alone.

## 4. Who takes part

- 5 to 10 students in Classes 8 to 10 who are blind or have low vision.
- They can use a phone or computer, with or without a screen reader (TalkBack, NVDA,
  JAWS, VoiceOver), or are willing to learn the VaaNi keys in the first session.
- Not chosen by marks. Try to include both screen-reader users and students who mostly
  use voice, and at least one student who prefers Hindi or Gujarati.
- No student is excluded for having another disability, if they and their teacher want to
  take part and a session can be adapted.

## 5. People and roles

- **Facilitator** (ideally the student's own teacher): sets up, reads the assent script,
  gives each task in one sentence, then stays quiet. If the student asks for help, the
  facilitator first says *"What would you try?"*, and only then helps, and the observer
  marks it as sighted help.
- **Observer**: fills in the observation sheet, times tasks, writes down stuck moments
  and misheard answers word for word. Never helps.
- One person can do both if needed, but it is harder to notice everything.

## 6. Set-up (before each student)

- A device the student is used to, or a school computer with headphones and a quiet room.
- **Chrome or Edge**, up to date. Open the VaaNi site and save it for offline use
  (Settings → Offline and data → **Save for offline now**), in case the internet drops.
- **A fresh start for each participant**: on the Progress page use "Clear all progress"
  (it does not touch the study log, which starts clean for each new participant code).
  Better still, use a separate browser profile per student so progress stays across their
  three sessions.
- The student's own preferences: screen-reader mode on or off, speech speed, language.
- Optional study log: open `/pilot`, type the participant code (P01, P02, …) and press
  **Turn on study log**. Keep the list that links codes to names **on paper, at the
  school**. Never type a name into VaaNi during the pilot.
- A stopwatch (a phone is fine) as a backup for timings.
- Do **not** record audio or video. If a school wants recordings, that needs separate
  written consent, and the files need a plan for safe storage and deletion.

## 7. The three sessions

About 30 to 40 minutes each, with a break whenever the student wants. Sessions 1 and 2
are ideally on consecutive days; session 3 within a week.

### Session 1: first use (Percentages)

| # | Task said by the facilitator | What to watch |
| --- | --- | --- |
| 1.1 | "This is VaaNi. Please start it and listen to what it says." | Does the student find the start? Does the welcome make sense? |
| 1.2 | "Open the lesson on percentages." (By voice, keys or screen reader: student's choice.) | Which way they choose; any confusion between VaaNi keys and the screen reader |
| 1.3 | "Do the warm-up." | The warm-up is the start-of-lesson test |
| 1.4 | "Carry on with the lesson until VaaNi asks you a question, and answer it." | Answers by voice or typing; misheard answers |
| 1.5 | "If something is not clear, ask VaaNi." | Do they discover repeat, simpler, example, hint, or asking a question? |
| 1.6 | Stop after about 25 minutes, mid-lesson. "Please close VaaNi now." | |

### Session 2: coming back (resume and finish)

| # | Task | What to watch |
| --- | --- | --- |
| 2.1 | "Open VaaNi and carry on where you stopped yesterday." **Start the stopwatch.** Stop it when the lesson continues. | Time to resume (target under 10 seconds). The study log measures the same thing from page open |
| 2.2 | "Finish the lesson, including the quiz at the end." | The quiz is the end-of-lesson test. Stuck moments; recovery from mistakes |
| 2.3 | "Ask VaaNi how you are doing." | Does the spoken summary make sense to them? |
| 2.4 | (Optional) "Ask VaaNi to explain something in Hindi" or Gujarati. | Language switching; wording problems (note them) |

### Session 3: alone with a new lesson, and exam practice

| # | Task | What to watch |
| --- | --- | --- |
| 3.1 | "Choose a new lesson that you have not done and learn it on your own for 15 minutes." | Fully independent use: the main measure of "no sighted help" |
| 3.2 | "Do today's revision." | Daily revision |
| 3.3 | "Do a short exam practice: 5 questions, with extra time." | Exam mode: read again, read-back of answers, hand in |
| 3.4 | End questions (observation sheet, part E), read aloud by the observer. | Ratings from 1 to 5, and the student's own words |

## 8. What we measure

The targets are from the plan (section 4). "Log" means the `/pilot` study log; "Sheet"
means the observation sheet.

| Metric | Target | How | Source |
| --- | --- | --- | --- |
| Lessons finished with no sighted help | 90 percent or more | Lessons finished (log) in which the sheet shows 0 sighted help | Log + Sheet |
| Times a student asked a sighted person | 0 per lesson | Count of sighted-help marks per lesson | Sheet |
| Misheard answers graded wrongly | under 2 percent | Answers where what VaaNi heard differed from what the student said **and** it was graded on the wrong text, divided by all spoken answers (log: voice answers). The log also counts confirmations VaaNi asked and the times the student said "no" (misheard but caught) | Sheet + Log |
| Time to resume a lesson | under 10 seconds | Task 2.1 stopwatch; log median "resuming a lesson took" | Sheet + Log |
| Warm-up to end quiz | plus 30 percent or more | Log: warm-up percent and end-quiz percent per finished lesson. They are not the same questions, so treat this as a rough sign only | Log |
| "I could use it alone" | 4 out of 5 or more | Part E, question 1 | Sheet |

Also note every stuck moment (section 9). These matter more than any number.

## 9. Where students get stuck

For each stuck moment, the observer writes: the time, the page and step (for example
"lesson, check question 3"), what the student was trying to do, what they said or
pressed, what VaaNi did, and how it ended (found the way alone, asked for help, gave up).

After each day, the team lists stuck moments, groups the same problem together, and
fixes the most common or most serious first. Turn each into a GitHub issue **with no
name or code that could identify the student**.

## 10. Data: what is kept, where, and for how long

- **Study log** (`/pilot`): participant code, times, lesson ids, whether each answer was
  correct, typed or spoken, misconception ids, command names (such as "repeat"), warm-up,
  quiz and exam scores, and resume time. **Never**: names, what the student said or typed,
  questions asked to the tutor, recordings, device id. The app shows this list on the
  `/pilot` page. Save the log at the end of each session (**Save study log**) and then
  **Delete study log** on a shared device.
- **Observation sheets**: on paper, with the participant code only. Misheard answers are
  written as maths ("said 2.5, heard 25"), not personal remarks.
- **Code list** (code to name): on paper, kept by the school's contact teacher, never
  photographed or typed into a shared document.
- **Consent forms**: kept by the school.
- Keep the study files on one password-protected computer, not in a shared drive.
  Delete the code list and the raw logs when the analysis is finished, or after 12 months
  at most; keep only the anonymised summary.
- A family can ask for their child's data to be removed at any time before publication.

## 11. Analysis

1. Open `/pilot` → **Combine saved logs**, open every participant's log, and save the
   study spreadsheet (one row per participant).
2. Add the sheet counts (sighted help, stuck moments, misheard-and-graded-wrongly,
   ratings) as extra columns, by participant code.
3. Report each metric against its target, with the number of students (for example
   "7 of 8 lessons finished with no sighted help"). With small numbers, report counts,
   not just percentages.
4. List the top stuck moments and what was changed because of them.

## 12. Publishing findings

- Only **anonymised** findings, and only if the consent form allowed it and the school
  agrees. No names, photos, voices, school class lists, or details that identify a child.
- Name the school or organisation only with its written permission.
- Say exactly what was done: *"Tested with 8 students in Classes 8 to 10 at [organisation],
  3 sessions each, November 2026. 7 of 8 finished a lesson with no sighted help."* Say
  what did not work as well.
- Share the findings with the school and families first.

## 13. Looking after students

- It is not a test of the student. There are no marks, and nothing is reported to the
  school about any one student's ability unless the family asks.
- Breaks whenever wanted. Stop at once if a student is upset or tired.
- If a student finds something frustrating, that is a problem with VaaNi, and the
  facilitator should say so.
- Thank the student and family. If possible, leave VaaNi set up for the student to keep
  using, with the study log turned off.

## 14. Honest limits of this kit

- Nobody in the VaaNi team has run this pilot yet. The protocol has not been checked by an
  ethics committee or by the partner organisations.
- The Hindi and Gujarati consent forms are draft translations and need checking by a
  native speaker before use.
- The study log only sees what happens inside VaaNi. It cannot see sighted help, the
  screen reader, or whether VaaNi heard a spoken answer correctly; that needs the observer.
- Warm-up and end-quiz questions differ, so "improvement" is a rough indication, not a
  measured learning gain.
- 5 to 10 students cannot show that VaaNi improves learning in general. They can show
  what to fix.
