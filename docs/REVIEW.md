# Teacher review of lessons

Automated checks catch symbols a voice misreads, answers the grader would mark wrong,
and missing questions. They **cannot** tell whether the mathematics is taught well,
whether the language suits a Class 8 student, or whether it makes sense by ear. Only a
teacher can. So a lesson stays `"draft"` until a named teacher has reviewed it.

**Today every lesson is a draft.** No teacher has reviewed any of them yet.

## Who can review

A maths teacher of Classes 8 to 10, ideally one who teaches visually impaired students
(a special educator or a teacher at a school for the blind). A second reviewer for each
translation should be a native speaker of that language.

## Steps

1. **Automated checks pass.** `npm run lesson:check` must show 0 errors for the lesson.
   The review command refuses a lesson with errors.

2. **Print the review sheet.**

   ```bash
   npm run lesson:sheet -- math-rational-numbers
   ```

   This writes `review-sheets/math-rational-numbers.html` (not committed to git). Open it
   in a browser and print it, or fill it in on screen. It contains:

   1. the automated warnings, for the teacher to judge;
   2. the checklist below;
   3. objectives and concepts;
   4. every section with its simpler text, examples and worked example;
   5. misconceptions and what VaaNi says about them;
   6. the FAQ;
   7. every question with its answers, hints and listed mistakes;
   8. sample generated questions (three seeds per generator);
   9. a sign-off box.

   Each item has an "OK" tick box and room for notes.

3. **Listen.** Open `/author`, choose the lesson and use **Listen** for each section,
   worked example and question, with eyes closed or screen off. Better still, ask a
   student to try the lesson and note where they got lost.

4. **Tick the checklist.**

   | Item | The teacher confirms |
   | --- | --- |
   | accuracy | Mathematics is correct in every explanation, example and answer. |
   | language | Language suits Classes 8 to 10, with Indian context (rupees, marks, shops, cricket). |
   | listening | Each section read aloud is clear without seeing anything. |
   | generators | Sample generated questions are sensible and their answers correct. |
   | mapping (optional) | Curriculum mapping matches the current NCERT chapters. |

5. **Fix what the teacher found.** Edit the JSON (see [AUTHORING.md](AUTHORING.md)) and
   run `lesson:check` again. If wording changed a lot, print a new sheet.

6. **Record the sign-off** (run by the author with the teacher, or by the teacher):

   ```bash
   npm run lesson:review -- content/lessons/math/rational-numbers.json \
     --reviewer "Teacher's name" --role "Maths teacher, Class 8" \
     --school "School name" --mapping --notes "Section 3 rewritten" \
     --i-have-reviewed
   ```

   - `--reviewer` and `--role` are required; `--school` and `--notes` are optional.
   - Add `--mapping` only if the teacher checked the NCERT chapter mapping.
   - Without `--i-have-reviewed` nothing changes. The flag means "a teacher has gone
     through every item on the review sheet".

   The command sets `status: "reviewed"`, `verified: true` and a `review` record (name,
   role, school, date, which checks were done, notes), and sets
   `curriculum.mappingVerified` from `--mapping`. Commit the changed file with the
   teacher's name in the message.

7. **After later edits.** A reviewed lesson that is changed should be reviewed again.
   This is not enforced by code yet, so mention it in the pull request.

## What students see

The lesson page (under the title), the home page and `/author` show one of three states:

| State | Record | Wording |
| --- | --- | --- |
| Draft | none | "Draft lesson: not yet reviewed by a teacher." |
| Checked by the authors | `authorCheck`, from `lesson:selfcheck` ([AUTHORING.md](AUTHORING.md) section 7) | "Draft: not yet reviewed by a teacher. Checked by the VaaNi team on <date> …" |
| Reviewed | `review`, from `lesson:review` | "Reviewed by <name> (<role>) on <date>." |

The status is never set automatically: the scripts that wrote the draft lessons cannot
mark them reviewed, and an author check never counts as a review. All seven lessons are
currently "checked by the authors".

## Honest limits

- The review is a record, not a proof: the tool trusts the name typed. Keep the signed
  paper sheet if your school needs evidence.
- Hindi and Gujarati translations need their own native-speaker review; the sign-off
  above covers the English lesson.
- NCERT chapter mapping was written from memory of the syllabus and is unverified until
  a reviewer uses `--mapping`.
