# Curriculum

> **Status: DRAFT — not yet reviewed by a teacher.** Every lesson is marked
> `"status": "draft"` and `"mappingVerified": false`. All 13 have been checked by the VaaNi
> team (`authorCheck`), and the app says "Draft · teacher review pending".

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
- Science was not started in Phase 7, on purpose. In Phase 9 the team chose to add three
  science and three AI lessons anyway, for depth rather than breadth (see below). They are
  drafts like the maths lessons.

### Class 9 and 10 mathematics (Phase 12)

| Lesson | File | NCERT reference (rationalised textbooks) | Builds on | Hear it / solve it |
| --- | --- | --- | --- | --- |
| Linear Equations in Two Variables and Their Graphs | `linear-two-variables.json` | Class 9 "Linear Equations in Two Variables", Class 10 "Pair of Linear Equations in Two Variables" | Linear Equations in One Variable | 4 Audio Graphs (a line, steep or gentle, meeting the axes, two lines); solve out loud for the intercepts and by substitution. Whole lesson in Hindi and Gujarati; the demo lesson |
| Coordinate Geometry | `coordinate-geometry.json` | Class 9 and 10 "Coordinate Geometry" (distance and midpoint) | Rational Numbers | plane, quadrants and points described in words |
| Polynomials | `polynomials.json` | Class 9 and 10 "Polynomials" | Linear Equations in One Variable | 2 Audio Graphs (hear the zeroes, how many zeroes); solve out loud for the zeroes |
| Statistics: Bar Charts, Mean, Median and Mode | `statistics.json` | Class 9 "Statistics" (graphical representation; the rationalised book keeps only bar graphs, histograms and frequency polygons), with mean, median and mode from Class 7 "Data Handling", revised before Class 10 "Statistics". Mapping unverified; the new 2026-27 Class 9 book is not yet mapped | Fractions and Decimals | 3 bar charts you can hear (library books, test marks, shoe sizes); the Maths Lab works out mean, median, mode and range with the student |
| Quadratic Equations | `quadratic-equations.json` | Class 10 "Quadratic Equations" | Polynomials | 2 Audio Graphs (zero product, the discriminant) |
| Introduction to Trigonometry | `trigonometry.json` | Class 10 "Introduction to Trigonometry", "Some Applications of Trigonometry" | Coordinate Geometry | triangles described in words; heights and distances without a figure |

Each has 5 concepts and is longer than the Class 8 lessons (about 8.5 to 11 minutes of
teaching audio along the lesson path); Statistics (added in Phase 13) has 4 concepts and is shorter. These lessons were written last: the team's
self-check (`lesson:selfcheck`) is **still to be recorded**, and like every lesson they
need a teacher's review. `mappingVerified` is `false`.

## Science (Class 8, Phase 9)

From the 2025-26 NCERT Class 8 science book *Curiosity* (Hindi edition *Jigyasa*). Lesson
ids start with `sci-`; files are in `content/lessons/science/`.

| Lesson | File | NCERT *Curiosity* chapter | Ideas |
| --- | --- | --- | --- |
| Exploring Forces | `exploring-forces.json` | 5, Exploring Forces | push or pull; contact and non-contact forces; what a force changes |
| Pressure, Winds and Storms | `pressure-winds.json` | 6, Pressure, Winds, Storms, and Cyclones | pressure is force on an area (in pascals); deeper water presses harder; wind blows from high to low pressure |
| Elements, Compounds and Mixtures | `elements-compounds-mixtures.json` | 8, Nature of Matter: Elements, Compounds, and Mixtures | elements; compounds in fixed proportion (water: 1 gram of hydrogen to 8 of oxygen); mixtures and how to separate them |
| Electricity: Heating and Magnetic Effects (Phase 10) | `electricity-effects.json` | 4, Electricity: Magnetic and Heating Effects | open and closed circuits, conductors and insulators; the heating effect and the fuse; electromagnets, switched on and off, made stronger with more turns or cells |

Diagrams are told in words: three holes in a bottle, one above the other; a dam wall
thicker at the bottom; a camel's wide feet on sand.

## Artificial Intelligence (CBSE subject 417, Phase 9)

From the CBSE curriculum for the skill subject Artificial Intelligence, code 417, Classes
9 and 10. Lesson ids start with `ai-`; files are in `content/lessons/ai/`.

| Lesson | File | CBSE 417 unit | Ideas |
| --- | --- | --- | --- |
| What is Artificial Intelligence? | `what-is-ai.json` | Class 9, AI Reflection, Project Cycle and Ethics | learning from data, not fixed rules; smart is not always AI; the three domains (data, computer vision, natural language processing) |
| The AI Project Cycle | `project-cycle.json` | Class 9, AI Reflection, Project Cycle and Ethics | the six stages in order; the 4Ws of problem scoping; training and testing data, bias and privacy |
| Evaluating an AI Model | `evaluating-models.json` | Class 10, Evaluating Models | true and false positives and negatives; accuracy as a percentage; which mistake matters more |
| Natural Language Processing (Phase 10) | `natural-language-processing.json` | Class 10, Natural Language Processing | what NLP does and sentiment analysis; cleaning text (sentences, word tokens, stopwords, stemming); script bots and smart bots |

Electroplating (also in chapter 4) and the circuit diagram symbols are not covered: the
circuit is described as a loop, never drawn. The NLP lesson counts **word** tokens only;
the CBSE book also counts punctuation marks as tokens, which a teacher should mention.

The confusion matrix is spoken, never drawn: "how many true positives, false positives,
false negatives and true negatives". Python, data literacy, computer vision and generative AI are not covered.

Science and AI answers are mostly words ("non-contact", "data exploration"). The grader
accepts listed phrasings and **rejects** phrases that contain the right answer but mean
the opposite, so "non-contact" is never marked right for "contact" and "not learning" never
right for "learning". Hindi and Gujarati answer words are in `lib/i18n/glossary.ts`.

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
  each linked to a concept. A worked example is spoken inside its section, step by step,
  before the check. Maths sections can also carry an Audio Graph (`graph`) or an
  equation to solve out loud with VaaNi checking each step (`solve`)
- **the recap step**: after the last section and before practice, VaaNi says "Recap and
  common mistakes.", then the simpler line of each section and up to 5 common mistakes
  (a misconception's short `recap` wording, or its remediation: the same words VaaNi uses
  when a student actually makes that mistake). Nothing new has to be written or
  translated for it; in Hindi and Gujarati it uses the translation. It is also shown as two lists
  the student can review at their own pace. Lessons with nothing to recap skip it
  (`lib/learning/review.ts`)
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
