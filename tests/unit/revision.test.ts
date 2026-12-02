import { describe, expect, it } from "vitest";
import { listLessons } from "@/lib/lessons/loader";
import { toLessonMeta } from "@/lib/learning/recommend";
import { emptyMastery, type MasteryMap, type MasteryStatus } from "@/lib/learning/mastery";
import {
  INTERVALS_DAYS,
  allCards,
  applyRevisionResult,
  cardFor,
  dueCards,
  isFading,
  nextDue,
  revisionInvite,
  sanitizeReview,
  scheduleReview,
  whenInWords,
} from "@/lib/learning/revision";
import { buildRevision } from "@/lib/learning/revisionSession";
import { migrateProgress, newProgress } from "@/lib/progress/model";

const catalog = listLessons().map(toLessonMeta);
const NOW = "2026-11-30T10:00:00.000Z";
const daysAgo = (d: number) => new Date(Date.parse(NOW) - d * 86_400_000).toISOString();

const m = (id: string, status: MasteryStatus, lastAttemptAt = daysAgo(1)): MasteryMap => ({
  [id]: { ...emptyMastery(id), attempts: 3, status, lastAttemptAt },
});

describe("Leitner scheduling", () => {
  it("moves up a box when right, back to box 1 when wrong", () => {
    const a = scheduleReview(undefined, true, NOW);
    expect(a.box).toBe(1);
    const b = scheduleReview(a, true, NOW);
    expect(b).toEqual({ box: 2, due: "2026-12-03T10:00:00.000Z" });
    expect(scheduleReview({ box: 5, due: NOW }, true, NOW).box).toBe(5);
    expect(scheduleReview({ box: 4, due: NOW }, false, NOW)).toEqual({ box: 1, due: "2026-12-01T10:00:00.000Z" });
    expect(INTERVALS_DAYS).toEqual([1, 3, 7, 14, 30]);
  });
});

describe("cards", () => {
  it("are created from mastery for concepts studied before revision existed", () => {
    const src = { lessonId: "math-percentages", concepts: m("meaning", "mastered", daysAgo(5)) };
    const card = cardFor(src, "meaning", NOW)!;
    expect(card.box).toBe(2);
    expect(card.due).toBe(daysAgo(2)); // 5 days ago + 3-day interval
    expect(cardFor(src, "percent-of", NOW)).toBeNull();
  });

  it("make needs-revision concepts due now and first in the queue", () => {
    const rows = [
      { lessonId: "math-percentages", concepts: { ...m("meaning", "learning", daysAgo(3)), ...m("percent-of", "needs-revision", daysAgo(0)) } },
    ];
    const due = dueCards(catalog, rows, NOW);
    expect(due.map((c) => c.conceptId)).toEqual(["percent-of", "meaning"]);
    expect(due[0]).toMatchObject({ urgent: true, title: "Finding a percentage of a number", topic: "Understanding Percentages" });
  });

  it("respect the stored schedule and the limit", () => {
    const rows = [
      {
        lessonId: "math-percentages",
        concepts: { ...m("meaning", "mastered"), ...m("as-percent", "mastered") },
        review: { meaning: { box: 3, due: daysAgo(-2) }, "as-percent": { box: 1, due: daysAgo(1) } },
      },
    ];
    expect(dueCards(catalog, rows, NOW).map((c) => c.conceptId)).toEqual(["as-percent"]);
    expect(allCards(catalog, rows, NOW)).toHaveLength(2);
    expect(nextDue(catalog, rows, NOW)).toBe(daysAgo(1));
    expect(dueCards(catalog, rows, NOW, 0)).toEqual([]);
  });

  it("flag mastered concepts long past their revision as fading", () => {
    expect(isFading({ lessonId: "x", conceptId: "y", box: 2, due: daysAgo(3), urgent: false }, true, NOW)).toBe(true);
    expect(isFading({ lessonId: "x", conceptId: "y", box: 2, due: daysAgo(2), urgent: false }, true, NOW)).toBe(false);
    expect(isFading({ lessonId: "x", conceptId: "y", box: 2, due: daysAgo(9), urgent: false }, false, NOW)).toBe(false);
  });
});

describe("spoken text", () => {
  it("invites with a time estimate", () => {
    expect(revisionInvite(3)).toBe("You have 3 quick revision questions today. About 2 minutes.");
    expect(revisionInvite(1)).toBe("You have 1 quick revision question today. About 1 minute.");
    expect(revisionInvite(0)).toMatch(/No revision due/);
  });
  it("says when", () => {
    expect(whenInWords(daysAgo(-1), NOW)).toBe("tomorrow");
    expect(whenInWords(daysAgo(-3), NOW)).toBe("in 3 days");
    expect(whenInWords(daysAgo(1), NOW)).toBe("today");
  });
});

describe("persistence", () => {
  it("keeps a valid schedule and drops junk", () => {
    expect(sanitizeReview({ a: { box: 9, due: NOW }, b: { box: 2 }, c: { box: 1, due: "nope" }, d: null })).toEqual({
      a: { box: 5, due: NOW },
    });
  });
  it("survives migration of a stored record", () => {
    const rec = { ...newProgress("math-percentages", "s1", NOW), review: { meaning: { box: 2, due: NOW } } };
    expect(migrateProgress(JSON.parse(JSON.stringify(rec)))?.review).toEqual({ meaning: { box: 2, due: NOW } });
    expect(migrateProgress({ ...rec, review: undefined })?.review).toEqual({});
  });
});

describe("revision session", () => {
  it("builds one fresh generated question per due card, deterministically per seed", () => {
    const rec = { ...newProgress("math-percentages", "s1", NOW), concepts: { ...m("meaning", "needs-revision"), ...m("percent-of", "mastered", daysAgo(10)) } };
    const cards = dueCards(catalog, [rec], NOW);
    expect(cards.map((c) => c.conceptId)).toEqual(["meaning", "percent-of"]);
    const a = buildRevision(cards, 42);
    expect(a).toHaveLength(2);
    expect(a.every((x) => x.question.id.startsWith("gen-"))).toBe(true);
    expect(buildRevision(cards, 42).map((x) => x.question.prompt)).toEqual(a.map((x) => x.question.prompt));
    expect(buildRevision(cards, 43).map((x) => x.question.id)).not.toEqual(a.map((x) => x.question.id));
  });

  it("applies a result to mastery and the Leitner box", () => {
    const rec = { ...newProgress("math-percentages", "s1", NOW), concepts: m("percent-of", "mastered", daysAgo(10)) };
    const right = applyRevisionResult(rec, "percent-of", { correct: true }, NOW);
    expect(right.review?.["percent-of"]).toEqual({ box: 3, due: "2026-12-07T10:00:00.000Z" });
    expect(right.concepts["percent-of"].attempts).toBe(4);
    expect(dueCards(catalog, [right], NOW)).toHaveLength(0);
    const wrong = applyRevisionResult(right, "percent-of", { correct: false }, NOW);
    expect(wrong.review?.["percent-of"].box).toBe(1);
    expect(wrong.concepts["percent-of"].attempts).toBe(5);
    // the schedule survives a save/load round trip
    expect(migrateProgress(JSON.parse(JSON.stringify(wrong)))?.review).toEqual(wrong.review);
  });

  it("a wrong revision answer is due tomorrow, not again straight away", () => {
    const rec = { ...newProgress("math-percentages", "s1", NOW), concepts: m("meaning", "needs-revision") };
    expect(dueCards(catalog, [rec], NOW)).toHaveLength(1);
    const after = applyRevisionResult(rec, "meaning", { correct: false }, NOW);
    expect(after.concepts.meaning.status).toBe("needs-revision");
    expect(dueCards(catalog, [after], NOW)).toHaveLength(0);
    expect(nextDue(catalog, [after], NOW)).toBe("2026-12-01T10:00:00.000Z");
    // ...but a later wrong answer inside a lesson makes it due now again
    const later = { ...after, concepts: { meaning: { ...after.concepts.meaning, lastAttemptAt: "2026-11-30T11:00:00.000Z" } } };
    expect(dueCards(catalog, [later], "2026-11-30T11:00:00.000Z")).toHaveLength(1);
  });
});
