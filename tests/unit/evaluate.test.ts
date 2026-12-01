import { describe, expect, it } from "vitest";
import { evaluateAnswer } from "@/lib/quiz/evaluate";
import { getLesson, listLessons } from "@/lib/lessons/loader";
import type { QuizQuestion } from "@/lib/lessons/types";

const base = { conceptId: "c", accept: [], hints: [], misconceptionAnswers: [] };

const numeric: QuizQuestion = {
  ...base,
  id: "n",
  prompt: "What is 50 percent of 100?",
  expected: "50",
  type: "numeric",
  explanation: "Half of 100 is 50.",
};

const concept: QuizQuestion = {
  ...base,
  id: "c",
  prompt: "What does percent mean?",
  expected: "out of one hundred",
  accept: ["per hundred"],
  type: "conceptual",
  explanation: "Percent means out of one hundred.",
};

describe("evaluateAnswer", () => {
  it("accepts the exact expected answer and phrasings inside a sentence", () => {
    expect(evaluateAnswer(concept, "Out of one hundred").correct).toBe(true);
    expect(evaluateAnswer(concept, "it means out of 100").correct).toBe(true);
    expect(evaluateAnswer(concept, "per hundred").correct).toBe(true);
  });

  it("matches spoken numbers", () => {
    expect(evaluateAnswer(numeric, "I think it is fifty").correct).toBe(true);
    expect(evaluateAnswer(numeric, "50 rupees").correct).toBe(true);
  });

  it("rejects a wrong number and returns the explanation", () => {
    const r = evaluateAnswer(numeric, "25");
    expect(r.correct).toBe(false);
    expect(r.feedback).toBe(numeric.explanation);
  });

  it("flags empty answers without grading them", () => {
    const r = evaluateAnswer(numeric, "  ...  ");
    expect(r.empty).toBe(true);
    expect(r.correct).toBe(false);
  });

  it("respects numeric tolerance", () => {
    const q = { ...numeric, expected: "13.04", tolerance: 0.05 };
    expect(evaluateAnswer(q, "13").correct).toBe(true);
    expect(evaluateAnswer({ ...q, tolerance: undefined }, "13").correct).toBe(false);
  });

  it("detects a known misconception and gives targeted remediation", () => {
    const lesson = getLesson("math-percentages")!;
    const q3 = lesson.quiz.find((q) => q.id === "q3")!; // 8% as a decimal
    const r = evaluateAnswer(q3, "zero point eight", lesson.misconceptions);
    expect(r.correct).toBe(false);
    expect(r.misconceptionId).toBe("m-divide-by-ten");
    expect(r.feedback).toMatch(/divide by 100, not by 10/);
  });

  it("treats fraction forms as the same answer", () => {
    const lesson = getLesson("math-fractions-decimals")!;
    const q = lesson.checks.find((x) => x.id === "f-c-equivalent")!;
    for (const a of ["3/4", "three quarters", "three fourths", "3 by 4"]) {
      expect(evaluateAnswer(q, a).correct, a).toBe(true);
    }
  });
});

// Self-consistency of all authored content: the expected answer must grade as
// correct, every accepted alternative too, and every misconception answer must
// be graded wrong AND recognised as that misconception.
describe.each(listLessons().map((l) => [l.id, l] as const))("content answers: %s", (_id, lesson) => {
  const all = [...lesson.checks, ...lesson.practice, ...lesson.quiz];
  it.each(all.map((q) => [q.id, q] as const))("%s grades consistently", (_qid, q) => {
    expect(evaluateAnswer(q, q.expected).correct).toBe(true);
    for (const a of q.accept) expect(evaluateAnswer(q, a).correct, a).toBe(true);
    for (const ma of q.misconceptionAnswers) {
      const r = evaluateAnswer(q, ma.answer, lesson.misconceptions);
      expect(r.correct, ma.answer).toBe(false);
      expect(r.misconceptionId).toBe(ma.misconceptionId);
    }
  });
});

describe("negative answers", () => {
  const q = { id: "n", conceptId: "c", prompt: "What is 2 minus 5?", expected: "-3", accept: [], type: "numeric" as const, hints: [], explanation: "2 minus 5 is minus 3.", misconceptionAnswers: [{ answer: "3", misconceptionId: "m-sign" }] };
  it("accepts the negative however it is said or typed", () => {
    for (const a of ["-3", "minus 3", "negative three", "the answer is minus 3"]) expect(evaluateAnswer(q, a).correct, a).toBe(true);
  });
  it("marks the positive number wrong and names the sign mistake", () => {
    const r = evaluateAnswer(q, "3");
    expect(r.correct).toBe(false);
    expect(r.misconceptionId).toBe("m-sign");
  });
});
