import type { LessonV2 } from "@/lib/lessons/schema";
import { buildQuestion, templatesFor } from "@/lib/practice/generators";
import type { CheckReport } from "./check";
import { lessonListeningMinutes, listeningSeconds } from "./earLint";

// A printable, screen-reader-friendly review sheet: every word a student will
// hear, every answer, and sample generated questions, each with a tick box and
// a notes line. Teachers can print it or fill it in on screen.

const esc = (s: string) => s.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");

let box = 0;
function item(label: string, body: string): string {
  box++;
  return `<div class="item"><div class="body">${body}</div>
<p class="tick"><input type="checkbox" id="ok${box}"> <label for="ok${box}">OK: ${esc(label)}</label></p>
<p><label for="n${box}">Notes</label><br><textarea id="n${box}" rows="2"></textarea></p></div>`;
}

export const CHECKLIST = [
  ["accuracy", "The subject content is correct in every explanation, example and answer."],
  ["language", "Language suits Classes 8 to 10, with Indian context (rupees, marks, shops, cricket)."],
  ["listening", "Listening test: each section read aloud is clear without seeing anything (use /author → Listen)."],
  ["generators", "Sample generated questions below are sensible and their answers correct."],
  ["mapping", "Curriculum mapping matches the current NCERT chapters (optional: --mapping)."],
] as const;

export function reviewSheetHtml(l: LessonV2, report: CheckReport, date: string): string {
  box = 0;
  const qs = (["checks", "practice", "quiz"] as const).flatMap((g) => l[g].map((q) => ({ g, q })));
  const issues = [...report.errors, ...report.warnings];
  const samples = templatesFor(l.id).flatMap((t) => [11, 2027, 90001].map((seed) => ({ t, q: buildQuestion(t, seed) })));
  return `<!doctype html>
<html lang="en"><head><meta charset="utf-8"><title>Review sheet: ${esc(l.topic)}</title>
<style>
body{font:16px/1.5 system-ui,sans-serif;max-width:52rem;margin:2rem auto;padding:0 1rem;color:#111}
h1{font-size:1.6rem}h2{border-bottom:2px solid #333;margin-top:2rem}
.item{border:1px solid #999;border-radius:6px;padding:.5rem .8rem;margin:.6rem 0;break-inside:avoid}
textarea{width:100%;font:inherit}.meta td,.meta th{text-align:left;padding:2px 12px 2px 0}
.warn{color:#7a4b00}.err{color:#a00000}.small{font-size:.9rem;color:#333}
@media print{textarea{border:none;border-bottom:1px solid #000}}
</style></head><body>
<h1>Review sheet: ${esc(l.topic)}</h1>
<table class="meta"><tbody>
<tr><th scope="row">Lesson id</th><td>${esc(l.id)}</td></tr>
<tr><th scope="row">Class</th><td>${esc(l.classLevel)}</td></tr>
<tr><th scope="row">Status</th><td>${esc(l.status)}</td></tr>
<tr><th scope="row">Curriculum</th><td>${esc(l.curriculum.board)}: ${esc(l.curriculum.source)}</td></tr>
<tr><th scope="row">Listening time</th><td>about ${lessonListeningMinutes(l)} minutes of narration; ${l.estimatedMinutes} minutes with questions</td></tr>
<tr><th scope="row">Sheet made</th><td>${esc(date)}</td></tr>
</tbody></table>

<h2>1. Automated checks</h2>
<p>${report.errors.length} errors, ${report.warnings.length} warnings. ${report.errors.length ? '<strong class="err">Errors must be fixed before review.</strong>' : "Warnings are for your judgement."}</p>
${issues.length ? `<ul>${issues.map((i) => `<li class="${i.severity === "error" ? "err" : "warn"}">${i.severity}: ${esc(i.message)} <span class="small">(${esc(i.path)}${i.excerpt ? `: “${esc(i.excerpt)}”` : ""})</span></li>`).join("")}</ul>` : ""}

<h2>2. Checklist</h2>
<ul>${CHECKLIST.map(([id, t]) => `<li><input type="checkbox" id="c-${id}"> <label for="c-${id}">${esc(t)}</label></li>`).join("")}</ul>

<h2>3. Objectives and concepts</h2>
${item("objectives", `<ul>${l.objectives.map((o) => `<li>${esc(o)}</li>`).join("")}</ul>`)}
${item("concepts", `<ul>${l.concepts.map((c) => `<li><strong>${esc(c.title)}</strong>: ${esc(c.description)}</li>`).join("")}</ul>`)}

<h2>4. Sections (read each aloud)</h2>
${l.sections
  .map(
    (s, i) => `<h3>Section ${i + 1}: ${esc(s.title)} <span class="small">(about ${Math.round(listeningSeconds(s.narration))} seconds)</span></h3>
${item(`section ${i + 1} narration`, `<p>${esc(s.narration)}</p>`)}
${s.simpler ? item(`section ${i + 1} simpler`, `<p><em>Simpler:</em> ${esc(s.simpler)}</p>`) : ""}
${s.examples.length ? item(`section ${i + 1} examples`, `<ul>${s.examples.map((e) => `<li>${esc(e)}</li>`).join("")}</ul>`) : ""}
${s.workedExample ? item(`section ${i + 1} worked example`, `<p><em>Problem:</em> ${esc(s.workedExample.problem)}</p><ol>${s.workedExample.steps.map((x) => `<li>${esc(x)}</li>`).join("")}</ol><p><em>Answer:</em> ${esc(s.workedExample.answer)}</p>`) : ""}`,
  )
  .join("\n")}

<h2>5. Misconceptions</h2>
${l.misconceptions.map((m) => item(m.id, `<p><em>Belief:</em> ${esc(m.description)}</p><p><em>VaaNi says:</em> ${esc(m.remediation)}</p>`)).join("\n")}

<h2>6. Questions students may ask (FAQ)</h2>
${l.faq.map((f) => item(f.id, `<p><strong>${esc(f.question)}</strong></p><p>${esc(f.answer)}</p>`)).join("\n")}

<h2>7. Questions and answers</h2>
${qs
  .map(
    ({ g, q }) =>
      item(
        `${g} ${q.id}`,
        `<p><strong>${esc(q.prompt)}</strong> <span class="small">(${g}, ${q.type})</span></p>
<p>Answer: <strong>${esc(q.expected)}</strong>${q.accept.length ? `; also accepted: ${q.accept.map(esc).join(", ")}` : ""}${q.tolerance ? `; tolerance ${q.tolerance}` : ""}</p>
${q.hints.length ? `<p>Hints: ${q.hints.map(esc).join(" / ")}</p>` : ""}
<p>Explanation: ${esc(q.explanation)}</p>
${q.misconceptionAnswers.length ? `<p>Known wrong answers: ${q.misconceptionAnswers.map((m) => `${esc(m.answer)} (${esc(m.misconceptionId)})`).join(", ")}</p>` : ""}`,
      ),
  )
  .join("\n")}

<h2>8. Sample generated questions</h2>
<p>VaaNi makes endless new questions from templates. Three samples from each:</p>
${samples.map(({ t, q }) => item(`${t.id} sample`, `<p><strong>${esc(q.prompt)}</strong> <span class="small">(${esc(t.id)})</span></p><p>Answer: <strong>${esc(q.expected)}</strong>. ${esc(q.explanation)}</p>`)).join("\n")}

<h2>9. Sign-off</h2>
<p>Reviewer name: ______________________ Role: ______________________ School: ______________________ Date: __________</p>
<p class="small">When every item is OK, record the review: <code>npm run lesson:review -- content/lessons/…/file.json --reviewer "Name" --role "Subject teacher" --school "…" --mapping --i-have-reviewed</code></p>
</body></html>
`;
}
