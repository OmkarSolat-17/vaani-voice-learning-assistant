import type { QuizQuestion } from "@/lib/lessons/types";

export interface QuizResult {
  correct: boolean;
  score: number; // 0..1
  feedback: string;
  normalized: string;
}

// Normalize spoken/transcribed text for comparison (lowercase, strip punctuation).
export function normalizeAnswer(text: string): string {
  return text
    .toLowerCase()
    .replace(/[^a-z0-9\s.]/g, " ")
    .replace(/\s+/g, " ")
    .trim();
}

function numericValue(s: string): number | null {
  const m = s.match(/-?\d+(\.\d+)?/);
  return m ? parseFloat(m[0]) : null;
}

// Deterministic evaluation of a spoken quiz answer.
// Later, LLM-assisted scoring can be layered on top, but keep this fallback so
// grading never depends on the model being available or consistent.
export function evaluateAnswer(q: QuizQuestion, spoken: string): QuizResult {
  const normalized = normalizeAnswer(spoken);
  const expected = normalizeAnswer(q.expected);
  const accepted = (q.accept ?? []).map(normalizeAnswer);

  let correct = normalized === expected || accepted.includes(normalized);

  if (!correct && (q.type === "numeric" || expected.match(/\d/))) {
    const a = numericValue(normalized);
    const b = numericValue(expected);
    if (a !== null && b !== null && Math.abs(a - b) < 1e-6) correct = true;
  }

  return {
    correct,
    score: correct ? 1 : 0,
    feedback: correct
      ? `Correct! ${q.explanation ?? ""}`.trim()
      : (q.explanation ?? "Not quite — let's review that together."),
    normalized,
  };
}
