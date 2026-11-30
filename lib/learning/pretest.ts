// Warm-up (plan 2.5): a few quick questions before a lesson, one per idea.
// Ideas answered correctly are skipped in the lesson, and the score is kept
// so the summary can say how much the student improved. Pure functions.

import type { Lesson, Question } from "@/lib/lessons/types";
import { generateQuestion } from "@/lib/practice/generators";
import { gotoQuiz, type LessonStep } from "./flow";

export const WARMUP_MAX = 4;

export interface PretestResult {
  at: string;
  correct: number;
  total: number;
  /** Concept ids answered correctly (skipped in the lesson). */
  known: string[];
}

/** One fresh question per concept (concepts without a generator are left out). */
export function warmupQuestions(lesson: Lesson, seed: number, max = WARMUP_MAX): Question[] {
  return lesson.concepts
    .map((c, i) => generateQuestion(lesson.id, c.id, seed + i * 7919))
    .filter((q): q is Question => q !== null)
    .slice(0, max);
}

const qs = (n: number) => (n === 1 ? "1 quick question" : `${n} quick questions`);

export function warmupOffer(n: number): string {
  return `Or say warm up: ${qs(n)}, and I'll skip what you already know.`;
}

export function warmupIntro(first: Question, n: number): string {
  return `Warm-up: ${qs(n)} to find what you already know. One try each, no hints. Say skip if you don't know. Question 1: ${first.prompt}`;
}

/** Where the lesson starts after the warm-up, and what VaaNi says. */
export function planAfterWarmup(lesson: Lesson, known: ReadonlySet<string>): { start: LessonStep; message: string } {
  const titles = lesson.concepts.filter((c) => known.has(c.id)).map((c) => c.title);
  const index = lesson.sections.findIndex((s) => !known.has(s.conceptId));
  if (index < 0) {
    return {
      start: gotoQuiz(lesson),
      message: "You already know every idea in this lesson! Let's go straight to the quiz. Say go back any time to hear a section.",
    };
  }
  const first = lesson.concepts.find((c) => c.id === lesson.sections[index].conceptId)?.title ?? lesson.sections[index].title;
  const message = titles.length
    ? `You already know ${joinAnd(titles)}, so we'll skip ${titles.length === 1 ? "that" : "those"}. Let's start with ${first}.`
    : "Thanks! Now we know where to start. Let's learn it together.";
  return { start: { kind: "section", index }, message };
}

const pct = (c: number, t: number) => (t ? Math.round((c / t) * 100) : 0);

/** The before/after comparison spoken in the summary. */
export function improvementText(pre: { correct: number; total: number }, post: { correct: number; total: number }): string {
  const a = pct(pre.correct, pre.total);
  const b = pct(post.correct, post.total);
  const before = `In the warm-up you got ${pre.correct} of ${pre.total}, ${a} percent. In the quiz you got ${b} percent.`;
  if (b > a) return `${before} That's up ${b - a} points. Well done!`;
  if (b === a) return `${before} The same as before. A little more practice will lift it.`;
  return `${before} A little lower than the warm-up, so let's practise a bit more.`;
}

function joinAnd(xs: string[]): string {
  return xs.length <= 1 ? (xs[0] ?? "") : `${xs.slice(0, -1).join(", ")} and ${xs.at(-1)}`;
}

export function sanitizePretest(v: unknown): PretestResult | undefined {
  if (!v || typeof v !== "object") return undefined;
  const r = v as Record<string, unknown>;
  const n = (x: unknown) => (typeof x === "number" && Number.isFinite(x) && x >= 0 ? Math.floor(x) : null);
  const correct = n(r.correct);
  const total = n(r.total);
  if (correct === null || total === null || total === 0 || correct > total || typeof r.at !== "string") return undefined;
  const known = Array.isArray(r.known) ? r.known.filter((k): k is string => typeof k === "string") : [];
  return { at: r.at, correct, total, known };
}
