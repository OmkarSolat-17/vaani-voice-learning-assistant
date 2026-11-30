import { describe, expect, it } from "vitest";
import { getLesson } from "@/lib/lessons/loader";
import { evaluateAnswer } from "@/lib/quiz/evaluate";
import { nextStep, startFlow } from "@/lib/learning/flow";
import {
  WARMUP_MAX,
  improvementText,
  planAfterWarmup,
  sanitizePretest,
  warmupIntro,
  warmupOffer,
  warmupQuestions,
} from "@/lib/learning/pretest";
import { migrateProgress, newProgress } from "@/lib/progress/model";
import { parseCommand } from "@/lib/tutor/commands";

const pct = getLesson("math-percentages")!;
const profit = getLesson("math-profit-loss-discount")!;

describe("warm-up questions", () => {
  it("one fresh, gradable question per concept, at most 4, same per seed", () => {
    const qs = warmupQuestions(pct, 11);
    expect(qs.map((q) => q.conceptId)).toEqual(pct.concepts.map((c) => c.id));
    expect(qs.length).toBeLessThanOrEqual(WARMUP_MAX);
    for (const q of qs) expect(evaluateAnswer(q, String(q.expected), pct.misconceptions).correct).toBe(true);
    expect(warmupQuestions(pct, 11).map((q) => q.prompt)).toEqual(qs.map((q) => q.prompt));
    expect(warmupQuestions(profit, 3)).toHaveLength(3);
  });

  it("speaks briefly", () => {
    const [q] = warmupQuestions(pct, 2);
    expect(warmupOffer(4)).toBe("Or say warm up: 4 quick questions, and I'll skip what you already know.");
    expect(warmupIntro(q, 4)).toMatch(/^Warm-up: 4 quick questions to find what you already know\. One try each, no hints\. Say skip if you don't know\. Question 1: /);
  });
});

describe("planAfterWarmup", () => {
  it("starts at the first unknown section and names what is skipped", () => {
    const plan = planAfterWarmup(pct, new Set(["meaning", "to-fraction-decimal"]));
    expect(plan.start).toEqual({ kind: "section", index: 2 });
    expect(plan.message).toBe(
      "You already know What percent means and Percent as a fraction and a decimal, so we'll skip those. Let's start with Finding a percentage of a number.",
    );
  });
  it("starts from the beginning when nothing is known", () => {
    expect(planAfterWarmup(pct, new Set())).toEqual({
      start: { kind: "section", index: 0 },
      message: "Thanks! Now we know where to start. Let's learn it together.",
    });
  });
  it("goes straight to the quiz when everything is known", () => {
    const plan = planAfterWarmup(pct, new Set(pct.concepts.map((c) => c.id)));
    expect(plan.start.kind === "quiz" || plan.start.kind === "practice").toBe(true);
    expect(plan.message).toMatch(/^You already know every idea in this lesson!/);
  });
});

describe("skipping known ideas in the flow", () => {
  it("skips known sections from the welcome, after a section, and after its check", () => {
    const known = new Set(["to-fraction-decimal"]);
    expect(nextStep(startFlow(), pct, new Set(), new Set(["meaning"]))).toEqual({ kind: "section", index: 1 });
    const afterFirst = nextStep({ kind: "section", index: 0 }, pct, new Set(), known);
    // section 0's check comes first, and it returns past the known section 1
    expect(afterFirst.kind).toBe("check");
    expect(afterFirst.kind === "check" && afterFirst.returnTo).toEqual({ kind: "section", index: 2 });
    // without warm-up results nothing changes
    expect(nextStep(startFlow(), pct)).toEqual({ kind: "section", index: 0 });
  });
});

describe("improvement", () => {
  it("compares warm-up and quiz honestly", () => {
    expect(improvementText({ correct: 1, total: 4 }, { correct: 4, total: 5 })).toBe(
      "In the warm-up you got 1 of 4, 25 percent. In the quiz you got 80 percent. That's up 55 points. Well done!",
    );
    expect(improvementText({ correct: 2, total: 4 }, { correct: 5, total: 10 })).toMatch(/The same as before/);
    expect(improvementText({ correct: 4, total: 4 }, { correct: 3, total: 5 })).toMatch(/A little lower than the warm-up/);
  });
});

describe("pretest storage", () => {
  it("round-trips and rejects nonsense", () => {
    const pretest = { at: "2026-11-30T10:00:00.000Z", correct: 1, total: 4, known: ["meaning"] };
    const rec = { ...newProgress(pct.id, "s1"), pretest };
    expect(migrateProgress(JSON.parse(JSON.stringify(rec)))?.pretest).toEqual(pretest);
    expect(sanitizePretest({ ...pretest, correct: 5 })).toBeUndefined();
    expect(sanitizePretest({ ...pretest, total: 0 })).toBeUndefined();
    expect(sanitizePretest({ ...pretest, at: 3 })).toBeUndefined();
    expect(sanitizePretest({ ...pretest, known: ["a", 2] })?.known).toEqual(["a"]);
    expect(migrateProgress({ ...rec, pretest: "x" })?.pretest).toBeUndefined();
  });
});

describe("warm up command", () => {
  it.each(["warm up", "warm-up", "warmup", "do the warm up", "test me first", "check what I know", "skip what I already know"])(
    "%s",
    (said) => {
      expect(parseCommand(said, { answering: false }).kind).toBe("warmup");
    },
  );
});
