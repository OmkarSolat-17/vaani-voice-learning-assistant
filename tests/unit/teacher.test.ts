import { describe, expect, it } from "vitest";
import { listLessons } from "@/lib/lessons/loader";
import { emptyMastery } from "@/lib/learning/mastery";
import {
  buildShare,
  classCsv,
  classSummary,
  mergeShares,
  needsText,
  parseShare,
  shareFileName,
  toTeacherLesson,
  type ShareSource,
} from "@/lib/teacher/share";
import type { ExamResult } from "@/lib/exam/exam";

const catalog = listLessons().map(toTeacherLesson);
const m = (status: "learning" | "needs-revision" | "mastered", misconceptions: string[] = []) => ({ ...emptyMastery("x"), status, score: status === "mastered" ? 90 : 30, attempts: 4, misconceptions });

const row = (lessonId: string, concepts: ShareSource["concepts"], completed = false): ShareSource => ({
  lessonId,
  completed,
  quizScores: completed ? [{ questionId: "q1", correct: true }, { questionId: "q2", correct: false }] : [],
  concepts,
});

const exam = (missed: [string, string][]): ExamResult => ({
  paperId: "exam-1",
  date: "2026-11-29T10:00:00.000Z",
  lessonIds: ["math-rational-numbers"],
  score: 3,
  total: 3 + missed.length,
  minutesUsed: 6,
  minutesAllowed: 10,
  timeMode: "extra",
  repeats: 2,
  questions: missed.map(([lessonId, conceptId], i) => ({
    n: i + 1, lessonId, conceptId, topic: "", prompt: "p", given: "1", expected: "2", correct: false, repeats: 0, explanation: "",
  })),
});

const asha = buildShare({
  name: "Asha",
  className: "8B",
  now: "2026-11-30T09:00:00.000Z",
  rows: [
    row("math-percentages", { meaning: m("mastered"), "percent-of": m("needs-revision", ["m-divide-by-ten"]) }, true),
    row("math-rational-numbers", { "number-line": m("needs-revision", ["m-negative-bigger"]) }),
  ],
  exams: [exam([["math-rational-numbers", "add-subtract"]])],
});
const ravi = buildShare({
  name: "Ravi",
  now: "2026-11-30T08:00:00.000Z",
  rows: [row("math-rational-numbers", { "number-line": m("learning", ["m-negative-bigger"]), "multiply-divide": m("mastered") })],
});

describe("share file (student side)", () => {
  it("holds only what a teacher needs: no device id, no transcripts, no settings", () => {
    const text = JSON.stringify(asha);
    expect(asha.kind).toBe("vaani-share");
    expect(asha.student).toEqual({ name: "Asha", className: "8B" });
    expect(text).not.toMatch(/studentId|transcript|settings|position|asked/);
    expect(asha.lessons[0].quiz).toEqual({ right: 1, total: 2 });
    expect(asha.exams[0].missed).toEqual(["math-rational-numbers/add-subtract"]);
  });
  it("leaves exam results out unless the student includes them", () => {
    expect(buildShare({ name: "A", rows: [] }).exams).toEqual([]);
  });
  it("has a safe file name", () => {
    expect(shareFileName(asha)).toBe("vaani-asha-2026-11-30.json");
    expect(shareFileName({ ...asha, student: { name: "../R K!" } })).toBe("vaani-r-k-2026-11-30.json");
  });
  it("refuses an empty name", () => {
    expect(() => buildShare({ name: "  ", rows: [] })).toThrow();
  });
});

describe("opening share files (teacher side)", () => {
  it("round-trips and rejects anything else with a clear message", () => {
    expect(parseShare(JSON.stringify(asha))).toEqual({ ok: true, share: asha });
    expect(parseShare("not json")).toEqual({ ok: false, error: expect.stringMatching(/not JSON/) });
    expect(parseShare('{"hello":1}')).toEqual({ ok: false, error: "This is not a VaaNi share file." });
    expect(parseShare(JSON.stringify({ ...asha, version: 9 }))).toEqual({ ok: false, error: expect.stringMatching(/damaged or from a newer version/) });
  });
  it("keeps the newest file per student", () => {
    const older = { ...asha, createdAt: "2026-11-01T00:00:00.000Z", lessons: [] };
    const merged = mergeShares([older, ravi, asha, { ...asha, student: { name: "asha" }, createdAt: "2026-10-01T00:00:00.000Z" }]);
    expect(merged.map((s) => s.student.name)).toEqual(["Asha", "Ravi"]);
    expect(merged[0].lessons).toHaveLength(2);
  });
});

describe("class summary", () => {
  const s = classSummary([asha, ravi], catalog);
  it("ranks ideas by how many students need them, with the common mistake and the section to reteach", () => {
    const top = s.needs[0];
    expect(top).toMatchObject({ lessonId: "math-rational-numbers", conceptId: "number-line", students: ["Asha", "Ravi"], section: "Comparing on the number line" });
    expect(top.mistakes[0]).toMatchObject({ id: "m-negative-bigger", students: 2 });
    expect(top.mistakes[0].description).toMatch(/minus 5 is bigger than minus 2/);
    // a missed exam question counts too
    expect(s.needs.find((n) => n.conceptId === "add-subtract")?.students).toEqual(["Asha"]);
  });
  it("gives one row per student", () => {
    expect(s.students[0]).toMatchObject({ name: "Asha", className: "8B", lessonsCompleted: 1, mastered: 1, lastExam: { score: 3, total: 4, repeats: 2 } });
    const pctOf = catalog.find((l) => l.id === "math-percentages")!.concepts.find((c) => c.id === "percent-of")!.title;
    expect(s.students[0].needsRevision).toEqual([pctOf, "Comparing on the number line"]);
    expect(s.students[1]).toMatchObject({ name: "Ravi", mastered: 1 });
    expect(s.totalConcepts).toBe(catalog.reduce((n, l) => n + l.concepts.length, 0));
  });
  it("speaks the top needs in plain words", () => {
    expect(needsText(s)).toMatch(/^2 students\. Revise first: Comparing on the number line, in Rational Numbers: 2 of 2\. Most common mistake: Thinks minus 5/);
    expect(needsText(classSummary([], catalog))).toBe("No share files opened yet.");
  });
  it("ignores lessons this copy of VaaNi does not have", () => {
    const odd = buildShare({ name: "Z", rows: [row("science-light", { rays: m("needs-revision") })] });
    expect(classSummary([odd], catalog).needs).toEqual([]);
  });
});

describe("class CSV", () => {
  const csv = classCsv([asha, ravi], catalog);
  const lines = csv.trim().split("\n");
  it("has one row per student and idea, with readable mistakes", () => {
    expect(lines[0]).toBe("student,class,shared_on,lesson,idea,status,score,attempts,mistakes");
    expect(lines).toHaveLength(1 + 2 * catalog.reduce((n, l) => n + l.concepts.length, 0));
    expect(csv).toMatch(/Asha,8B,2026-11-30,Understanding Percentages,[^,]+,needs-revision,30,4,"?Divides by 10/);
    expect(csv).toMatch(/Ravi,,2026-11-30,Mensuration: Area and Volume,Perimeter and area,not started,,,/);
  });
  it("defuses spreadsheet formulas in names", () => {
    const evil = buildShare({ name: "=HYPERLINK(1)", rows: [] });
    expect(classCsv([evil], catalog)).toMatch(/^'=HYPERLINK\(1\)/m);
  });
});
