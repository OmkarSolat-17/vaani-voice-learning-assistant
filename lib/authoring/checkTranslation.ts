import { TranslationSchema, type LessonV2 } from "@/lib/lessons/schema";
import { translationProblems } from "@/lib/lessons/translations";
import { err, type CheckReport } from "./check";

// Server/CLI only: translationProblems lives next to the lesson registry.
export function checkTranslation(raw: unknown, file: string, known: Record<string, LessonV2>): CheckReport {
  const parsed = TranslationSchema.safeParse(raw);
  if (!parsed.success) return { file, errors: parsed.error.issues.map((i) => err("schema", i.path.join("."), i.message)), warnings: [] };
  const lesson = known[parsed.data.lessonId];
  if (!lesson) return { file, errors: [err("translation", "lessonId", `No lesson "${parsed.data.lessonId}".`)], warnings: [] };
  return { file, lessonId: lesson.id, errors: translationProblems(lesson, parsed.data).map((m) => err("translation", "", m)), warnings: [] };
}

