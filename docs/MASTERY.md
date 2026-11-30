# Mastery model

VaaNi's mastery model is **rule-based and transparent** so a student, parent or
teacher can always be told *why* a concept is marked the way it is. It lives in
[`lib/learning/mastery.ts`](../lib/learning/mastery.ts) and is covered by
`tests/unit/mastery.test.ts`.

Mastery is earned only by answering questions (verification checks, practice and quiz).
Time spent listening never counts.

## Scoring (`SCORING`)

| Event | Score change |
| --- | --- |
| Correct answer, no hint | **+25** |
| Correct answer after a hint or remediation | **+15** |
| Wrong answer | **−15** |
| Skipped question | counts as wrong (−15) |

The score is clamped to **0–100** per concept.

## Status rules (`statusOf`)

Checked in this order:

1. **New** — no attempts yet.
2. **Needs revision** — two wrong answers in a row, **or** at least 3 attempts, score
   below **40**, and the latest answer was wrong.
3. **Mastered** — score **≥ 75**, at least **3** attempts, and the latest answer was correct.
4. **Learning** — anything else.

Getting a question wrong and then right with a hint is *learning*, not *needs
revision*: the student has just shown they can do it. (This rule was changed after the
end-to-end walk-through showed the old rule flagged recovering students.)

## Misconceptions

When a wrong answer matches a known misconception (e.g. answering `2.5` for "25% as a
decimal" → `m-divide-by-ten`), the misconception id is stored on the concept, the
student hears the targeted remediation, and gets one more attempt. Two correct answers
in a row clear stored misconceptions.

## What the student hears

`describeMastery` produces text such as *"Learning. Score 40 out of 100. 2 of 3 answers
correct."* — shown on the lesson page and the progress page. Status is never
communicated by colour alone.

## Recommendations (`lib/learning/recommend.ts`)

1. **Revise** a concept that needs revision (most recently studied lesson first).
2. **Continue** an unfinished lesson.
3. **Start** the next lesson whose prerequisites are complete.
4. **Review** the weakest concept that is not mastered.
5. **Done** — everything mastered.

Each recommendation carries a sentence that is shown and spoken, e.g. *"Start Ratio and
Proportion. It builds on Fractions and Decimals, which you have completed."*

## Storage and migration

Progress is stored per lesson as `LessonProgressV2` (exact position, concept mastery,
quiz results, questions already asked). Version-1 records from the earlier prototype
are migrated by `migrateProgress`; unknown or invalid positions fall back safely to the
start of the lesson (`sanitizeStep`).
