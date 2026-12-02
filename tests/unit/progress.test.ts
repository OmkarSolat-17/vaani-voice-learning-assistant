import { describe, expect, it } from "vitest";
import { migrateProgress, newProgress } from "@/lib/progress/model";
import { getLesson } from "@/lib/lessons/loader";
import { sanitizeStep } from "@/lib/learning/flow";

const lesson = getLesson("math-percentages")!;

describe("progress migration", () => {
  it("rejects unusable records", () => {
    expect(migrateProgress(null)).toBeNull();
    expect(migrateProgress({ lessonId: 1 })).toBeNull();
    expect(migrateProgress("x")).toBeNull();
  });

  it("migrates a v1 record (saved at lesson end) to v2 with concept mastery", () => {
    const v1 = {
      lessonId: lesson.id,
      studentId: "s1",
      completedSections: ["intro", "everyday"],
      quizScores: [
        { questionId: "q1", correct: true },
        { questionId: "q3", correct: false },
        { questionId: "unknown", correct: true },
      ],
      lastVisited: "2026-11-30T04:00:00.000Z",
      updatedAt: "2026-11-30T04:00:00.000Z",
    };
    const v2 = migrateProgress(v1, lesson, sanitizeStep)!;
    expect(v2.version).toBe(2);
    expect(v2.completed).toBe(true);
    expect(v2.position).toEqual({ kind: "summary" });
    expect(v2.concepts.meaning.correct).toBe(1);
    expect(v2.concepts["to-fraction-decimal"].attempts).toBe(1);
    expect(v2.lastVisited).toBe(v1.lastVisited);
  });

  it("migrates an unfinished v1 record to start from the welcome step", () => {
    const v2 = migrateProgress({ lessonId: lesson.id, studentId: "s" }, lesson, sanitizeStep)!;
    expect(v2.completed).toBe(false);
    expect(v2.position).toEqual({ kind: "welcome" });
  });

  it("keeps a valid v2 record and repairs a stale position", () => {
    const rec = { ...newProgress(lesson.id, "s"), position: { kind: "section", index: 2 } };
    expect(migrateProgress(rec, lesson, sanitizeStep)!.position).toEqual({ kind: "section", index: 2 });
    const stale = { ...rec, position: { kind: "quiz", index: 999 } };
    expect(migrateProgress(stale, lesson, sanitizeStep)!.position).toEqual({ kind: "welcome" });
  });

  it("sanitises corrupted mastery values", () => {
    const rec = {
      ...newProgress(lesson.id, "s"),
      concepts: { meaning: { score: 500, attempts: "x", status: "weird" }, bad: null },
    };
    const m = migrateProgress(rec, lesson, sanitizeStep)!.concepts;
    expect(m.meaning.score).toBe(100);
    expect(m.meaning.attempts).toBe(0);
    expect(m.meaning.status).toBe("new");
    expect(m.bad).toBeUndefined();
  });
});
