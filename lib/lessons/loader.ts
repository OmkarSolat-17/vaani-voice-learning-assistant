import type { Lesson } from "./types";
import { parseLesson } from "./schema";
import fractionsDecimals from "@/content/lessons/math/fractions-decimals.json";
import percentages from "@/content/lessons/math/percentages.json";
import profitLossDiscount from "@/content/lessons/math/profit-loss-discount.json";
import ratioProportion from "@/content/lessons/math/ratio-proportion.json";

// Registry of available lessons. Every lesson is validated against the schema
// when this module loads — during `next build` that means a malformed lesson
// fails the build instead of breaking a student's session at runtime.
// Add a lesson: drop a JSON file in content/lessons/<subject>/ and list it here.
const sources: [file: string, raw: unknown][] = [
  ["content/lessons/math/fractions-decimals.json", fractionsDecimals],
  ["content/lessons/math/percentages.json", percentages],
  ["content/lessons/math/ratio-proportion.json", ratioProportion],
  ["content/lessons/math/profit-loss-discount.json", profitLossDiscount],
];

const lessons: Record<string, Lesson> = {};
for (const [file, raw] of sources) {
  const lesson = parseLesson(raw, file);
  if (lessons[lesson.id]) throw new Error(`Duplicate lesson id "${lesson.id}" in ${file}`);
  lessons[lesson.id] = lesson;
}

export function getLesson(id: string): Lesson | undefined {
  return lessons[id];
}

export function listLessonIds(): string[] {
  return Object.keys(lessons);
}

export function listLessons(): Lesson[] {
  return Object.values(lessons);
}
