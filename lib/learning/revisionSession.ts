// Fresh questions for a revision session. Kept apart from revision.ts (the
// schedule) because the question generators are large: pages that only need
// to know what is due, such as the voice bar on every page, stay light.

import type { Question } from "@/lib/lessons/types";
import { generateQuestion } from "@/lib/practice/generators";
import type { ReviewCard } from "./revision";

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
