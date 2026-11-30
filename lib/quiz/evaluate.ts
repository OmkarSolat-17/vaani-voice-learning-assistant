import type { Misconception, QuizQuestion } from "@/lib/lessons/types";
import { lastNumber, normalizeAnswer } from "./numbers";

export { normalizeAnswer } from "./numbers";

export interface QuizResult {
  correct: boolean;
  score: number; // 0..1
  /** Spoken feedback: praise + explanation, targeted remediation, or the explanation. */
  feedback: string;
  normalized: string;
  /** Nothing usable was heard/typed. */
  empty: boolean;
  /** The number the student gave (numeric questions), if any. */
  value: number | null;
  /** Set when a wrong answer matches a known misconception. */
  misconceptionId?: string;
}

/** Whole-word phrase containment on normalised text. */
function containsPhrase(haystack: string, needle: string): boolean {
  if (!needle) return false;
  return ` ${haystack} `.includes(` ${needle} `);
}

function numericMatch(a: number, b: number, tolerance: number): boolean {
  return Math.abs(a - b) <= tolerance;
}

// Deterministic evaluation of a spoken or typed answer. The LLM is never the
// authority for grading: results are reproducible, testable and work offline.
export function evaluateAnswer(
  q: QuizQuestion,
  spoken: string,
  misconceptions: Misconception[] = [],
): QuizResult {
  const normalized = normalizeAnswer(spoken);
  const value = lastNumber(spoken);
  const empty = normalized.length === 0;
  const phrases = [q.expected, ...(q.accept ?? [])].map(normalizeAnswer);

  let correct = !empty && phrases.some((p) => normalized === p || containsPhrase(normalized, p));

  if (!correct && !empty && q.type === "numeric") {
    const expectedValue = lastNumber(q.expected);
    if (value !== null && expectedValue !== null) {
      correct = numericMatch(value, expectedValue, q.tolerance ?? 1e-6);
    }
  }

  let misconceptionId: string | undefined;
  if (!correct && !empty) {
    for (const ma of q.misconceptionAnswers ?? []) {
      const maValue = lastNumber(ma.answer);
      const maNorm = normalizeAnswer(ma.answer);
      const hit =
        q.type === "numeric" && value !== null && maValue !== null
          ? // allow rounding for non-integer misconception answers (13.04 ~ 13)
            numericMatch(value, maValue, Number.isInteger(maValue) ? 1e-6 : 0.15)
          : normalized === maNorm || containsPhrase(normalized, maNorm);
      if (hit) {
        misconceptionId = ma.misconceptionId;
        break;
      }
    }
  }

  const remediation = misconceptions.find((m) => m.id === misconceptionId)?.remediation;
  const feedback = empty
    ? "I didn't catch an answer. Please try again, or say hint."
    : correct
      ? `Correct! ${q.explanation}`.trim()
      : (remediation ?? q.explanation ?? "Not quite — let's review that together.");

  return { correct, score: correct ? 1 : 0, feedback, normalized, empty, value, misconceptionId };
}
