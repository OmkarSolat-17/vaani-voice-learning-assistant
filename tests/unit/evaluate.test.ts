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

describe("word answers in science and AI", () => {
  const base = { id: "q", conceptId: "c", prompt: "?", hints: [], explanation: "Because.", misconceptionAnswers: [], accept: [] as string[] };

  it("a reject phrase beats a contained answer: 'non-contact' is not 'contact'", () => {
    const q = { ...base, expected: "contact", type: "short-answer" as const, reject: ["non contact", "noncontact", "not contact", "no contact"] };
    expect(evaluateAnswer(q, "contact").correct).toBe(true);
    expect(evaluateAnswer(q, "It is a contact force").correct).toBe(true);
    expect(evaluateAnswer(q, "non-contact").correct).toBe(false);
    expect(evaluateAnswer(q, "noncontact").correct).toBe(false);
    expect(evaluateAnswer(q, "it is not contact").correct).toBe(false);
  });

  it("without a reject list, nothing changes", () => {
    const q = { ...base, expected: "non-contact", type: "short-answer" as const, accept: ["noncontact"] };
    expect(evaluateAnswer(q, "non contact").correct).toBe(true);
    expect(evaluateAnswer(q, "contact").correct).toBe(false);
  });

  it("understands AI terms as the Hindi lesson says them", () => {
    const fn = { ...base, expected: "false negative", type: "short-answer" as const, reject: ["true negative", "false positive", "true positive"] };
    expect(evaluateAnswer(fn, "फ़ॉल्स नेगेटिव").correct).toBe(true);
    expect(evaluateAnswer(fn, "फॉल्स पॉजिटिव").correct).toBe(false);
    expect(evaluateAnswer(fn, "ट्रू नेगेटिव").correct).toBe(false);
    const test = { ...base, expected: "testing data", type: "short-answer" as const, reject: ["training"] };
    expect(evaluateAnswer(test, "टेस्टिंग डेटा").correct).toBe(true);
    expect(evaluateAnswer(test, "ट्रेनिंग डेटा").correct).toBe(false);
    const data = { ...base, expected: "data", type: "short-answer" as const, reject: ["computer vision"] };
    expect(evaluateAnswer(data, "डेटा").correct).toBe(true);
    expect(evaluateAnswer(data, "ડેટા").correct).toBe(true);
  });

  it("understands the subject word in Hindi or Gujarati", () => {
    const compound = { ...base, expected: "compound", type: "short-answer" as const };
    expect(evaluateAnswer(compound, "यौगिक").correct).toBe(true);
    expect(evaluateAnswer(compound, "यह यौगिक है").correct).toBe(true);
    expect(evaluateAnswer(compound, "સંયોજન").correct).toBe(true);
    expect(evaluateAnswer(compound, "मिश्रण").correct).toBe(false);
    const nc = { ...base, expected: "non-contact", type: "short-answer" as const, accept: ["noncontact"] };
    expect(evaluateAnswer(nc, "असंपर्क बल").correct).toBe(true);
    const c = { ...base, expected: "contact", type: "short-answer" as const, reject: ["non contact"] };
    expect(evaluateAnswer(c, "संपर्क बल").correct).toBe(true);
    expect(evaluateAnswer(c, "असंपर्क बल").correct).toBe(false);
    const bias = { ...base, expected: "bias", type: "short-answer" as const };
    expect(evaluateAnswer(bias, "पक्षपात").correct).toBe(true);
  });

  it("Hindi number phrases still work after the glossary step", () => {
    const q = { ...base, expected: "40 out of 100", type: "conceptual" as const };
    expect(evaluateAnswer(q, "सौ में से चालीस").correct).toBe(true);
    const n = { ...base, expected: "25", type: "numeric" as const };
    expect(evaluateAnswer(n, "पच्चीस").correct).toBe(true);
  });
});
