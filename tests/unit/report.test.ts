import { describe, expect, it } from "vitest";
import { listLessons } from "@/lib/lessons/loader";
import { toLessonMeta } from "@/lib/learning/recommend";
import { emptyMastery, type ConceptMastery } from "@/lib/learning/mastery";
import { newProgress, type LessonProgressV2 } from "@/lib/progress/model";
import { weeklyReport } from "@/lib/report/weekly";

const catalog = listLessons().map(toLessonMeta);
const NOW = "2026-11-30T10:00:00.000Z";
const DAY = 24 * 60 * 60 * 1000;
const ago = (d: number) => new Date(Date.parse(NOW) - d * DAY).toISOString();

function concept(id: string, status: ConceptMastery["status"], at: string, score = 80): ConceptMastery {
  return { ...emptyMastery(id), attempts: 4, correct: 3, score, status, lastAttemptAt: at };
}

function progress(lessonId: string, concepts: ConceptMastery[], extra: Partial<LessonProgressV2> = {}): LessonProgressV2 {
  const p = newProgress(lessonId, "s1", ago(10));
  return { ...p, concepts: Object.fromEntries(concepts.map((c) => [c.conceptId, c])), lastVisited: ago(1), ...extra };
}

const pct = catalog.find((l) => l.id === "math-percentages")!;
const ratio = catalog.find((l) => l.id === "math-ratio-proportion")!;
const total = catalog.reduce((n, l) => n + l.concepts.length, 0);

const rows = [
  progress(pct.id, [concept(pct.concepts[0].id, "mastered", ago(2)), concept(pct.concepts[1].id, "needs-revision", ago(3), 20)], {
    pretest: { at: ago(4), correct: 1, total: 4, known: [] },
  }),
  progress(ratio.id, [concept(ratio.concepts[0].id, "mastered", ago(20))]),
];

describe("weekly report", () => {
  it("summarises this week's practice, mastery and what to revise", () => {
    const r = weeklyReport(catalog, rows, { now: NOW, lang: "en", name: "Asha" });
    expect(r.lines[0]).toBe("VaaNi weekly report for Asha, week ending 30 November 2026.");
    expect(r.practised).toBe(2);
    expect(r.text).toContain("This week: practised 2 concepts in Percentages.");
    expect(r.text).toContain(`Mastered so far: 2 of ${total} concepts.`);
    expect(r.text).toContain(`Strong now: ${pct.concepts[0].title}.`);
    expect(r.text).toContain(`Needs more practice: ${pct.concepts[1].title}.`);
    expect(r.text).toMatch(/Percentages: warm-up score 1 of 4, understanding now \d+ percent/);
    expect(r.text).not.toContain(ratio.concepts[0].title); // practised 20 days ago
    expect(r.lines.at(-1)).toMatch(/Sent from VaaNi/);
  });

  it("says so plainly when nothing was practised", () => {
    const r = weeklyReport(catalog, [], { now: NOW, lang: "en" });
    expect(r.text).toContain("your child");
    expect(r.text).toContain("No maths practice was done in VaaNi this week.");
    expect(r.text).toMatch(/encourage 10 minutes/);
    expect(r.practised).toBe(0);
  });

  it("writes Hindi and Gujarati in their own scripts, with topic names translated", () => {
    const hi = weeklyReport(catalog, rows, { now: NOW, lang: "hi" });
    expect(hi.bcp47).toBe("hi-IN");
    expect(hi.text).toContain("प्रतिशत");
    expect(hi.text).toContain("आपके बच्चे");
    expect(hi.text).toMatch(/[\u0900-\u097F]/);
    const gu = weeklyReport(catalog, rows, { now: NOW, lang: "gu" });
    expect(gu.bcp47).toBe("gu-IN");
    expect(gu.text).toContain("ટકાવારી");
    expect(gu.text).toMatch(/[\u0A80-\u0AFF]/);
    expect(gu.lines).toHaveLength(hi.lines.length);
  });

  it("keeps the report short enough to listen to, even with lots of progress", () => {
    const busy = catalog.map((l) => progress(l.id, l.concepts.map((c) => concept(c.id, "needs-revision", ago(1), 10))));
    const r = weeklyReport(catalog, busy, { now: NOW, lang: "en" });
    const listed = r.lines.find((l) => l.startsWith("Needs more practice"))!;
    expect(listed.split(",").length).toBeLessThanOrEqual(4);
    expect(r.text.length).toBeLessThan(900);
  });

  it("ignores lessons that are not in the catalogue and trims long names", () => {
    const r = weeklyReport(catalog, [progress("old-lesson", [concept("x", "mastered", ago(1))])], {
      now: NOW,
      lang: "en",
      name: "A".repeat(100),
    });
    expect(r.practised).toBe(0);
    expect(r.lines[0]).toContain("A".repeat(40) + ",");
  });
});
