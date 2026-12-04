import { TranslationSchema, type ExplainLang, type LessonTranslation } from "./schema";
import type { Lesson } from "./types";
import { getLesson } from "./loader";
import hiFractions from "@/content/lessons/math/hi/fractions-decimals.json";
import hiPercentages from "@/content/lessons/math/hi/percentages.json";
import hiProfit from "@/content/lessons/math/hi/profit-loss-discount.json";
import hiRatio from "@/content/lessons/math/hi/ratio-proportion.json";
import hiRational from "@/content/lessons/math/hi/rational-numbers.json";
import hiEquations from "@/content/lessons/math/hi/linear-equations.json";
import hiMensuration from "@/content/lessons/math/hi/mensuration.json";
import hiForces from "@/content/lessons/science/hi/exploring-forces.json";
import hiPressure from "@/content/lessons/science/hi/pressure-winds.json";
import hiMatter from "@/content/lessons/science/hi/elements-compounds-mixtures.json";
import hiWhatIsAi from "@/content/lessons/ai/hi/what-is-ai.json";
import hiProjectCycle from "@/content/lessons/ai/hi/project-cycle.json";
import hiEvaluation from "@/content/lessons/ai/hi/evaluating-models.json";
import guFractions from "@/content/lessons/math/gu/fractions-decimals.json";
import guPercentages from "@/content/lessons/math/gu/percentages.json";
import guProfit from "@/content/lessons/math/gu/profit-loss-discount.json";
import guRatio from "@/content/lessons/math/gu/ratio-proportion.json";
import guRational from "@/content/lessons/math/gu/rational-numbers.json";
import guEquations from "@/content/lessons/math/gu/linear-equations.json";
import guMensuration from "@/content/lessons/math/gu/mensuration.json";
import guForces from "@/content/lessons/science/gu/exploring-forces.json";
import guPressure from "@/content/lessons/science/gu/pressure-winds.json";
import guMatter from "@/content/lessons/science/gu/elements-compounds-mixtures.json";
import guWhatIsAi from "@/content/lessons/ai/gu/what-is-ai.json";
import guProjectCycle from "@/content/lessons/ai/gu/project-cycle.json";
import guEvaluation from "@/content/lessons/ai/gu/evaluating-models.json";
import hiElectricity from "@/content/lessons/science/hi/electricity-effects.json";
import guElectricity from "@/content/lessons/science/gu/electricity-effects.json";
import hiNlp from "@/content/lessons/ai/hi/natural-language-processing.json";
import guNlp from "@/content/lessons/ai/gu/natural-language-processing.json";
import hiLinearTwo from "@/content/lessons/math/hi/linear-two-variables.json";
import hiCoordinate from "@/content/lessons/math/hi/coordinate-geometry.json";
import hiPolynomials from "@/content/lessons/math/hi/polynomials.json";
import hiStatistics from "@/content/lessons/math/hi/statistics.json";
import hiQuadratic from "@/content/lessons/math/hi/quadratic-equations.json";
import hiTrigonometry from "@/content/lessons/math/hi/trigonometry.json";
import guLinearTwo from "@/content/lessons/math/gu/linear-two-variables.json";
import guCoordinate from "@/content/lessons/math/gu/coordinate-geometry.json";
import guPolynomials from "@/content/lessons/math/gu/polynomials.json";
import guStatistics from "@/content/lessons/math/gu/statistics.json";
import guQuadratic from "@/content/lessons/math/gu/quadratic-equations.json";
import guTrigonometry from "@/content/lessons/math/gu/trigonometry.json";

// Explanations in Indian languages, keyed by lesson. Validated when this
// module loads, so a missing section or a changed number fails the build.

export type { ExplainLang };

const sources: [string, unknown][] = [
  ["content/lessons/math/hi/fractions-decimals.json", hiFractions],
  ["content/lessons/math/hi/percentages.json", hiPercentages],
  ["content/lessons/math/hi/ratio-proportion.json", hiRatio],
  ["content/lessons/math/hi/profit-loss-discount.json", hiProfit],
  ["content/lessons/math/hi/rational-numbers.json", hiRational],
  ["content/lessons/math/hi/linear-equations.json", hiEquations],
  ["content/lessons/math/hi/mensuration.json", hiMensuration],
  ["content/lessons/science/hi/exploring-forces.json", hiForces],
  ["content/lessons/science/hi/pressure-winds.json", hiPressure],
  ["content/lessons/science/hi/elements-compounds-mixtures.json", hiMatter],
  ["content/lessons/ai/hi/what-is-ai.json", hiWhatIsAi],
  ["content/lessons/ai/hi/project-cycle.json", hiProjectCycle],
  ["content/lessons/ai/hi/evaluating-models.json", hiEvaluation],
  ["content/lessons/math/gu/fractions-decimals.json", guFractions],
  ["content/lessons/math/gu/percentages.json", guPercentages],
  ["content/lessons/math/gu/profit-loss-discount.json", guProfit],
  ["content/lessons/math/gu/ratio-proportion.json", guRatio],
  ["content/lessons/math/gu/rational-numbers.json", guRational],
  ["content/lessons/math/gu/linear-equations.json", guEquations],
  ["content/lessons/math/gu/mensuration.json", guMensuration],
  ["content/lessons/science/gu/exploring-forces.json", guForces],
  ["content/lessons/science/gu/pressure-winds.json", guPressure],
  ["content/lessons/science/gu/elements-compounds-mixtures.json", guMatter],
  ["content/lessons/ai/gu/what-is-ai.json", guWhatIsAi],
  ["content/lessons/ai/gu/project-cycle.json", guProjectCycle],
  ["content/lessons/ai/gu/evaluating-models.json", guEvaluation],
  ["content/lessons/science/hi/electricity-effects.json", hiElectricity],
  ["content/lessons/science/gu/electricity-effects.json", guElectricity],
  ["content/lessons/ai/hi/natural-language-processing.json", hiNlp],
  ["content/lessons/ai/gu/natural-language-processing.json", guNlp],
  ["content/lessons/math/hi/linear-two-variables.json", hiLinearTwo],
  ["content/lessons/math/hi/coordinate-geometry.json", hiCoordinate],
  ["content/lessons/math/hi/polynomials.json", hiPolynomials],
  ["content/lessons/math/hi/statistics.json", hiStatistics],
  ["content/lessons/math/hi/quadratic-equations.json", hiQuadratic],
  ["content/lessons/math/hi/trigonometry.json", hiTrigonometry],
  ["content/lessons/math/gu/linear-two-variables.json", guLinearTwo],
  ["content/lessons/math/gu/coordinate-geometry.json", guCoordinate],
  ["content/lessons/math/gu/polynomials.json", guPolynomials],
  ["content/lessons/math/gu/statistics.json", guStatistics],
  ["content/lessons/math/gu/quadratic-equations.json", guQuadratic],
  ["content/lessons/math/gu/trigonometry.json", guTrigonometry],
];

const all: LessonTranslation[] = sources.map(([file, raw]) => {
  const r = TranslationSchema.safeParse(raw);
  if (!r.success) throw new Error(`${file}: ${r.error.issues.map((i) => `${i.path.join(".")}: ${i.message}`).join("; ")}`);
  return r.data;
});

/** Numbers written with digits ("0.25", "1200"), as a sorted multiset. */
export function digitsIn(text: string): number[] {
  return (text.match(/\d+(?:\.\d+)?/g) ?? []).map(Number).sort((a, b) => a - b);
}

/**
 * Problems with a translation compared with its English lesson: missing or
 * extra sections/concepts, a different number of examples, or a number that
 * appears in the English text but not in the translation.
 */
export function translationProblems(lesson: Lesson, t: LessonTranslation): string[] {
  const out: string[] = [];
  const sectionIds = new Set(lesson.sections.map((s) => s.id));
  const conceptIds = new Set(lesson.concepts.map((c) => c.id));
  for (const s of lesson.sections) {
    const tr = t.sections[s.id];
    if (!tr) {
      out.push(`section "${s.id}" is missing`);
      continue;
    }
    const pairs: [string, string, string | undefined][] = [
      ["narration", s.narration, tr.narration],
      ["simpler", s.simpler ?? "", tr.simpler],
      ...s.examples.map((e, i) => [`example ${i + 1}`, e, tr.examples[i]] as [string, string, string | undefined]),
    ];
    if (s.examples.length !== tr.examples.length) out.push(`section "${s.id}" has ${tr.examples.length} examples, English has ${s.examples.length}`);
    for (const [what, en, local] of pairs) {
      if (!en) continue;
      const have = digitsIn(local ?? "");
      for (const n of new Set(digitsIn(en))) if (!have.includes(n)) out.push(`section "${s.id}" ${what}: number ${n} is missing`);
    }
  }
  for (const s of lesson.sections) {
    const w = t.sections[s.id]?.workedExample;
    if (!w) continue;
    if (!s.workedExample) out.push(`section "${s.id}" has a worked example, English has none`);
    else {
      const en = [s.workedExample.problem, ...s.workedExample.steps, s.workedExample.answer].join(" ");
      const have = digitsIn([w.problem, ...w.steps, w.answer].join(" "));
      for (const n of new Set(digitsIn(en))) if (!have.includes(n)) out.push(`section "${s.id}" worked example: number ${n} is missing`);
    }
  }
  // Questions: same ids as the English lesson, and every number of the prompt kept.
  const questions = new Map([...lesson.checks, ...lesson.practice, ...lesson.quiz].map((q) => [q.id, q]));
  for (const [qid, tq] of Object.entries(t.questions ?? {})) {
    const q = questions.get(qid);
    if (!q) {
      out.push(`unknown question "${qid}"`);
      continue;
    }
    const have = digitsIn(tq.prompt);
    for (const n of new Set(digitsIn(q.prompt))) if (!have.includes(n)) out.push(`question "${qid}" prompt: number ${n} is missing`);
    if (tq.hints && tq.hints.length !== q.hints.length) out.push(`question "${qid}" has ${tq.hints.length} hints, English has ${q.hints.length}`);
    if (tq.explanation) {
      const got = digitsIn(tq.explanation);
      for (const n of new Set(digitsIn(q.explanation))) if (!got.includes(n)) out.push(`question "${qid}" explanation: number ${n} is missing`);
    }
    (tq.hints ?? []).forEach((h, i) => {
      const got = digitsIn(h);
      for (const n of new Set(digitsIn(q.hints[i] ?? ""))) if (!got.includes(n)) out.push(`question "${qid}" hint ${i + 1}: number ${n} is missing`);
    });
  }
  for (const [k, tm] of Object.entries(t.misconceptions ?? {})) {
    const m = lesson.misconceptions.find((x) => x.id === k);
    if (!m) {
      out.push(`unknown misconception "${k}"`);
      continue;
    }
    const got = digitsIn(tm.remediation);
    for (const n of new Set(digitsIn(m.remediation))) if (!got.includes(n)) out.push(`mistake "${k}": number ${n} is missing`);
  }

  if (t.objectives && t.objectives.length !== lesson.objectives.length)
    out.push(`${t.objectives.length} objectives, English has ${lesson.objectives.length}`);
  for (const k of Object.keys(t.sections)) if (!sectionIds.has(k)) out.push(`unknown section "${k}"`);
  for (const c of conceptIds) if (!t.concepts[c]) out.push(`concept "${c}" has no title`);
  for (const k of Object.keys(t.concepts)) if (!conceptIds.has(k)) out.push(`unknown concept "${k}"`);
  return out;
}

export function getTranslation(lessonId: string, lang: ExplainLang): LessonTranslation | undefined {
  return all.find((t) => t.lessonId === lessonId && t.language === lang);
}

export function listTranslations(): LessonTranslation[] {
  return all;
}

// Fail the build on any mismatch with the English lessons.
for (const t of all) {
  const lesson = getLesson(t.lessonId);
  if (!lesson) throw new Error(`Translation for unknown lesson "${t.lessonId}"`);
  const problems = translationProblems(lesson, t);
  if (problems.length) throw new Error(`${t.language} ${t.lessonId}: ${problems.join("; ")}`);
}
