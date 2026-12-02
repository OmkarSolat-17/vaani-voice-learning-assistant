import type { Lesson, Question } from "@/lib/lessons/types";
import type { LessonTranslation } from "@/lib/lessons/schema";
import { workedExampleSpeech } from "@/lib/lab/lessonLinks";
import { LOCAL_UI, localQuestion } from "./localLesson";

// The exact words VaaNi says for a lesson step. Shared by the lesson page and
// the voice-recording script (scripts/record-voice.ts), so a recorded clip
// always matches the line the app speaks.

export const withStop = (t: string) => (/[.?!:]$/.test(t.trim()) ? t.trim() : `${t.trim()}.`);

/** "Section 2 of 7: Title. Narration… Worked example… (tip on the first)". */
export function sectionTextEn(lesson: Lesson, index: number): string {
  const sec = lesson.sections[index];
  const tip = index === 0 ? " Say next to continue, or ask me anything." : "";
  // The worked example follows the explanation (say next to skip it).
  const worked = sec.workedExample ? ` ${workedExampleSpeech(sec.workedExample)}` : "";
  return `Section ${index + 1} of ${lesson.sections.length}: ${withStop(sec.title)} ${sec.narration}${worked}${tip}`;
}

export type QuestionStep = "check" | "practice" | "quiz";

/** "Quick check. …", "Practice 2 of 5. …", "Question 3 of 6. …", in the lesson's language when translated. */
export function questionStepText(kind: QuestionStep, q: Question, n: number, of: number, t?: LessonTranslation): string {
  const ui = t && t.questions?.[q.id] ? LOCAL_UI[t.language] : null;
  const prompt = ui ? localQuestion(q, t).prompt : q.prompt;
  if (kind === "check") return ui ? `${ui.quickCheck} ${prompt}` : `Quick check. ${prompt}`;
  if (kind === "practice") return ui ? `${ui.practice(n, of)} ${prompt}` : `Practice ${n} of ${of}. ${prompt}`;
  return ui ? `${ui.question(n, of)} ${prompt}` : `Question ${n} of ${of}. ${prompt}`;
}
