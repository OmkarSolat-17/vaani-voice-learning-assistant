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

## Review checklist for teachers

- [ ] Mathematical accuracy of every explanation and answer
- [ ] Age-appropriate language and Indian context (rupees, marks, cricket, shops)
- [ ] Mapping to the current NCERT chapters (then set `mappingVerified: true`)
- [ ] Listening test: read each section aloud — is it clear without seeing anything?
- [ ] Set `"status": "reviewed"` once approved

Lesson JSON was generated with authoring scripts and then checked by the automated
tests; changes can be made directly in the JSON files.
