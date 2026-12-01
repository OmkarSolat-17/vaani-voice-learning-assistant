import { LessonSchema, type LessonV2 } from "@/lib/lessons/schema";
import { evaluateAnswer } from "@/lib/quiz/evaluate";
import { buildQuestion, templatesFor } from "@/lib/practice/generators";
import { lintLesson, type EarIssue } from "./earLint";

// Everything an author or reviewer needs to know about a lesson file, in one
// report: schema problems, answers the real grader would mark wrong, missing
// pieces, and text that will not work when heard. Browser-safe (used by /author).

export interface CheckReport {
  file: string;
  lessonId?: string;
  errors: EarIssue[];
  warnings: EarIssue[];
}

export const err = (rule: string, path: string, message: string, excerpt = ""): EarIssue => ({ severity: "error", rule, path, excerpt, message });

/** How a student says a written answer: "3/4" -> "3 over 4", "7:3" -> "7 to 3", "0.25" -> "0 point 25". */
export const sayAloud = (a: string) =>
  a
    .replace(/(\d+)\s*\/\s*(\d+)/g, "$1 over $2")
    .replace(/(\d+)\s*:\s*(\d+)/g, "$1 to $2")
    .replace(/(\d)\.(\d)/g, "$1 point $2")
    .replace(/(^|\s)-(?=\d)/g, "$1minus ");

/** Answers graded by the real evaluator: expected/accepted must pass, misconception answers must be caught. */
export function answerProblems(l: LessonV2): EarIssue[] {
  const out: EarIssue[] = [];
  (["checks", "practice", "quiz"] as const).forEach((g) =>
    l[g].forEach((q, i) => {
      const p = `${g}[${i}]`;
      for (const a of [q.expected, ...q.accept]) {
        if (!evaluateAnswer(q, a, l.misconceptions).correct) out.push(err("answer", p, `The grader marks the answer "${a}" wrong.`, q.prompt));
      }
      const said = sayAloud(q.expected);
      if (said !== q.expected && !evaluateAnswer(q, said, l.misconceptions).correct)
        out.push(err("spoken-answer", p, `A student who says "${said}" would be marked wrong (answer "${q.expected}").`, q.prompt));
      for (const m of q.misconceptionAnswers) {
        const r = evaluateAnswer(q, m.answer, l.misconceptions);
        if (r.correct) out.push(err("misconception", p, `"${m.answer}" is listed as a mistake but graded correct.`, q.prompt));
        else if (r.misconceptionId !== m.misconceptionId)
          out.push(err("misconception", p, `"${m.answer}" should be recognised as ${m.misconceptionId}.`, q.prompt));
      }
      if (q.hints.length === 0) out.push({ severity: "warning", rule: "no-hint", path: p, excerpt: q.prompt, message: "No hint: a stuck student only hears the answer." });
    }),
  );
  return out;
}

/** Every concept needs a check question, and preferably a generator for endless practice. */
export function coverageProblems(l: LessonV2): EarIssue[] {
  const out: EarIssue[] = [];
  const templates = templatesFor(l.id);
  l.concepts.forEach((c, i) => {
    if (!l.checks.some((q) => q.conceptId === c.id)) out.push(err("coverage", `concepts[${i}]`, "No check question for this concept.", c.title));
    if (!templates.some((t) => t.conceptId === c.id))
      out.push({ severity: "warning", rule: "no-generator", path: `concepts[${i}]`, excerpt: c.title, message: "No question generator: practice and revision reuse the same few questions." });
  });
  for (const t of templates) {
    for (let seed = 1; seed <= 40; seed++) {
      const q = buildQuestion(t, seed * 7919);
      if (!evaluateAnswer(q, q.expected).correct) {
        out.push(err("generator", `generator ${t.id}`, `A generated answer is graded wrong (seed ${seed * 7919}).`, q.prompt));
        break;
      }
    }
  }
  return out;
}

export function checkLesson(raw: unknown, file: string, known: Record<string, LessonV2> = {}): CheckReport {
  const parsed = LessonSchema.safeParse(raw);
  if (!parsed.success) {
    return {
      file,
      errors: parsed.error.issues.map((i) => err("schema", i.path.join(".") || "(root)", i.message)),
      warnings: [],
    };
  }
  const l = parsed.data;
  const issues = [...answerProblems(l), ...coverageProblems(l), ...lintLesson(l)];
  l.prerequisites.forEach((p, i) => {
    if (!known[p]) issues.push(err("prerequisite", `prerequisites[${i}]`, `Unknown prerequisite lesson "${p}".`));
  });
  l.concepts.forEach((c, i) =>
    c.buildsOn.forEach((ref, j) => {
      const [lid, cid] = ref.split("/");
      if (known[lid] && !known[lid].concepts.some((x) => x.id === cid))
        issues.push(err("prerequisite", `concepts[${i}].buildsOn[${j}]`, `"${ref}" is not a concept in ${lid}.`));
    }),
  );
  return {
    file,
    lessonId: l.id,
    errors: issues.filter((i) => i.severity === "error"),
    warnings: issues.filter((i) => i.severity === "warning"),
  };
}

export function formatReport(r: CheckReport): string {
  const lines = [`${r.errors.length ? "✗" : "✓"} ${r.file}${r.lessonId ? ` (${r.lessonId})` : ""}: ${r.errors.length} errors, ${r.warnings.length} warnings`];
  for (const i of [...r.errors, ...r.warnings]) {
    lines.push(`  ${i.severity === "error" ? "ERROR" : "warn "} ${i.rule.padEnd(15)} ${i.path}`);
    lines.push(`        ${i.message}`);
    if (i.excerpt) lines.push(`        "${i.excerpt}"`);
  }
  return lines.join("\n");
}
