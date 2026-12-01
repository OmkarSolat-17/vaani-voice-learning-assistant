import { sayAloud } from "@/lib/authoring/check";
import { lintText } from "@/lib/authoring/earLint";
import { describe, expect, it } from "vitest";
import { QuestionSchema } from "@/lib/lessons/schema";
import { getLesson, listLessons } from "@/lib/lessons/loader";
import { evaluateAnswer } from "@/lib/quiz/evaluate";
import {
  TEMPLATES,
  buildQuestion,
  fmt,
  generateForMisconception,
  generateQuestion,
  seededRng,
  templatesFor,
} from "@/lib/practice/generators";

const SYMBOLS = /\d\s*[/:]\s*\d|[%₹]/;
const SEEDS = Array.from({ length: 150 }, (_, i) => i * 104729 + 17);

describe("seeded randomness", () => {
  it("is reproducible", () => {
    const a = seededRng(42);
    const b = seededRng(42);
    expect([a.next(), a.int(1, 6), a.pick(["x", "y", "z"])]).toEqual([b.next(), b.int(1, 6), b.pick(["x", "y", "z"])]);
    expect(generateQuestion("math-percentages", "percent-of", 7)).toEqual(generateQuestion("math-percentages", "percent-of", 7));
  });

  it("formats numbers for speech and grading", () => {
    expect(fmt(0.25)).toBe("0.25");
    expect(fmt(13.04347)).toBe("13.04");
    expect(fmt(150)).toBe("150");
  });
});

describe("every concept has a generator", () => {
  for (const lesson of listLessons()) {
    it(lesson.id, () => {
      for (const c of lesson.concepts) expect(templatesFor(lesson.id, c.id).length, c.id).toBeGreaterThan(0);
    });
  }
});

// The core guarantee: every generated question is valid, its own answer is
// graded correct, and each misconception answer is detected — never correct.
describe.each(TEMPLATES.map((t) => [t.id, t] as const))("template %s", (_id, t) => {
  const lesson = getLesson(t.lessonId)!;
  const misIds = new Set(lesson.misconceptions.map((m) => m.id));

  it("belongs to a real lesson and concept", () => {
    expect(lesson).toBeDefined();
    expect(lesson.concepts.map((c) => c.id)).toContain(t.conceptId);
  });

  it("produces valid, self-consistent questions for 150 seeds", () => {
    const prompts = new Set<string>();
    for (const seed of SEEDS) {
      const built = buildQuestion(t, seed);
      prompts.add(built.prompt);
      expect(QuestionSchema.safeParse(built).success).toBe(true);
      // spoken text never uses 3/4, 2:3, % or ₹, which TTS voices misread
      for (const spoken of [built.prompt, built.explanation, ...built.hints]) expect(spoken).not.toMatch(SYMBOLS);

      // numeric answers are exact (never a rounded 0.38 for 0.375)
      if (built.type === "numeric" && !built.expected.includes("/"))
        expect(Number(built.expected) * 100 % 1, built.prompt).toBeCloseTo(0, 6);
      const right = evaluateAnswer(built, built.expected, lesson.misconceptions);
      expect(right.correct, `${built.prompt} -> ${built.expected}`).toBe(true);
      // ...and as a student would say it ("minus 3 over 4", "0 point 25")
      const said = evaluateAnswer(built, sayAloud(built.expected), lesson.misconceptions);
      expect(said.correct, `${built.prompt} -> "${sayAloud(built.expected)}"`).toBe(true);
      // the ear-lint finds nothing a voice would misread
      for (const spoken of [built.prompt, built.explanation, ...built.hints])
        expect(lintText(spoken, "x").filter((i) => i.severity === "error"), spoken).toEqual([]);
      for (const m of built.misconceptionAnswers) {
        expect(misIds.has(m.misconceptionId)).toBe(true);
        const wrong = evaluateAnswer(built, m.answer, lesson.misconceptions);
        expect(wrong.correct, `${built.prompt}: ${m.answer}`).toBe(false);
        expect(wrong.misconceptionId, `${built.prompt}: ${m.answer}`).toBe(m.misconceptionId);
      }
    }
    // enough variety to feel endless
    expect(prompts.size).toBeGreaterThan(8);
  });
});

describe("spoken answers to generated questions", () => {
  it("accepts number words and 'over' / 'to'", () => {
    const q = generateQuestion("math-ratio-proportion", "simplify-ratio", 3)!;
    const [a, b] = q.expected.split(":");
    expect(evaluateAnswer(q, `${a} to ${b}`).correct).toBe(true);
    const f = generateQuestion("math-fractions-decimals", "equivalent", 11)!;
    if (f.type === "short-answer") {
      const [n, d] = f.expected.split("/");
      expect(evaluateAnswer(f, `${n} over ${d}`).correct).toBe(true);
    }
  });
});

describe("generateForMisconception", () => {
  it("targets the same mistake with new numbers", () => {
    const q = generateForMisconception("math-percentages", "to-fraction-decimal", "m-divide-by-ten", 5)!;
    expect(q.misconceptionAnswers.map((m) => m.misconceptionId)).toContain("m-divide-by-ten");
    const q2 = generateForMisconception("math-profit-loss-discount", "discount", "m-percent-as-rupees", 99)!;
    expect(q2.misconceptionAnswers.map((m) => m.misconceptionId)).toContain("m-percent-as-rupees");
  });

  it("returns null for unknown concepts", () => {
    expect(generateQuestion("math-percentages", "nope", 1)).toBeNull();
  });
});

describe("spoken grammar", () => {
  it("never says '1' before a plural noun (e.g. '1 mangoes')", () => {
    for (const t of TEMPLATES) {
      for (let seed = 1; seed <= 300; seed++) {
        const p = buildQuestion(t, seed).prompt;
        expect(p, `${t.id} seed ${seed}`).not.toMatch(/(?<![\d.])1 (?!of\b|out\b|to\b|is\b|and\b|part\b|whole\b|equals\b|minus\b|plus\b|times\b)[a-z]+s\b/);
      }
    }
  });
});

describe("spoken grammar in science and AI", () => {
  it("never says '1 true positives' or '1 false negatives'", () => {
    for (const t of TEMPLATES.filter((x) => x.lessonId.startsWith("ai-") || x.lessonId.startsWith("sci-")))
      for (let seed = 1; seed <= 300; seed++) {
        const p = buildQuestion(t, seed).prompt;
        expect(p, `${t.id} seed ${seed}`).not.toMatch(/(?<![\d.])1 (?:true|false) (?:positives|negatives)\b/);
      }
  });
});
