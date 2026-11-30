import { describe, expect, it } from "vitest";
import { evaluateAnswer, normalizeAnswer } from "@/lib/quiz/evaluate";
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
  accept: ["per hundred", "out of 100"],
  type: "conceptual",
  explanation: "Percent means out of one hundred.",
};

describe("normalizeAnswer", () => {
  it("lowercases and strips punctuation", () => {
    expect(normalizeAnswer("  Out of, One HUNDRED! ")).toBe("out of one hundred");
  });
});

describe("evaluateAnswer", () => {
  it("accepts the exact expected answer", () => {
    expect(evaluateAnswer(concept, "Out of one hundred").correct).toBe(true);
  });

  it("accepts alternative phrasings", () => {
    expect(evaluateAnswer(concept, "per hundred").correct).toBe(true);
  });

  it("matches numbers embedded in a sentence", () => {
    expect(evaluateAnswer(numeric, "I think it is 50").correct).toBe(true);
  });

  it("rejects a wrong number and returns the explanation", () => {
    const r = evaluateAnswer(numeric, "25");
    expect(r.correct).toBe(false);
    expect(r.feedback).toBe(numeric.explanation);
  });
});
