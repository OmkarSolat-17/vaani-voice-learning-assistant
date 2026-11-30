import type { Question } from "@/lib/lessons/types";
import type { LessonProgressV2 } from "@/lib/progress/model";
import { generateQuestion } from "@/lib/practice/generators";
import type { LessonMeta } from "./recommend";
import { recordAttempt, type MasteryMap } from "./mastery";

// Spaced revision with a Leitner box system. Every concept the student has
// worked on gets a card. A correct revision answer moves it up a box (seen
// less often); a wrong one sends it back to box 1 (tomorrow). Concepts that
// need revision are always due. Mastered concepts that go long past their
// revision date are "fading" — mastery that isn't refreshed is forgotten.

/** Days until the next revision, for boxes 1 – 5. */
export const INTERVALS_DAYS = [1, 3, 7, 14, 30] as const;
export const MAX_BOX = INTERVALS_DAYS.length;
/** Rough time per spoken revision question. */
export const SECONDS_PER_QUESTION = 40;

const DAY = 86_400_000;

export interface ReviewEntry {
  box: number;
  /** ISO time the concept is next due. */
  due: string;
}

export type ReviewMap = Record<string, ReviewEntry>;

export interface ReviewSource {
  lessonId: string;
  concepts: MasteryMap;
  review?: ReviewMap;
}

export interface ReviewCard {
  lessonId: string;
  conceptId: string;
  title: string;
  topic: string;
  box: number;
  due: string;
  /** Needs revision according to mastery — always due, first in the queue. */
  urgent: boolean;
}

const clampBox = (b: number) => Math.min(MAX_BOX, Math.max(1, Math.round(b)));
const addDays = (iso: string, days: number) => new Date(Date.parse(iso) + days * DAY).toISOString();

/** The card for one concept, or null if it hasn't been studied yet. */
export function cardFor(src: ReviewSource, conceptId: string, nowIso: string): Omit<ReviewCard, "title" | "topic"> | null {
  const m = src.concepts[conceptId];
  const entry = src.review?.[conceptId];
  const urgent = m?.status === "needs-revision";
  if (entry) {
    const box = clampBox(entry.box);
    // The entry was set at (due - interval). A needs-revision status from a
    // lesson answer after that makes it due now; a wrong answer in revision
    // itself keeps the date it just got (tomorrow), so revision always ends.
    const scheduledAt = Date.parse(entry.due) - INTERVALS_DAYS[box - 1] * DAY;
    const newer = urgent && m?.lastAttemptAt !== undefined && Date.parse(m.lastAttemptAt) > scheduledAt;
    return { lessonId: src.lessonId, conceptId, box, due: newer ? nowIso : entry.due, urgent };
  }
  if (!m || m.attempts === 0) return null;
  // Studied before revision existed (or in a lesson): first card from mastery.
  const box = m.status === "mastered" ? 2 : 1;
  const from = m.lastAttemptAt ?? nowIso;
  return { lessonId: src.lessonId, conceptId, box, due: urgent ? nowIso : addDays(from, INTERVALS_DAYS[box - 1]), urgent };
}

/** Every card, studied concepts only. */
export function allCards(catalog: LessonMeta[], rows: ReviewSource[], nowIso: string): ReviewCard[] {
  const byId = new Map(rows.map((r) => [r.lessonId, r]));
  const out: ReviewCard[] = [];
  for (const l of catalog) {
    const src = byId.get(l.id);
    if (!src) continue;
    for (const c of l.concepts) {
      const card = cardFor(src, c.id, nowIso);
      if (card) out.push({ ...card, title: c.title, topic: l.topic });
    }
  }
  return out;
}

/** Cards due now: urgent first, then the lowest box, then the most overdue. */
export function dueCards(catalog: LessonMeta[], rows: ReviewSource[], nowIso: string, limit = 5): ReviewCard[] {
  const now = Date.parse(nowIso);
  return allCards(catalog, rows, nowIso)
    .filter((c) => Date.parse(c.due) <= now)
    .sort((a, b) => Number(b.urgent) - Number(a.urgent) || a.box - b.box || Date.parse(a.due) - Date.parse(b.due))
    .slice(0, limit);
}

/** Leitner step after a revision answer. */
export function scheduleReview(entry: ReviewEntry | undefined, correct: boolean, nowIso: string): ReviewEntry {
  const box = correct ? clampBox((entry?.box ?? 0) + 1) : 1;
  return { box, due: addDays(nowIso, INTERVALS_DAYS[box - 1]) };
}

/** Mastered, but overdue by at least a whole interval: memory is fading. */
export function isFading(card: Omit<ReviewCard, "title" | "topic">, mastered: boolean, nowIso: string): boolean {
  if (!mastered) return false;
  const overdueDays = (Date.parse(nowIso) - Date.parse(card.due)) / DAY;
  return overdueDays >= INTERVALS_DAYS[card.box - 1];
}

/** Next due date among all cards (for "next revision on …"), or null. */
export function nextDue(catalog: LessonMeta[], rows: ReviewSource[], nowIso: string): string | null {
  const dues = allCards(catalog, rows, nowIso).map((c) => c.due).sort();
  return dues[0] ?? null;
}

/** "You have 3 quick revision questions today. About 2 minutes." */
export function revisionInvite(count: number): string {
  if (count === 0) return "No revision due today. Well done!";
  const minutes = Math.max(1, Math.ceil((count * SECONDS_PER_QUESTION) / 60));
  const q = count === 1 ? "1 quick revision question" : `${count} quick revision questions`;
  return `You have ${q} today. About ${minutes} ${minutes === 1 ? "minute" : "minutes"}.`;
}

/** Days from now to `iso`, in words: "today", "tomorrow", "in 3 days". */
export function whenInWords(iso: string, nowIso: string): string {
  const days = Math.ceil((Date.parse(iso) - Date.parse(nowIso)) / DAY);
  if (days <= 0) return "today";
  if (days === 1) return "tomorrow";
  return `in ${days} days`;
}

export function sanitizeReview(v: unknown): ReviewMap {
  const out: ReviewMap = {};
  if (!v || typeof v !== "object") return out;
  for (const [id, raw] of Object.entries(v as Record<string, Partial<ReviewEntry>>)) {
    if (!raw || typeof raw.box !== "number" || typeof raw.due !== "string" || Number.isNaN(Date.parse(raw.due))) continue;
    out[id] = { box: clampBox(raw.box), due: raw.due };
  }
  return out;
}

// ---------- revision session helpers (pure) ----------

export interface RevisionItem {
  card: ReviewCard;
  question: Question;
}

/** One fresh generated question per due card (new numbers every time). */
export function buildRevision(cards: ReviewCard[], seed: number): RevisionItem[] {
  return cards.flatMap((card, i) => {
    const question = generateQuestion(card.lessonId, card.conceptId, seed + i * 7919);
    return question ? [{ card, question }] : [];
  });
}

/** Apply one revision answer to a stored lesson record: mastery + Leitner box. */
export function applyRevisionResult(
  rec: LessonProgressV2,
  conceptId: string,
  result: { correct: boolean; misconceptionId?: string },
  nowIso: string,
): LessonProgressV2 {
  const card = cardFor(rec, conceptId, nowIso);
  const entry = rec.review?.[conceptId] ?? (card ? { box: card.box, due: card.due } : undefined);
  return {
    ...rec,
    concepts: recordAttempt(rec.concepts, conceptId, { ...result, at: nowIso }),
    review: { ...(rec.review ?? {}), [conceptId]: scheduleReview(entry, result.correct, nowIso) },
    updatedAt: nowIso,
  };
}
