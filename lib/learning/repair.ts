// Prerequisite repair (plan 2.4). When a student is stuck on an idea, a short
// refresher on the earlier idea it builds on — the simple explanation from
// that lesson plus two fresh questions — then straight back to the lesson.
// Pure functions; the session hook owns speech and storage.

import type { Lesson, Misconception, Question } from "@/lib/lessons/types";
import { generateQuestion } from "@/lib/practice/generators";

export const REFRESHER_QUESTIONS = 2;

export interface Refresher {
  /** The concept in the current lesson that needs the help. */
  forConcept: string;
  lessonId: string;
  conceptId: string;
  title: string;
  topic: string;
  /** Short explanation (the section's simpler wording). */
  explanation: string;
  example?: string;
  misconceptions: Misconception[];
}

/** Every refresher a lesson can offer, by its concept id (server-side, plain data). */
export function refreshersFor(lesson: Lesson, all: Lesson[]): Record<string, Refresher[]> {
  const out: Record<string, Refresher[]> = {};
  for (const c of lesson.concepts) {
    const list = c.buildsOn.flatMap((ref): Refresher[] => {
      const [lid, cid] = ref.split("/");
      const pre = all.find((l) => l.id === lid);
      const concept = pre?.concepts.find((x) => x.id === cid);
      if (!pre || !concept) return [];
      // Only ideas VaaNi can ask fresh questions about.
      if (!generateQuestion(lid, cid, 1)) return [];
      const section = pre.sections.find((s) => s.conceptId === cid);
      return [
        {
          forConcept: c.id,
          lessonId: lid,
          conceptId: cid,
          title: concept.title,
          topic: pre.topic,
          explanation: section?.simpler ?? concept.description,
          example: section?.examples[0],
          misconceptions: pre.misconceptions.filter((m) => m.conceptId === cid),
        },
      ];
    });
    if (list.length) out[c.id] = list;
  }
  return out;
}

/** Which refresher to offer: the first one not already done this session. */
export function pickRefresher(
  refreshers: Record<string, Refresher[]>,
  conceptId: string | undefined,
  done: ReadonlySet<string>,
): Refresher | null {
  if (!conceptId) return null;
  return refreshers[conceptId]?.find((r) => !done.has(`${r.lessonId}/${r.conceptId}`)) ?? null;
}

export const refresherKey = (r: Refresher) => `${r.lessonId}/${r.conceptId}`;

export function offerText(r: Refresher, forTitle: string): string {
  return (
    `${forTitle} builds on ${r.title}, from ${r.topic}. ` +
    "Shall we do a quick refresher on that first? About 3 minutes, then we come straight back. Say yes or no."
  );
}

/** Fresh questions with new numbers, all different. */
export function refresherQuestions(r: Refresher, seed: number, n = REFRESHER_QUESTIONS): Question[] {
  const out: Question[] = [];
  for (let i = 0; out.length < n && i < n * 6; i++) {
    const q = generateQuestion(r.lessonId, r.conceptId, seed + i * 104729);
    if (q && !out.some((x) => x.prompt === q.prompt)) out.push(q);
  }
  return out;
}

export function introText(r: Refresher, first: Question, total: number): string {
  const example = r.example ? ` For example: ${r.example}` : "";
  return (
    `Refresher: ${r.title}, from ${r.topic}. ${r.explanation}${example} ` +
    `Now ${total === 1 ? "one quick question" : `${total} quick questions`}. Question 1: ${first.prompt}`
  );
}

export function closingText(correct: number, total: number, backTo: string, withQuestion = true): string {
  const how =
    correct === total ? "Well done, that idea is solid." : correct === 0 ? "That's okay, we'll revise it again soon." : "Good effort.";
  return `Refresher done: ${correct} of ${total} right. ${how} Back to ${backTo}${withQuestion ? ", with a new question" : ""}.`;
}
