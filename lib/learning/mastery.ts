
// Transparent, rule-based mastery model (documented in docs/MASTERY.md).
// Mastery is earned only by demonstrated understanding — answering
// verification, practice and quiz questions — never by time spent on a page.

export type MasteryStatus = "new" | "learning" | "needs-revision" | "mastered";

export interface ConceptMastery {
  conceptId: string;
  attempts: number;
  correct: number;
  /** Consecutive correct answers. */
  streak: number;
  /** Consecutive wrong answers. */
  wrongStreak: number;
  /** 0 – 100. */
  score: number;
  hintsUsed: number;
  /** Misconceptions seen and not yet resolved by later correct answers. */
  misconceptions: string[];
  lastAttemptAt?: string;
  status: MasteryStatus;
}

export const SCORING = {
  correct: 25,
  correctWithHint: 15,
  incorrect: -15,
  masteredAt: 75,
  minAttemptsForMastery: 3,
  revisionBelow: 40,
  /** Correct answers in a row that clear an active misconception. */
  streakToResolve: 2,
} as const;

export interface Attempt {
  correct: boolean;
  hintUsed?: boolean;
  misconceptionId?: string;
  at?: string;
}

export function emptyMastery(conceptId: string): ConceptMastery {
  return {
    conceptId,
    attempts: 0,
    correct: 0,
    streak: 0,
    wrongStreak: 0,
    score: 0,
    hintsUsed: 0,
    misconceptions: [],
    status: "new",
  };
}

export function statusOf(m: Omit<ConceptMastery, "status">): MasteryStatus {
  if (m.attempts === 0) return "new";
  // Two wrong in a row, or still weak after several tries and the latest
  // answer was wrong. Recovering with a hint (wrong -> right) is "learning",
  // not "needs revision": the student just showed they can do it.
  if (m.wrongStreak >= 2) return "needs-revision";
  if (m.attempts >= SCORING.minAttemptsForMastery && m.score < SCORING.revisionBelow && m.streak === 0)
    return "needs-revision";
  if (m.score >= SCORING.masteredAt && m.attempts >= SCORING.minAttemptsForMastery && m.streak >= 1)
    return "mastered";
  return "learning";
}

/** Pure update: returns a new ConceptMastery after one graded attempt. */
export function applyAttempt(m: ConceptMastery, a: Attempt): ConceptMastery {
  const delta = a.correct ? (a.hintUsed ? SCORING.correctWithHint : SCORING.correct) : SCORING.incorrect;
  const streak = a.correct ? m.streak + 1 : 0;
  let misconceptions = m.misconceptions;
  if (!a.correct && a.misconceptionId && !misconceptions.includes(a.misconceptionId)) {
    misconceptions = [...misconceptions, a.misconceptionId];
  }
  if (a.correct && streak >= SCORING.streakToResolve) misconceptions = [];
  const next = {
    ...m,
    attempts: m.attempts + 1,
    correct: m.correct + (a.correct ? 1 : 0),
    streak,
    wrongStreak: a.correct ? 0 : m.wrongStreak + 1,
    score: Math.max(0, Math.min(100, m.score + delta)),
    hintsUsed: m.hintsUsed + (a.hintUsed ? 1 : 0),
    misconceptions,
    lastAttemptAt: a.at ?? m.lastAttemptAt,
  };
  return { ...next, status: statusOf(next) };
}

export type MasteryMap = Record<string, ConceptMastery>;

export function recordAttempt(map: MasteryMap, conceptId: string, a: Attempt): MasteryMap {
  return { ...map, [conceptId]: applyAttempt(map[conceptId] ?? emptyMastery(conceptId), a) };
}

export interface LessonMasterySummary {
  /** Average concept score across the lesson, 0 – 100. */
  percent: number;
  mastered: number;
  total: number;
  needsRevision: string[];
  notStarted: string[];
}

export function lessonMastery(lesson: { concepts: { id: string }[] }, map: MasteryMap): LessonMasterySummary {
  const states = lesson.concepts.map((c) => map[c.id] ?? emptyMastery(c.id));
  const total = states.length;
  return {
    percent: total ? Math.round(states.reduce((s, m) => s + m.score, 0) / total) : 0,
    mastered: states.filter((m) => m.status === "mastered").length,
    total,
    needsRevision: states.filter((m) => m.status === "needs-revision").map((m) => m.conceptId),
    notStarted: states.filter((m) => m.status === "new").map((m) => m.conceptId),
  };
}

const STATUS_TEXT: Record<MasteryStatus, string> = {
  new: "Not started",
  learning: "Learning",
  "needs-revision": "Needs revision",
  mastered: "Mastered",
};

export function statusLabel(s: MasteryStatus): string {
  return STATUS_TEXT[s];
}

/** Accessible, text-only description (never rely on colour or charts alone). */
export function describeMastery(m: ConceptMastery): string {
  if (m.attempts === 0) return "Not started yet.";
  return `${STATUS_TEXT[m.status]}. Score ${m.score} out of 100. ${m.correct} of ${m.attempts} answers correct.`;
}
