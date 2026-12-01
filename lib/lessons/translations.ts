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
