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

export type AuthorCheckResult = { ok: true; lesson: LessonV2 } | { ok: false; reason: string };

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
  const l = base.data;
  if (l.status === "stub") return { ok: false, reason: "A stub lesson cannot be checked." };
  const lesson: LessonV2 = {
    ...l,
    authorCheck: {
      by: input.by.trim(),
      date: input.date,
      checked: { answers: true, listening: true, hindi: input.hindi },
      ...(input.notes?.trim() ? { notes: input.notes.trim() } : {}),
    },
  };
  const r = LessonSchema.safeParse(lesson);
  return r.success ? { ok: true, lesson: r.data } : { ok: false, reason: r.error.issues.map((i) => i.message).join("; ") };
}
