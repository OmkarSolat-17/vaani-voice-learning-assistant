import { z } from "zod";
import { MAX_HISTORY_TURNS, MAX_STUDENT_CHARS } from "./prompts";

// Strict schema for POST /api/tutor. The browser sends only a lesson id, a
// mode and the student's words — never prompts or system messages.
export const TutorRequestSchema = z
  .object({
    lessonId: z.string().regex(/^[a-z0-9-]{1,64}$/),
    mode: z.enum(["ask", "simplify", "example", "talk"]),
    text: z.string().max(MAX_STUDENT_CHARS * 2).optional(),
    conceptId: z.string().regex(/^[a-z0-9-]{1,64}$/).optional(),
    history: z
      .array(z.object({ role: z.enum(["user", "assistant"]), content: z.string().max(2000) }))
      .max(MAX_HISTORY_TURNS * 3)
      .optional(),
  })
  .strict()
  .refine((r) => (r.mode !== "ask" && r.mode !== "talk") || (r.text ?? "").trim().length > 0, {
    message: "text is required for ask and talk",
    path: ["text"],
  });

export type ValidTutorRequest = z.output<typeof TutorRequestSchema>;

export function parseTutorRequest(body: unknown): { ok: true; data: ValidTutorRequest } | { ok: false; error: string } {
  const r = TutorRequestSchema.safeParse(body);
  if (r.success) return { ok: true, data: r.data };
  return { ok: false, error: r.error.issues.map((i) => `${i.path.join(".") || "body"}: ${i.message}`).join("; ") };
}
