import { describe, expect, it } from "vitest";
import {
  SCORING,
  applyAttempt,
  describeMastery,
  emptyMastery,
  lessonMastery,
  recordAttempt,
} from "@/lib/learning/mastery";

const run = (answers: boolean[], hint = false) =>
  answers.reduce((m, correct) => applyAttempt(m, { correct, hintUsed: hint }), emptyMastery("c"));

describe("mastery engine", () => {
  it("starts as new", () => {
    expect(emptyMastery("c").status).toBe("new");
  });

  it("rewards correct answers and penalises wrong ones, clamped to 0..100", () => {
    expect(run([true]).score).toBe(SCORING.correct);
    expect(run([false]).score).toBe(0);
    expect(run([true, true, true, true, true]).score).toBe(100);
  });

  it("gives less credit when a hint was used", () => {
    expect(run([true], true).score).toBe(SCORING.correctWithHint);
  });

  it("requires several correct answers before mastery (not one lucky guess)", () => {
    expect(run([true]).status).toBe("learning");
    expect(run([true, true]).status).toBe("learning");
    expect(run([true, true, true]).status).toBe("mastered");
  });

  it("is not mastered if the latest answer was wrong", () => {
    expect(run([true, true, true, true, false]).status).not.toBe("mastered");
  });

  it("flags revision after two wrong answers in a row", () => {
    expect(run([true, false, false]).status).toBe("needs-revision");
  });

  it("tracks misconceptions and resolves them after a correct streak", () => {
    let m = applyAttempt(emptyMastery("c"), { correct: false, misconceptionId: "m1" });
    m = applyAttempt(m, { correct: false, misconceptionId: "m1" });
    expect(m.misconceptions).toEqual(["m1"]);
    m = applyAttempt(m, { correct: true });
    expect(m.misconceptions).toEqual(["m1"]);
    m = applyAttempt(m, { correct: true });
    expect(m.misconceptions).toEqual([]);
  });

  it("does not mutate the previous state", () => {
    const a = emptyMastery("c");
    applyAttempt(a, { correct: true });
    expect(a.attempts).toBe(0);
  });

  it("summarises a lesson", () => {
    let map = recordAttempt({}, "a", { correct: true });
    map = recordAttempt(map, "a", { correct: true });
    map = recordAttempt(map, "a", { correct: true });
    map = recordAttempt(map, "b", { correct: false });
    map = recordAttempt(map, "b", { correct: false });
    const s = lessonMastery({ concepts: [{ id: "a" }, { id: "b" }, { id: "c" }] as never }, map);
    expect(s).toMatchObject({ mastered: 1, total: 3, needsRevision: ["b"], notStarted: ["c"] });
    expect(s.percent).toBe(25);
  });

  it("describes mastery in plain text", () => {
    expect(describeMastery(run([true, false]))).toMatch(/1 of 2 answers correct/);
    expect(describeMastery(emptyMastery("x"))).toBe("Not started yet.");
  });
});

describe("recovery is not revision", () => {
  it("wrong then right-with-hint stays 'learning'", () => {
    let m = emptyMastery("c");
    m = applyAttempt(m, { correct: false });
    m = applyAttempt(m, { correct: true, hintUsed: true });
    expect(m.status).toBe("learning");
  });

  it("weak after three tries with a wrong last answer needs revision", () => {
    let m = emptyMastery("c");
    m = applyAttempt(m, { correct: true, hintUsed: true });
    m = applyAttempt(m, { correct: false });
    m = applyAttempt(m, { correct: true, hintUsed: true });
    m = applyAttempt(m, { correct: false });
    expect(m.score).toBeLessThan(40);
    expect(m.status).toBe("needs-revision");
  });
});
