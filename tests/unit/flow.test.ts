import { describe, expect, it } from "vitest";
import {
  adhocCheck,
  canRetry,
  conceptOf,
  currentQuestion,
  gotoQuiz,
  isAnswering,
  nextStep,
  phaseLabel,
  retry,
  sanitizeStep,
  startFlow,
  type LessonStep,
} from "@/lib/learning/flow";
import { getLesson } from "@/lib/lessons/loader";

const lesson = getLesson("math-percentages")!;

function walk(): LessonStep[] {
  const asked = new Set<string>();
  const steps: LessonStep[] = [];
  let s = startFlow();
  for (let i = 0; i < 100 && s.kind !== "summary"; i++) {
    if (s.kind === "check") asked.add(s.questionId);
    s = nextStep(s, lesson, asked);
    steps.push(s);
  }
  return steps;
}

describe("flow v2", () => {
  it("visits every section, a check per concept, all practice and quiz, then summary", () => {
    const steps = walk();
    expect(steps.at(-1)).toEqual({ kind: "summary" });
    expect(steps.filter((s) => s.kind === "section")).toHaveLength(lesson.sections.length);
    expect(steps.filter((s) => s.kind === "check")).toHaveLength(lesson.concepts.length);
    expect(steps.filter((s) => s.kind === "practice")).toHaveLength(lesson.practice.length);
    expect(steps.filter((s) => s.kind === "quiz")).toHaveLength(lesson.quiz.length);
  });

  it("inserts a verification check right after a concept's section", () => {
    const s = nextStep({ kind: "section", index: 0 }, lesson);
    expect(s.kind).toBe("check");
    if (s.kind === "check") {
      expect(currentQuestion(s, lesson)?.conceptId).toBe(lesson.sections[0].conceptId);
      expect(s.returnTo).toEqual({ kind: "section", index: 1 });
      expect(nextStep(s, lesson)).toEqual({ kind: "section", index: 1 });
    }
  });

  it("skips checks that were already asked", () => {
    const first = nextStep({ kind: "section", index: 0 }, lesson);
    if (first.kind !== "check") throw new Error("expected check");
    const again = nextStep({ kind: "section", index: 0 }, lesson, new Set([first.questionId]));
    expect(again.kind === "check" && again.questionId).not.toBe(first.questionId);
  });

  it("creates ad-hoc checks for the current concept that return to the same step", () => {
    const here: LessonStep = { kind: "section", index: 2 };
    const c = adhocCheck(here, lesson, new Set());
    expect(c?.adhoc).toBe(true);
    expect(c?.returnTo).toEqual(here);
    expect(currentQuestion(c!, lesson)?.conceptId).toBe(conceptOf(here, lesson));
    expect(adhocCheck({ kind: "quiz", index: 0 }, lesson, new Set())).toBeNull();
  });

  it("allows one retry on checks and practice", () => {
    const p: LessonStep = { kind: "practice", index: 0, attempt: 0 };
    expect(canRetry(p)).toBe(true);
    expect(canRetry(retry(p))).toBe(false);
    expect(canRetry({ kind: "quiz", index: 0 })).toBe(false);
  });

  it("knows when the student is answering", () => {
    expect(isAnswering({ kind: "quiz", index: 0 })).toBe(true);
    expect(isAnswering({ kind: "section", index: 0 })).toBe(false);
  });

  it("jumps to the quiz", () => {
    expect(gotoQuiz(lesson)).toEqual({ kind: "quiz", index: 0 });
  });

  it("labels phases", () => {
    expect(phaseLabel({ kind: "section", index: 0 }, lesson)).toMatch(/^Section 1 of 4: What is a percentage/);
  });

  it("sanitises stored steps", () => {
    expect(sanitizeStep({ kind: "section", index: 2 }, lesson)).toEqual({ kind: "section", index: 2 });
    expect(sanitizeStep({ kind: "section", index: 99 }, lesson)).toEqual({ kind: "welcome" });
    expect(sanitizeStep("garbage", lesson)).toEqual({ kind: "welcome" });
    expect(
      sanitizeStep({ kind: "check", questionId: "gone", attempt: 0, returnTo: { kind: "quiz", index: 1 } }, lesson),
    ).toEqual({ kind: "quiz", index: 1 });
    const ok = { kind: "check", questionId: "c-meaning", attempt: 1, returnTo: { kind: "section", index: 1 }, adhoc: false };
    expect(sanitizeStep(ok, lesson)).toEqual(ok);
  });
});

describe("previousStep (go back)", () => {
  it("walks backwards through the lesson", async () => {
    const { previousStep } = await import("@/lib/learning/flow");
    expect(previousStep({ kind: "welcome" }, lesson)).toEqual({ kind: "welcome" });
    expect(previousStep({ kind: "section", index: 0 }, lesson)).toEqual({ kind: "welcome" });
    expect(previousStep({ kind: "section", index: 2 }, lesson)).toEqual({ kind: "section", index: 1 });
    expect(previousStep({ kind: "practice", index: 0, attempt: 1 }, lesson)).toEqual({ kind: "review" });
    expect(previousStep({ kind: "review" }, lesson)).toEqual({ kind: "section", index: lesson.sections.length - 1 });
    expect(previousStep({ kind: "quiz", index: 0 }, lesson).kind).toBe("practice");
    expect(previousStep({ kind: "summary" }, lesson)).toEqual({ kind: "quiz", index: lesson.quiz.length - 1 });
  });

  it("a check goes back to its explanation", async () => {
    const { previousStep, nextStep } = await import("@/lib/learning/flow");
    const check = nextStep({ kind: "section", index: 0 }, lesson);
    expect(check.kind).toBe("check");
    expect(previousStep(check, lesson)).toEqual({ kind: "section", index: 0 });
  });
});

describe("generated questions in the flow", async () => {
  const { findQuestion, morePractice, targetedFollowUp, sanitizeStep, currentQuestion, phaseLabel } = await import(
    "@/lib/learning/flow"
  );
  const { getLesson: get } = await import("@/lib/lessons/loader");
  const pct = get("math-percentages")!;

  it("more practice asks a fresh question on the current concept and returns", () => {
    const step = morePractice({ kind: "section", index: 1 }, pct, 1234)!;
    expect(step.kind).toBe("check");
    expect(step.adhoc).toBe(true);
    expect(step.returnTo).toEqual({ kind: "section", index: 1 });
    const q = currentQuestion(step, pct)!;
    expect(q.conceptId).toBe(pct.sections[1].conceptId);
    expect(phaseLabel(step, pct)).toBe("Extra practice");
  });

  it("from inside a check, returns to where that check would have gone", () => {
    const inner = morePractice({ kind: "section", index: 0 }, pct, 1)!;
    const again = morePractice(inner, pct, 2)!;
    expect(again.returnTo).toEqual({ kind: "section", index: 0 });
  });

  it("generated questions survive save and resume", () => {
    const step = morePractice({ kind: "practice", index: 0, attempt: 0 }, pct, 77)!;
    const restored = sanitizeStep(JSON.parse(JSON.stringify(step)), pct);
    expect(restored).toEqual(step);
    expect(findQuestion(pct, step.questionId)).toEqual(currentQuestion(step, pct));
    expect(sanitizeStep({ ...step, questionId: "gen-nope-1" }, pct)).toEqual(step.returnTo);
  });

  it("targets a misconception with a new question, but not in the quiz or twice in a row", () => {
    const q = pct.checks.find((c) => c.id === "c-decimal")!;
    const then = { kind: "section", index: 2 } as const;
    const follow = targetedFollowUp({ kind: "check", questionId: q.id, attempt: 1, returnTo: then, adhoc: false }, pct, q.id, "m-divide-by-ten", then, 9)!;
    const gq = currentQuestion(follow, pct)!;
    expect(gq.misconceptionAnswers.map((m) => m.misconceptionId)).toContain("m-divide-by-ten");
    expect(follow.returnTo).toEqual(then);
    expect(targetedFollowUp({ kind: "quiz", index: 0 }, pct, pct.quiz[0].id, "m-divide-by-ten", then, 9)).toBeNull();
    expect(targetedFollowUp(follow, pct, follow.questionId, "m-divide-by-ten", then, 9)).toBeNull();
  });
});
