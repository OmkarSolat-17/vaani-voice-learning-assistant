# Curriculum

> **Status: DRAFT — not yet reviewed by a mathematics teacher.** Every lesson is marked
> `"status": "draft"` and `"mappingVerified": false`, and the app shows a draft notice.

## Source

Lessons are written for the **NCERT (CBSE)** syllabus for Classes 7–8, revised for
students in Classes 8–10 who need a recap, with reference to these NCERT Mathematics
chapters:

| Lesson | File | NCERT reference | Builds on |
| --- | --- | --- | --- |
| Fractions and Decimals | `content/lessons/math/fractions-decimals.json` | Class 7 "Fractions and Decimals" | — |
| Understanding Percentages | `percentages.json` | Classes 7–8 "Comparing Quantities" | Fractions and Decimals |
| Ratio and Proportion | `ratio-proportion.json` | Class 6 "Ratio and Proportion", Class 7 "Comparing Quantities" | Fractions and Decimals |
| Profit, Loss and Discount | `profit-loss-discount.json` | Classes 7–8 "Comparing Quantities" | Understanding Percentages |
| Rational Numbers | `rational-numbers.json` | Class 8 "Rational Numbers" | Fractions and Decimals |
| Linear Equations in One Variable | `linear-equations.json` | Class 8 "Linear Equations in One Variable" | Rational Numbers |
| Mensuration: Area and Volume | `mensuration.json` | Class 8 "Mensuration", with perimeter and area from Classes 6–7 | Fractions and Decimals |

The chapter names are from the NCERT books used from 2008 to 2024. **Newer NCERT
textbooks arrange these topics differently**, which is one more reason
`mappingVerified` stays `false` until a teacher checks it against the books their
students actually use.

### Phase 7 additions (Class 8)

- **Rational numbers**: integers as rational numbers, why the bottom number cannot be
  zero, comparing negatives ("owing 2 rupees is better than owing 5"), adding with
  different bottom numbers, the sign rule, dividing by flipping. VaaNi now grades
  negative answers ("minus 3", "negative three", "-3") and keeps subtraction
  ("500 minus 100 is 400") working.
- **Linear equations**: the equation as a shop scale, one step and two step equations
  (undo in reverse order: "shoes before socks"), word problems including consecutive
  numbers. Answers can be negative.
- **Mensuration, with shapes described in words, not drawn**: a rectangle "like a
  sheet of paper", "run your finger around its edge" for perimeter, square tiles for
  area, a parallelogram as "a rectangle pushed sideways", a trapezium as "a table top
  wider at one end", a cuboid as "a brick or a lunch box". No question needs a figure.
  Circles and cylinders are not included yet.
- Each has 4 concepts, 4 to 6 misconceptions with remediation, 8 checks, 3 practice
  questions, a 5 question quiz, FAQ, Hindi explanations, question generators for every
  concept, and phone and WhatsApp practice (keys 5, 6 and 7).
- **Science is not started**, on purpose: the plan says not to add subjects before the
  first lessons have been reviewed by a teacher.

The text is original (not copied from NCERT) and written to be **heard**: short
sentences, numbers spoken in words where it helps, no reliance on diagrams, tables or
symbols ("the percent symbol looks like a small circle, a slanted line and another
small circle").

## What every lesson contains

Validated at build time and in tests by the zod schema in
[`lib/lessons/schema.ts`](../lib/lessons/schema.ts):

- objectives, prerequisites, estimated time
- **concepts** — the unit of mastery, with optional `buildsOn` links
  (`"lessonId/conceptId"`) to the earlier ideas they depend on. They must point into a
  prerequisite lesson and name a real concept (checked at build time); VaaNi uses them
  for the prerequisite refresher.
- **sections** with narration, a simpler explanation, examples and a worked example,
  each linked to a concept
- **misconceptions** with a remediation script
- **FAQ** — the grounded answers to likely "why" questions
- **checks** — short verification questions per concept (asked after sections and after
  every tutor explanation)
- **practice** and a **quiz** (the mastery check)
- every question has: type, expected answer, accepted alternatives, tolerance (numeric),
  progressive hints, an explanation, and known wrong answers mapped to misconceptions

`tests/unit/content.test.ts` checks that every expected answer is accepted by the real
evaluator, every misconception answer is detected, every concept has sections and
checks, and prerequisites form a valid path.

Question generators (`lib/practice/generators.ts`) add fresh questions with new numbers
for every concept. Their expected answers and misconception answers are computed, and
`tests/unit/generators.test.ts` checks them against the evaluator over hundreds of seeds,
along with spoken-text rules (no symbols, no "1" before a plural). Teachers reviewing a
lesson should also review its templates.

## Review by teachers

See [REVIEW.md](REVIEW.md) for the full workflow: `npm run lesson:sheet -- <lesson id>`
prints a review sheet, and only `npm run lesson:review -- … --i-have-reviewed`, run
after the automated checks pass, can mark a lesson `"reviewed"` with the teacher's
name. Authors: see [AUTHORING.md](AUTHORING.md).

Lesson JSON was generated with authoring scripts and then checked by the automated
tests; changes can be made directly in the JSON files.
