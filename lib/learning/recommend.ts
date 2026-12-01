import type { Concept, Lesson } from "@/lib/lessons/types";
import type { MasteryMap } from "./mastery";
import { emptyMastery } from "./mastery";

// Rule-based "what should I do next?" — transparent and explainable, so the
// student (and a teacher) can always hear *why* something is recommended.
//
// Priority:
//   1. Revise a concept marked "needs revision" (most recent lesson first).
//   2. Continue an unfinished lesson (most recent first).
//   3. Start the next lesson in the learning path whose prerequisites are done.
//   4. Review the weakest concept that is not yet mastered.
//   5. Everything mastered.

/** The minimum lesson data needed (lets the client avoid bundling full lessons). */
export type LessonMeta = Pick<Lesson, "id" | "topic" | "prerequisites"> & {
  concepts: Pick<Concept, "id" | "title">[];
  /** "Mathematics", "Science", "Artificial Intelligence" (optional in tests). */
  subject?: string;
};

export function toLessonMeta(l: Lesson): LessonMeta {
  return { id: l.id, topic: l.topic, subject: l.subject, prerequisites: l.prerequisites, concepts: l.concepts.map(({ id, title }) => ({ id, title })) };
}

export interface ProgressLike {
  lessonId: string;
  completed: boolean;
  lastVisited: string;
  concepts: MasteryMap;
}

export type RecommendationKind = "revise" | "continue" | "start" | "review" | "done";

export interface Recommendation {
  kind: RecommendationKind;
  lessonId: string;
  conceptId?: string;
  /** Spoken / displayed reason. */
  reason: string;
}

const byRecent = (a: ProgressLike, b: ProgressLike) => b.lastVisited.localeCompare(a.lastVisited);

export function recommendNext(lessons: LessonMeta[], progress: ProgressLike[]): Recommendation | null {
  if (lessons.length === 0) return null;
  const byId = new Map(lessons.map((l) => [l.id, l]));
  const known = progress.filter((p) => byId.has(p.lessonId)).sort(byRecent);
  const done = new Set(known.filter((p) => p.completed).map((p) => p.lessonId));

  // 1. revision
  for (const p of known) {
    const lesson = byId.get(p.lessonId)!;
    const weak = lesson.concepts.find((c) => p.concepts[c.id]?.status === "needs-revision");
    if (weak) {
      return {
        kind: "revise",
        lessonId: lesson.id,
        conceptId: weak.id,
        reason: `${weak.title} in ${lesson.topic} needs a quick revision. Revising it now will make the next topics easier.`,
      };
    }
  }

  // 2. continue
  const unfinished = known.find((p) => !p.completed);
  if (unfinished) {
    const lesson = byId.get(unfinished.lessonId)!;
    return { kind: "continue", lessonId: lesson.id, reason: `Continue ${lesson.topic} from where you left off.` };
  }

  // 3. next lesson in path order
  const next = lessons.find((l) => !done.has(l.id) && l.prerequisites.every((p) => done.has(p)));
  if (next) {
    const builtOn = next.prerequisites.map((p) => byId.get(p)?.topic).filter(Boolean);
    return {
      kind: "start",
      lessonId: next.id,
      reason: builtOn.length
        ? `Start ${next.topic}. It builds on ${builtOn.join(" and ")}, which you have completed.`
        : `Start with ${next.topic}. It is the first lesson in the learning path.`,
    };
  }

  // 4. weakest concept
  let weakest: { lesson: LessonMeta; conceptId: string; title: string; score: number } | null = null;
  for (const p of known) {
    const lesson = byId.get(p.lessonId)!;
    for (const c of lesson.concepts) {
      const m = p.concepts[c.id] ?? emptyMastery(c.id);
      if (m.status !== "mastered" && (!weakest || m.score < weakest.score)) {
        weakest = { lesson, conceptId: c.id, title: c.title, score: m.score };
      }
    }
  }
  if (weakest) {
    return {
      kind: "review",
      lessonId: weakest.lesson.id,
      conceptId: weakest.conceptId,
      reason: `Practise ${weakest.title} in ${weakest.lesson.topic} to reach mastery.`,
    };
  }

  // Even when every lesson is completed but some lessons were never opened
  // (e.g. prerequisites were skipped), start the first unopened one.
  const unopened = lessons.find((l) => !known.some((p) => p.lessonId === l.id));
  if (unopened) {
    return { kind: "start", lessonId: unopened.id, reason: `Try ${unopened.topic} next.` };
  }

  return {
    kind: "done",
    lessonId: lessons[0].id,
    reason: "You have mastered every concept available. Fantastic work! You can review any lesson anytime.",
  };
}
