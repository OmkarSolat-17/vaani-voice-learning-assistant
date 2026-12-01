import { LessonSchema, type LessonV2 } from "@/lib/lessons/schema";
import { withKeys } from "./selfcheck";
import type { CheckReport } from "./check";

// Marks a lesson "reviewed" — but only for a named teacher who confirms the
// checklist, and only when the automated checks pass. This is the ONLY way a
// lesson becomes verified (the schema rejects "reviewed" without a record).

export interface ReviewInput {
  reviewer?: string;
  role?: string;
  school?: string;
  notes?: string;
  mapping: boolean;
  confirmed: boolean;
  date: string;
}

export type ReviewResult = { ok: true; lesson: LessonV2; raw: Record<string, unknown> } | { ok: false; reason: string };

export function applyReview(raw: unknown, report: CheckReport, input: ReviewInput): ReviewResult {
  if (!input.reviewer?.trim() || !input.role?.trim()) return { ok: false, reason: "A reviewer name (--reviewer) and role (--role) are required." };
  if (!input.confirmed)
    return { ok: false, reason: "Add --i-have-reviewed to confirm you checked every item on the review sheet (npm run lesson:sheet)." };
  if (report.errors.length) return { ok: false, reason: `The lesson has ${report.errors.length} errors. Fix them first.` };
  const base = LessonSchema.safeParse(raw);
  if (!base.success) return { ok: false, reason: "The lesson does not match the schema." };
  const src = raw as Record<string, unknown>;
  const review = {
    reviewer: input.reviewer.trim(),
    role: input.role.trim(),
    ...(input.school?.trim() ? { school: input.school.trim() } : {}),
    date: input.date,
    checked: { accuracy: true, language: true, listening: true, generators: true, mapping: input.mapping },
    ...(input.notes?.trim() ? { notes: input.notes.trim() } : {}),
  };
  // Only the review fields change; the rest of the file is written back as it was.
  const out = withKeys({ ...src, verified: true, status: "reviewed", curriculum: { ...(src.curriculum as object), mappingVerified: input.mapping } }, "status", { review });
  const r = LessonSchema.safeParse(out);
  return r.success ? { ok: true, lesson: r.data, raw: out } : { ok: false, reason: r.error.issues.map((i) => i.message).join("; ") };
}
