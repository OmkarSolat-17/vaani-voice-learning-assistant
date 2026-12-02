// The stored warm-up result, and a safe reader for it. Kept apart from
// pretest.ts (which needs the question generators) so the progress store,
// used on every page, stays light.

export interface PretestResult {
  at: string;
  correct: number;
  total: number;
  /** Concept ids answered correctly (skipped in the lesson). */
  known: string[];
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
