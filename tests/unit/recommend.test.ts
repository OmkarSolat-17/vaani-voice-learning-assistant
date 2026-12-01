import { describe, expect, it } from "vitest";
import { recommendNext, type ProgressLike } from "@/lib/learning/recommend";
import { listLessons } from "@/lib/lessons/loader";
import { recordAttempt, type MasteryMap } from "@/lib/learning/mastery";

const lessons = listLessons();
const at = (n: number) => `2026-11-30T0${n}:00:00.000Z`;

function mastered(ids: string[]): MasteryMap {
  let m: MasteryMap = {};
  for (const id of ids) for (let i = 0; i < 3; i++) m = recordAttempt(m, id, { correct: true });
  return m;
}

const conceptsOf = (id: string) => lessons.find((l) => l.id === id)!.concepts.map((c) => c.id);
const finished = (id: string, n = 1): ProgressLike => ({
  lessonId: id,
  completed: true,
  lastVisited: at(n),
  concepts: mastered(conceptsOf(id)),
});

describe("recommendNext", () => {
  it("starts a new student at the beginning of the learning path", () => {
    const r = recommendNext(lessons, [])!;
    expect(r.kind).toBe("start");
    expect(r.lessonId).toBe("math-fractions-decimals");
  });

  it("recommends continuing an unfinished lesson", () => {
    const r = recommendNext(lessons, [{ lessonId: "math-percentages", completed: false, lastVisited: at(1), concepts: {} }])!;
    expect(r).toMatchObject({ kind: "continue", lessonId: "math-percentages" });
  });

  it("prioritises revision of a weak concept", () => {
    let c: MasteryMap = recordAttempt({}, "percent-of", { correct: false });
    c = recordAttempt(c, "percent-of", { correct: false });
    const r = recommendNext(lessons, [
      { lessonId: "math-percentages", completed: true, lastVisited: at(2), concepts: c },
      { lessonId: "math-ratio-proportion", completed: false, lastVisited: at(3), concepts: {} },
    ])!;
    expect(r).toMatchObject({ kind: "revise", lessonId: "math-percentages", conceptId: "percent-of" });
    expect(r.reason).toMatch(/revision/);
  });

  it("unlocks the next lesson once prerequisites are complete", () => {
    const r = recommendNext(lessons, [finished("math-fractions-decimals")])!;
    expect(r).toMatchObject({ kind: "start", lessonId: "math-percentages" });
    expect(r.reason).toMatch(/builds on Fractions and Decimals/);
  });

  it("suggests reviewing the weakest unmastered concept when all lessons are done", () => {
    const all = lessons.map((l, i) => finished(l.id, i + 1));
    all[1] = { ...all[1], concepts: recordAttempt({}, conceptsOf(all[1].lessonId)[0], { correct: true }) };
    const r = recommendNext(lessons, all)!;
    expect(r.kind).toBe("review");
    expect(r.lessonId).toBe(all[1].lessonId);
  });

  it("celebrates when everything is mastered", () => {
    const r = recommendNext(lessons, lessons.map((l, i) => finished(l.id, i + 1)))!;
    expect(r.kind).toBe("done");
  });

  it("ignores progress for lessons that no longer exist", () => {
    const r = recommendNext(lessons, [{ lessonId: "gone", completed: false, lastVisited: at(1), concepts: {} }])!;
    expect(r.kind).toBe("start");
  });
});

describe("toLessonMeta", () => {
  it("keeps only what recommendations need", async () => {
    const { toLessonMeta } = await import("@/lib/learning/recommend");
    const meta = toLessonMeta(lessons[0]);
    expect(Object.keys(meta).sort()).toEqual(["concepts", "id", "prerequisites", "subject", "topic"]);
    expect(recommendNext(lessons.map(toLessonMeta), [])?.lessonId).toBe(lessons[0].id);
  });
});
