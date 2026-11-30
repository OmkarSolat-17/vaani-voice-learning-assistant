import type { Lesson } from "./types";
import percentages from "@/content/lessons/math/percentages.json";

// Registry of available lessons. Add new lessons by dropping a JSON file in
// content/lessons/<subject>/ and registering it here.
const lessons: Record<string, Lesson> = {
  "math-percentages": percentages as Lesson,
};

export function getLesson(id: string): Lesson | undefined {
  return lessons[id];
}

export function listLessonIds(): string[] {
  return Object.keys(lessons);
}
