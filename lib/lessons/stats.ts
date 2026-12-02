import type { Lesson } from "./types";
import { reviewText } from "@/lib/learning/review";
import { workedExampleSpeech } from "@/lib/lab/lessonLinks";

// How much teaching a lesson holds, measured in spoken words and minutes.
// "Path" is what VaaNi says when a student just keeps saying next: the
// welcome, each section with its worked example, and the recap and common
// mistakes. "On request" is the extra teaching a student can ask for
// (simpler, example). Questions and feedback are not counted as teaching.

/** Typical speaking rate of the app's voice at speed 1. */
export const WORDS_PER_MINUTE = 150;

const words = (s: string) => (s.trim() ? s.trim().split(/\s+/).length : 0);

export interface LessonStats {
  id: string;
  pathWords: number;
  requestWords: number;
  pathMinutes: number;
  totalMinutes: number;
  questions: number;
}

export function lessonStats(l: Lesson): LessonStats {
  let path = words(l.objectives.join(" ")) + 20;
  let request = 0;
  for (const s of l.sections) {
    path += words(s.title) + words(s.narration);
    if (s.workedExample) path += words(workedExampleSpeech(s.workedExample));
    if (s.simpler) request += words(s.simpler);
    request += s.examples.reduce((t, e) => t + words(e), 0);
  }
  path += words(reviewText(l));
  const min = (w: number) => Math.round((w / WORDS_PER_MINUTE) * 10) / 10;
  return {
    id: l.id,
    pathWords: path,
    requestWords: request,
    pathMinutes: min(path),
    totalMinutes: min(path + request),
    questions: l.checks.length + l.practice.length + l.quiz.length,
  };
}
