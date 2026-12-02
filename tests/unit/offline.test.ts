import { describe, expect, it } from "vitest";
import { keywords, offlineAnswer } from "@/lib/tutor/offline";
import { getLesson } from "@/lib/lessons/loader";

const lesson = getLesson("math-percentages")!;

describe("offline tutor", () => {
  it("extracts keywords without stop-words", () => {
    expect(keywords("Why do we divide by 100?")).toEqual(["divide", "100"]);
  });

  it("answers 'why does this calculation work' from the FAQ", () => {
    const a = offlineAnswer(lesson, { mode: "ask", text: "Why do we divide by 100 in percentages?" });
    expect(a.kind).toBe("explanation");
    expect(a.source).toBe("faq:why-divide-100");
  });

  it("answers a score question from the right FAQ", () => {
    const a = offlineAnswer(lesson, { mode: "ask", text: "why multiply by 100 for my marks", conceptId: "as-percent" });
    expect(a.source).toBe("faq:why-multiply-100");
  });

  it("admits when something is not in the lesson instead of guessing", () => {
    const a = offlineAnswer(lesson, { mode: "ask", text: "Who won the cricket world cup?" });
    expect(a.kind).toBe("unsupported");
    expect(a.text).toMatch(/don't want to guess/);
  });

  it("simplifies using the authored simpler explanation for the concept", () => {
    const a = offlineAnswer(lesson, { mode: "simplify", conceptId: "percent-of" });
    expect(a.text).toBe(lesson.sections.find((s) => s.conceptId === "percent-of")!.simpler);
  });

  it("gives a worked example step by step", () => {
    const a = offlineAnswer(lesson, { mode: "example", conceptId: "percent-of" });
    expect(a.text).toMatch(/^Here is an example\. Find 25 percent of 80\./);
    expect(a.text).toMatch(/So the answer is 20\.$/);
  });

  it("falls back to listed examples when no worked example exists", () => {
    // Every lesson section now has a worked example, so remove them from a copy.
    const bare = { ...lesson, sections: lesson.sections.map((s) => ({ ...s, workedExample: undefined })) };
    const a = offlineAnswer(bare, { mode: "example", conceptId: "meaning" });
    expect(a.text).toMatch(/^For example:/);
  });

  it("handles empty questions", () => {
    expect(offlineAnswer(lesson, { mode: "ask", text: "  " }).kind).toBe("unsupported");
  });
});
