import { describe, expect, it } from "vitest";
import { getLesson } from "@/lib/lessons/loader";
import { shouldConfirmAnswer, confirmPrompt } from "@/lib/speech/confirm";

const lesson = getLesson("math-percentages")!;
const q = lesson.checks.find((c) => c.id === "c-decimal")!; // 25% as a decimal = 0.25

describe("shouldConfirmAnswer", () => {
  it("never questions a correct answer", () => {
    expect(shouldConfirmAnswer(q, "0.25", [{ transcript: "0.25", confidence: 0.3 }]).confirm).toBe(false);
  });

  it("confirms a wrong answer heard with low confidence", () => {
    const d = shouldConfirmAnswer(q, "2.5", [{ transcript: "2.5", confidence: 0.42 }], lesson.misconceptions);
    expect(d).toEqual({ confirm: true, heard: "2.5", reason: "low-confidence" });
  });

  it("confirms when another hypothesis would grade differently", () => {
    const d = shouldConfirmAnswer(
      q,
      "2.5",
      [
        { transcript: "2.5", confidence: 0.9 },
        { transcript: "0.25", confidence: 0 },
      ],
      lesson.misconceptions,
    );
    expect(d.reason).toBe("alternative-differs");
  });

  it("grades a confidently wrong answer without asking", () => {
    expect(shouldConfirmAnswer(q, "2.5", [{ transcript: "2.5", confidence: 0.95 }]).confirm).toBe(false);
    expect(shouldConfirmAnswer(q, "2.5", undefined).confirm).toBe(false);
  });

  it("treats confidence 0 as 'not reported'", () => {
    expect(shouldConfirmAnswer(q, "2.5", [{ transcript: "2.5", confidence: 0 }]).confirm).toBe(false);
  });

  it("has a clear spoken prompt", () => {
    expect(confirmPrompt("2.5")).toBe("I heard 2.5. Is that right? Say yes, or say your answer again.");
  });
});
