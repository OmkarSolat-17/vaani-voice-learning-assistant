import { sanitizePretest, type PretestResult } from "@/lib/learning/pretestRecord";
import type { Lesson } from "@/lib/lessons/types";
import type { LessonStep } from "@/lib/learning/flow";

// The first step of every lesson (same as startFlow() in flow.ts, which is not
// imported here: it would pull the question generators into every page).
const startFlow = (): LessonStep => ({ kind: "welcome" });

/** Checks a stored resume position against a lesson (flow.ts sanitizeStep). */
export type StepCheck = (raw: unknown, lesson: Lesson) => LessonStep;
import { applyAttempt, emptyMastery, type ConceptMastery, type MasteryMap } from "@/lib/learning/mastery";
import { sanitizeReview, type ReviewMap } from "@/lib/learning/revision";

// Progress record v2: everything needed to resume the exact lesson position
// and concept after a refresh, plus per-concept mastery.

export interface LessonProgressV2 {
  version: 2;
  lessonId: string;
  studentId: string;
  /** Exact position to resume from. */
  position: LessonStep;
  completed: boolean;
  completedSections: string[];
  concepts: MasteryMap;
  /** Quiz results of the latest run. */
  quizScores: { questionId: string; correct: boolean }[];
  /** Question ids already asked in the current run (avoid repeats on resume). */
  asked: string[];
  /** Spaced-revision (Leitner) schedule per concept. Optional: older records have none. */
  review?: ReviewMap;
  /** Latest warm-up (pretest) result, for skipping and the before/after comparison. */
  pretest?: PretestResult;
  startedAt: string;
  lastVisited: string;
  updatedAt: string;
}

/** v1 shape (Phase 4b): saved only at the end of a lesson. */
interface LessonProgressV1 {
  lessonId: string;
  studentId: string;
  completedSections?: string[];
  quizScores?: { questionId: string; correct: boolean }[];
  lastVisited?: string;
  updatedAt?: string;
}

export function newProgress(lessonId: string, studentId: string, now = new Date().toISOString()): LessonProgressV2 {
  return {
    version: 2,
    lessonId,
    studentId,
    position: startFlow(),
    completed: false,
    completedSections: [],
    concepts: {},
    quizScores: [],
    asked: [],
    startedAt: now,
    lastVisited: now,
    updatedAt: now,
  };
}

const strArr = (v: unknown): string[] => (Array.isArray(v) ? v.filter((x): x is string => typeof x === "string") : []);

function scoresOf(v: unknown): { questionId: string; correct: boolean }[] {
  if (!Array.isArray(v)) return [];
  return v
    .filter((x) => x && typeof x.questionId === "string" && typeof x.correct === "boolean")
    .map((x) => ({ questionId: x.questionId, correct: x.correct }));
}

function sanitizeMastery(v: unknown): MasteryMap {
  const out: MasteryMap = {};
  if (!v || typeof v !== "object") return out;
  for (const [id, raw] of Object.entries(v as Record<string, Partial<ConceptMastery>>)) {
    if (!raw || typeof raw !== "object") continue;
    const base = emptyMastery(id);
    const num = (x: unknown, d: number) => (typeof x === "number" && Number.isFinite(x) ? x : d);
    out[id] = {
      ...base,
      attempts: num(raw.attempts, 0),
      correct: num(raw.correct, 0),
      streak: num(raw.streak, 0),
      wrongStreak: num(raw.wrongStreak, 0),
      score: Math.max(0, Math.min(100, num(raw.score, 0))),
      hintsUsed: num(raw.hintsUsed, 0),
      misconceptions: strArr(raw.misconceptions),
      lastAttemptAt: typeof raw.lastAttemptAt === "string" ? raw.lastAttemptAt : undefined,
      status:
        raw.status === "learning" || raw.status === "mastered" || raw.status === "needs-revision" || raw.status === "new"
          ? raw.status
          : base.status,
    };
  }
  return out;
}

/**
 * Migrate any stored record (v1 or v2, possibly corrupted) to v2.
 * Returns null if the record is unusable. When the lesson is provided, v1
 * quiz scores are converted into concept mastery, and with `checkStep`
 * (pass sanitizeStep from flow.ts) the resume position is validated too.
 */
export function migrateProgress(raw: unknown, lesson?: Lesson, checkStep?: StepCheck): LessonProgressV2 | null {
  if (!raw || typeof raw !== "object") return null;
  const r = raw as Record<string, unknown>;
  if (typeof r.lessonId !== "string" || typeof r.studentId !== "string") return null;
  const now = new Date().toISOString();

  if (r.version === 2) {
    const position = lesson && checkStep ? checkStep(r.position, lesson) : ((r.position as LessonStep) ?? startFlow());
    return {
      version: 2,
      lessonId: r.lessonId,
      studentId: r.studentId,
      position,
      completed: Boolean(r.completed),
      completedSections: strArr(r.completedSections),
      concepts: sanitizeMastery(r.concepts),
      quizScores: scoresOf(r.quizScores),
      asked: strArr(r.asked),
      review: sanitizeReview(r.review),
      pretest: sanitizePretest(r.pretest),
      startedAt: typeof r.startedAt === "string" ? r.startedAt : now,
      lastVisited: typeof r.lastVisited === "string" ? r.lastVisited : now,
      updatedAt: typeof r.updatedAt === "string" ? r.updatedAt : now,
    };
  }

  // v1 -> v2
  const v1 = r as unknown as LessonProgressV1;
  const quizScores = scoresOf(v1.quizScores);
  let concepts: MasteryMap = {};
  if (lesson) {
    for (const s of quizScores) {
      const cid = lesson.quiz.find((q) => q.id === s.questionId)?.conceptId;
      if (!cid) continue;
      concepts = { ...concepts, [cid]: applyAttempt(concepts[cid] ?? emptyMastery(cid), { correct: s.correct }) };
    }
  }
  const completed = quizScores.length > 0;
  return {
    ...newProgress(v1.lessonId, v1.studentId, v1.lastVisited ?? now),
    position: completed ? { kind: "summary" } : startFlow(),
    completed,
    completedSections: strArr(v1.completedSections),
    concepts,
    quizScores,
    lastVisited: v1.lastVisited ?? now,
    updatedAt: v1.updatedAt ?? now,
  };
}
