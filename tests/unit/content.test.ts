import { describe, expect, it } from "vitest";
import { getLesson, listLessons, orderByPrerequisites } from "@/lib/lessons/loader";
import type { Lesson } from "@/lib/lessons/types";

describe("lesson registry", () => {
  const lessons = listLessons();

  it("ships the four mathematics lessons", () => {
    expect(lessons.map((l) => l.id).sort()).toEqual([
      "math-fractions-decimals",
      "math-percentages",
      "math-profit-loss-discount",
      "math-ratio-proportion",
    ]);
  });

  it("orders lessons so prerequisites come first", () => {
    const pos = (id: string) => lessons.findIndex((l) => l.id === id);
    for (const l of lessons) for (const p of l.prerequisites) expect(pos(p)).toBeLessThan(pos(l.id));
  });

  it("rejects unknown prerequisites and cycles", () => {
    const a = { ...getLesson("math-percentages")!, id: "a", prerequisites: ["b"] } as Lesson;
    const b = { ...a, id: "b", prerequisites: ["a"] } as Lesson;
    expect(() => orderByPrerequisites({ a, b })).toThrow(/cycle/);
    expect(() => orderByPrerequisites({ a })).toThrow(/unknown prerequisite "b"/);
  });

  it.each(lessons.map((l) => [l.id, l] as const))("%s has checks for every concept", (_id, l) => {
    for (const c of l.concepts) {
      expect(l.checks.some((q) => q.conceptId === c.id), `${l.id}/${c.id}`).toBe(true);
    }
  });

  it.each(lessons.map((l) => [l.id, l] as const))("%s is honest about verification status", (_id, l) => {
    // Never claim teacher verification that hasn't happened.
    expect(l.verified).toBe(false);
    expect(l.curriculum.mappingVerified).toBe(false);
  });
});
