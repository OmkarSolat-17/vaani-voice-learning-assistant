import { describe, expect, it } from "vitest";
import { listLessons } from "@/lib/lessons/loader";
import { digitsIn, getTranslation, listTranslations, translationProblems } from "@/lib/lessons/translations";
import { GLOSSARY } from "@/lib/i18n/glossary";

describe("Hindi explanations", () => {
  const lessons = listLessons();
  it("exist for every lesson and every section", () => {
    for (const l of lessons) {
      const t = getTranslation(l.id, "hi-IN");
      expect(t, l.id).toBeDefined();
      expect(translationProblems(l, t!), l.id).toEqual([]);
    }
  });
  it("catch a changed number or a missing section", () => {
    const l = lessons.find((x) => x.id === "math-percentages")!;
    const t = structuredClone(getTranslation(l.id, "hi-IN")!);
    t.sections.intro.narration = t.sections.intro.narration.replaceAll("30", "40");
    delete t.sections.scores;
    const p = translationProblems(l, t);
    expect(p).toContain('section "intro" narration: number 30 is missing');
    expect(p).toContain('section "scores" is missing');
  });
  it("keep the English maths term next to the Hindi one", () => {
    for (const t of listTranslations()) {
      const all = Object.values(t.sections).map((s) => s.narration).join(" ");
      expect(all, t.lessonId).toMatch(/\([a-z ]+\)/);
    }
    expect(getTranslation("math-percentages", "hi-IN")!.sections.intro.narration).toContain("प्रतिशत (percent)");
  });
  it("are written in their own script (Devanagari or Gujarati), with no symbols the voice would misread", () => {
    for (const t of listTranslations()) {
      const script = t.language === "gu-IN" ? /[\u0A80-\u0AFF]/ : /[\u0900-\u097F]/;
      for (const s of Object.values(t.sections)) {
        for (const x of [s.title, s.narration, s.simpler ?? "", ...s.examples]) {
          expect(x).toMatch(script);
          if (t.language === "gu-IN") expect(x, "Hindi letters in Gujarati text").not.toMatch(/[\u0900-\u0963\u0966-\u097F]/);
          expect(x).not.toMatch(/%|₹|\d\/\d|\d:\d/);
        }
      }
    }
  });
  it("digitsIn reads numbers", () => {
    expect(digitsIn("0.25 और 1200 और 7")).toEqual([0.25, 7, 1200]);
  });
  it("glossary terms are unique per language", () => {
    const hi = GLOSSARY.flatMap((g) => g.hi);
    expect(new Set(hi).size).toBe(hi.length);
  });
});

describe("Gujarati explanations", () => {
  it("exist for every lesson and every section, with every number matching", () => {
    for (const l of listLessons()) {
      const t = getTranslation(l.id, "gu-IN");
      expect(t, l.id).toBeDefined();
      expect(translationProblems(l, t!), l.id).toEqual([]);
    }
  });
  it("are honest drafts that say a native speaker must review them", () => {
    for (const t of listTranslations().filter((x) => x.language === "gu-IN")) {
      expect(t.status, t.lessonId).toBe("draft");
      expect(t.verified, t.lessonId).toBe(false);
      expect(t.note, t.lessonId).toMatch(/native Gujarati speaker/);
    }
  });
});
