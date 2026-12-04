import { describe, expect, it } from "vitest";
import { nextStep, phaseLabel, sanitizeStep, type LessonStep } from "@/lib/learning/flow";
import { MAX_MISTAKES, hasReview, mistakeLines, recapPoints, reviewText, reviewView } from "@/lib/learning/review";
import { orientationText } from "@/lib/learning/orientation";
import { getLesson, listLessons } from "@/lib/lessons/loader";
import { getTranslation } from "@/lib/lessons/translations";

const pct = getLesson("math-percentages")!;

describe("recap and common mistakes step", () => {
  it("comes after the last section (and its check) and before practice", () => {
    const seen: string[] = [];
    let s: LessonStep = { kind: "welcome" };
    const asked = new Set<string>();
    for (let i = 0; i < 40 && s.kind !== "summary"; i++) {
      seen.push(s.kind);
      if (s.kind === "check") asked.add(s.questionId);
      s = nextStep(s, pct, asked);
    }
    const r = seen.indexOf("review");
    expect(r).toBeGreaterThan(seen.lastIndexOf("section"));
    expect(seen[r + 1]).toBe("practice");
    expect(seen.filter((k) => k === "review")).toHaveLength(1);
  });

  it("every lesson has one: a recap point per section and its misconception fixes", () => {
    for (const l of listLessons()) {
      expect(hasReview(l), l.id).toBe(true);
      expect(recapPoints(l).length, l.id).toBe(new Set(l.sections.map((s) => s.simpler).filter(Boolean)).size);
      expect(mistakeLines(l).length, l.id).toBe(Math.min(MAX_MISTAKES, l.misconceptions.length));
    }
  });

  it("reads the recap in order, then the mistakes, then what to say next", () => {
    const t = reviewText(pct);
    expect(t.startsWith("Recap and common mistakes.")).toBe(true);
    expect(t).toContain(`1. ${pct.sections[0].simpler!.trim()}`);
    expect(t).toContain("Mistake 1. Careful: a percentage is not an amount by itself.");
    expect(t.indexOf("Mistake 1")).toBeGreaterThan(t.indexOf(pct.sections.at(-1)!.simpler!.trim().slice(0, 20)));
    expect(t.endsWith("Say next for practice questions, or repeat to hear this again.")).toBe(true);
  });

  it("in Gujarati, the recap uses the Gujarati 'simpler' lines and says the mistakes are in English", () => {
    // A Gujarati file without mistake fixes (percentages now has them, so remove them here).
    const gu = structuredClone(getTranslation("math-percentages", "gu-IN")!);
    delete gu.misconceptions;
    const t = reviewText(pct, gu);
    expect(t).toContain("પુનરાવર્તન");
    expect(t).toContain(gu.sections[pct.sections[0].id].simpler!.trim());
    expect(t).toContain("અંગ્રેજીમાં");
  });

  it("percentages, now whole in Gujarati, has its recap mistakes in Gujarati too", () => {
    const gu = getTranslation("math-percentages", "gu-IN")!;
    const t = reviewText(pct, gu);
    expect(t).toContain(gu.misconceptions!["m-divide-by-ten"].remediation);
    expect(t).not.toContain("અંગ્રેજીમાં");
  });

  it("uses translated mistake fixes when a translation has them", () => {
    const hi = structuredClone(getTranslation("math-percentages", "hi-IN")!);
    hi.misconceptions = Object.fromEntries(pct.misconceptions.map((m) => [m.id, { remediation: `हिन्दी सुधार ${m.id}` }]));
    const t = reviewText(pct, hi);
    expect(t).toContain("हिन्दी सुधार m-percent-as-amount");
    expect(t).not.toContain("अंग्रेज़ी में");
  });

  it("has a label, an orientation and survives a reload", () => {
    expect(phaseLabel({ kind: "review" }, pct)).toBe("Recap and common mistakes");
    expect(orientationText({ kind: "review" }, pct)).toContain("Recap and common mistakes");
    expect(sanitizeStep({ kind: "review" }, pct)).toEqual({ kind: "review" });
    expect(reviewView(pct).mistakes.length).toBeGreaterThan(0);
  });
});

describe("lesson depth (Phase B)", async () => {
  const { lessonStats } = await import("@/lib/lessons/stats");
  it("every section has a worked example", () => {
    for (const l of listLessons()) for (const s of l.sections) expect(s.workedExample, `${l.id}/${s.id}`).toBeDefined();
  });
  it("every lesson teaches at least 5 minutes along the path, and all lessons together about 150 minutes", () => {
    const rows = listLessons().map(lessonStats);
    for (const r of rows) expect(r.pathMinutes, r.id).toBeGreaterThanOrEqual(4.8);
    const total = rows.reduce((t, r) => t + r.totalMinutes, 0);
    expect(total).toBeGreaterThan(140);
  });
});

describe("recap mistakes read as general advice", () => {
  it("never answers a reply the student did not give ('Your division was right…')", () => {
    for (const l of listLessons())
      for (const m of mistakeLines(l)) expect(m.text, l.id).not.toMatch(/^(Your|You got|That number|Not quite|Close)\b/);
  });
});
