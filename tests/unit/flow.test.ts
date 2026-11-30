import { describe, expect, it } from "vitest";
import { gotoQuiz, nextStep, phaseLabel, startFlow } from "@/lib/lessons/flow";
import { getLesson } from "@/lib/lessons/loader";

const lesson = getLesson("math-percentages")!;

describe("lesson flow", () => {
  it("starts at welcome and moves into the first section", () => {
    const s = startFlow();
    expect(s).toEqual({ kind: "welcome" });
    expect(nextStep(s, lesson)).toEqual({ kind: "section", index: 0 });
  });

  it("walks every step and ends on summary", () => {
    let s = startFlow();
    const seen: string[] = [];
    for (let i = 0; i < 50 && s.kind !== "summary"; i++) {
      s = nextStep(s, lesson);
      seen.push(s.kind);
    }
    expect(s.kind).toBe("summary");
    expect(seen).toContain("section");
    expect(seen).toContain("quiz");
  });

  it("summary is terminal", () => {
    expect(nextStep({ kind: "summary" }, lesson)).toEqual({ kind: "summary" });
  });

  it("gotoQuiz jumps to the first question", () => {
    expect(gotoQuiz()).toEqual({ kind: "quiz", index: 0 });
  });

  it("labels phases for display", () => {
    expect(phaseLabel({ kind: "welcome" }, lesson)).toBe("Introduction");
    expect(phaseLabel({ kind: "quiz", index: 0 }, lesson)).toMatch(/Quiz question 1 of/);
  });
});
