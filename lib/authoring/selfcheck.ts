import { LessonSchema, type LessonV2 } from "@/lib/lessons/schema";
import type { CheckReport } from "./check";

// Records the authors' own check of a lesson. Stricter than a teacher review
// on the machine side (no warnings either), but it never makes a lesson
// "reviewed" or "verified": only a teacher can (lib/authoring/review.ts).

export interface AuthorCheckInput {
  by?: string;
  notes?: string;
  hindi: boolean;
  confirmed: boolean;
  date: string;
}

/**
 * `lesson` is the parsed result (defaults filled in); `raw` is the original
 * file content with only the new record added, which is what gets written back,
 * so a check or review never rewrites the rest of the file.
 */
export type AuthorCheckResult = { ok: true; lesson: LessonV2; raw: Record<string, unknown> } | { ok: false; reason: string };

/** Copy of `raw` with `extra` keys placed right after `after` (or replacing them where they already are). */
export function withKeys(raw: Record<string, unknown>, after: string, extra: Record<string, unknown>): Record<string, unknown> {
  const out: Record<string, unknown> = {};
  for (const [k, v] of Object.entries(raw)) {
    if (k in extra) continue;
    out[k] = v;
    if (k === after) Object.assign(out, extra);
  }
  if (!(after in raw)) Object.assign(out, extra);
  return out;
}

export function applyAuthorCheck(raw: unknown, report: CheckReport, input: AuthorCheckInput): AuthorCheckResult {
  if (!input.by?.trim()) return { ok: false, reason: 'Say who checked it (--by "VaaNi team").' };
  if (!input.confirmed)
    return {
      ok: false,
      reason: "Add --i-have-checked to confirm you worked out every answer again and read every line for sense by ear.",
    };
  if (report.errors.length) return { ok: false, reason: `The lesson has ${report.errors.length} errors. Fix them first.` };
  if (report.warnings.length)
    return { ok: false, reason: `The lesson has ${report.warnings.length} warnings. An author check needs none.` };
  const base = LessonSchema.safeParse(raw);
  if (!base.success) return { ok: false, reason: "The lesson does not match the schema." };
  if (base.data.status === "stub") return { ok: false, reason: "A stub lesson cannot be checked." };
  const authorCheck = {
    by: input.by.trim(),
    date: input.date,
    checked: { answers: true, listening: true, hindi: input.hindi },
    ...(input.notes?.trim() ? { notes: input.notes.trim() } : {}),
  };
  const out = withKeys(raw as Record<string, unknown>, "status", { authorCheck });
  const r = LessonSchema.safeParse(out);
  return r.success ? { ok: true, lesson: r.data, raw: out } : { ok: false, reason: r.error.issues.map((i) => i.message).join("; ") };
}
