import type { Misconception, Question } from "@/lib/lessons/types";
import { evaluateAnswer } from "@/lib/quiz/evaluate";
import type { SttAlternative } from "./types";

// Misheard answers are the #1 way voice tutors fail students: the browser
// hears "2.5" when the student said "25", the answer is marked wrong and a
// misconception is recorded. Before grading a *wrong* spoken answer, VaaNi
// asks "I heard 2.5 — is that right?" when the recogniser was unsure or one
// of its alternative hypotheses would grade differently. Correct answers are
// never questioned (no extra friction), and typed answers are never questioned.

/** Below this, a reported confidence counts as unsure (0 = not reported). */
export const LOW_CONFIDENCE = 0.6;

export interface ConfirmDecision {
  confirm: boolean;
  heard: string;
  reason?: "low-confidence" | "alternative-differs";
}

export function shouldConfirmAnswer(
  q: Question,
  heard: string,
  alternatives: SttAlternative[] | undefined,
  misconceptions: Misconception[] = [],
): ConfirmDecision {
  const primary = evaluateAnswer(q, heard, misconceptions);
  if (primary.empty || primary.correct) return { confirm: false, heard };

  const top = alternatives?.[0];
  if (top && top.confidence > 0 && top.confidence < LOW_CONFIDENCE) {
    return { confirm: true, heard, reason: "low-confidence" };
  }
  for (const alt of alternatives?.slice(1) ?? []) {
    if (!alt.transcript.trim()) continue;
    const r = evaluateAnswer(q, alt.transcript, misconceptions);
    if (r.correct || (r.value !== undefined && r.value !== primary.value)) {
      return { confirm: true, heard, reason: "alternative-differs" };
    }
  }
  return { confirm: false, heard };
}

export function confirmPrompt(heard: string): string {
  return `I heard ${heard}. Is that right? Say yes, or say your answer again.`;
}
