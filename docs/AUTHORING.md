# Writing a VaaNi lesson

VaaNi lessons are **heard, not read**. A blind student in Class 8 to 10 listens to every
word, often more than once, and answers by voice. This guide is for anyone writing or
editing a lesson: a teacher, a volunteer, or a developer.

All lessons in this repository are **drafts written with authoring scripts**. None has
been reviewed by a teacher yet. That needs a real teacher; see [REVIEW.md](REVIEW.md).

## 1. Where lessons live

| What | Where |
| --- | --- |
| English lesson (the source) | `content/lessons/<subject>/<topic>.json` |
| Hindi translation | `content/lessons/<subject>/hi/<topic>.json` |
| Gujarati translation (optional) | `content/lessons/<subject>/gu/<topic>.json` |
| Register the lesson | `lib/lessons/loader.ts` (English), `lib/lessons/translations.ts` (translations) |
| Question generators | `lib/practice/generators.ts` (`templatesFor(lessonId)`) |
| Glossary words (hi, gu) | `lib/i18n/glossary.ts` |
| Schema (every field) | `lib/lessons/schema.ts` (`LessonSchema`, schema version 2) |

Every English lesson must have a Hindi translation; the tests fail without one.

## 2. Lesson shape in short

- `id` (e.g. `math-rational-numbers`), `subject`, `topic`, `classLevel`, `language: "en"`.
- `status: "draft"` and `verified: false`. **Never set these by hand**: only
  `npm run lesson:review` changes them, after a teacher signs off.
- `curriculum` with `mappingVerified: false` until a teacher checks the NCERT chapter.
- `concepts`: the small ideas the lesson teaches. Mastery and revision work per concept.
- `sections`: each has `title`, `narration`, a `simpler` re-telling, `examples`, and a
  `workedExample` (problem, steps, answer). Every section in our lessons has one; it is
  spoken straight after the narration (in English), and a unit test checks none is missing.
- `checks` (one or more per concept), `practice` and `quiz` questions. Each question has
  `prompt`, `expected`, `accept` (other ways to say the answer), `hints`, and
  `misconceptionAnswers` (wrong answers that show a known mistake).
- `misconceptions` (id, description, what to say) and `faq`. If the `remediation` answers
  a particular reply ("Your division was right…"), add a `recap` line that works as
  general advice.

**Recap and common mistakes.** After the last section, VaaNi reads a recap and the
lesson's common mistakes before the practice questions. Nothing extra to write: the
recap is each section's `simpler` line, in order, and the mistakes are the first five
`misconceptions` (their `recap` line, else their `remediation`). So write `simpler`
lines that still make sense on their own, out of context. In Hindi or Gujarati the recap
uses the translated `simpler` lines; a translation can also give
`misconceptions: { "<id>": { "remediation": "…" } }`, otherwise the mistakes are read in
English and VaaNi says so.

**How long is it?** `npm run lesson:stats` prints the minutes of teaching audio per
lesson (at 150 words a minute): along the lesson path (welcome, sections, worked
examples, recap and mistakes), and with the on-request `simpler` and `examples` added.

Our current lessons use 8 checks, 3 practice and 5 quiz questions. Copying an existing
lesson such as `content/lessons/math/mensuration.json` is the easiest start.

## 3. Write for the ear

The checker (`lib/authoring/earLint.ts`) applies these rules to every string a student
hears. **Errors** stop a lesson; **warnings** are for you to judge.

| Rule | Level | Write this | Not this | Why |
| --- | --- | --- | --- | --- |
| fraction-symbol | error | 3 over 4, three quarters | 3/4 | voices read it as a date |
| ratio-symbol | error | 3 to 2 | 3:2 | read as a time |
| percent-symbol | error | 20 percent | 20% | some voices skip % |
| rupee-symbol | error | 300 rupees | ₹300, Rs 300 | "rupee sign", "R S" |
| math-symbol | error | times, divided by, equals, plus, is less than | × ÷ = + < | symbols are skipped or misread |
| superscript | error | 5 squared, 2 cubed | 5², 2³ | often silent |
| minus-sign | error | minus 3 | -3 | "dash 3" or the sign is lost |
| bare-decimal | error | 0.5 | .5 | "dot 5" or "5" |
| sight-word | warning | describe it in words | "look at the figure", "as shown below", "in red" | the student cannot see it |
| parentheses | warning | a separate short sentence | (in brackets) | brackets are not heard |
| abbreviation | warning | for example, that is | e.g., i.e., etc. | read letter by letter |
| one-plural | warning | 1 mango | 1 mangoes | grammar |
| long-sentence | warning | under 25 words | long chains of clauses | must be held in memory |
| long-section | warning | about 110 words or less | very long narration | split it |
| no-simpler | warning | add `simpler` | (missing) | "simplify" would only repeat |

Shapes and diagrams are **described**, never shown. Say "a rectangle 8 centimetres long
and 5 centimetres wide", not "the rectangle in the figure". Give numbers in the order
the student needs them, and repeat the question at the end of a long problem.

## 4. Answers must be gradable by voice

The checker runs every answer through the real grader (`lib/quiz/evaluate.ts`):

- `expected` and every `accept` phrase must be graded correct.
- The spoken form of the answer must also be correct. A student says "minus 3 over 4",
  not "-3/4", and "0 point 25", not "0.25" (see `lib/speech/sayable.ts`).
- Each `misconceptionAnswers` entry must be graded wrong **and** recognised as that
  misconception, so VaaNi can say what went wrong.
- A question with no hint gives a warning: a stuck student would only hear the answer.
- Every concept needs at least one check question (error) and ideally a generator
  (warning), so practice and revision do not repeat the same few questions.
- Generated questions are graded over 40 seeds; one wrong answer is an error.
- Prerequisites must be lesson ids that exist.
- **Word answers** (science, AI): list other phrasings in `accept`, and list in `reject`
  any phrase that *contains* the right answer but means something else. Without
  `"reject": ["non contact", "not contact"]`, a student who says "non-contact" would be
  marked right for "contact", because the grader looks for the answer inside what was said.
- Science and AI generators live in `lib/practice/scienceAi.ts`. They draw from small banks
  of real situations; read every item in a bank as carefully as a question.

## 5. Check your lesson

```bash
npm run lesson:check                                       # every lesson and translation
npm run lesson:check -- content/lessons/math/mensuration.json   # one file
```

It prints each problem with its place (e.g. `sections[2].narration`) and a short excerpt,
and exits with code 1 if there are errors, so CI can run it. Don't pipe it through
`tail`: earlier warnings scroll away.

Or open **`/author`** in the app (footer: "lesson authoring and review"). Pick a built-in
lesson, or paste or open a draft JSON file. The checks run in your browser; nothing is
uploaded. The **Listen** buttons read each section, worked example and question with
the student's voice and speed. Listen to every section with your eyes closed.

## 6. Translations

A translation file gives the translated title, narration, simpler text, examples and
worked example for each section, and a title for each concept, keyed by id. The checker
makes sure:

- every section and concept is present, with no unknown ids;
- the number of examples matches the English;
- every number in the English text also appears in the translation.

Hindi lessons use Devanagari and spell out symbols as in English: no %, ₹, `3/4` or `3:2`.
Machine checks cannot judge the language itself. Every translation needs a native
speaker's review (see `docs/LANGUAGES.md`).

## 7. Check it yourself, and record it

Machine checks find symbols, long sentences and ungradable answers. They cannot tell if
an explanation is wrong or confusing. Before asking a teacher, one of the authors should:

1. Work out every answer again by hand: checks, practice, quiz, and every example.
2. Read every spoken line, hint and explanation, asking "would this make sense if I only
   heard it?" Watch for phrases that can be heard two ways, such as "minus 2 over 3 times
   minus 9". A comma makes the voice pause: "minus 2 over 3, times minus 9".
3. Check the words match the textbook. For example, NCERT defines a rational number as one
   *integer* over another; in Indian textbooks "whole numbers" means 0, 1, 2 … only.
4. Fix what you find, run `lesson:check` again (it must show 0 errors **and** 0 warnings),
   then record the check:

```bash
npm run lesson:selfcheck -- content/lessons/math/mensuration.json \
  --by "the VaaNi team" --notes "What you fixed." --i-have-checked
# add --hindi only if you also read the Hindi explanation line by line
```

This adds an `authorCheck` record. The home page still says "Draft ·
teacher review pending", and the lesson page gives the date. The lesson **stays a draft**
and `verified` stays false: a self-check is not a review, and the schema will not accept
"reviewed" without a teacher's record.

The first self-check (30 November 2026) re-worked about 180 answers in 7 lessons and found
no wrong answers. It fixed five wording problems; the commit message of `51b0b2e` lists them.
The same day the six science and AI lessons were checked the same way, with the items in
their generator banks; one wording fix ("1 true positive", `80ddf3a`).

## 8. Then ask a teacher

When `lesson:check` shows 0 errors, print a review sheet and give it to a teacher:

```bash
npm run lesson:sheet -- math-mensuration     # writes review-sheets/math-mensuration.html
```

The rest is in [REVIEW.md](REVIEW.md).
