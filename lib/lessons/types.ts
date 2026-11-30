// Lesson types are inferred from the zod schema (lib/lessons/schema.ts), so
// the runtime validation and the TypeScript types can never drift apart.
import type { LessonV2, Question, Section } from "./schema";

export type Lesson = LessonV2;
export type LessonSection = Section;
export type QuizQuestion = Question;
export type { Concept, Faq, Misconception, Question, Section } from "./schema";
