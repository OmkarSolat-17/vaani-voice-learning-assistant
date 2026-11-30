// Shapes for vetted, curriculum-aligned lesson content (the source of truth).
// Lesson JSON files in content/lessons/*.json conform to these types.

export interface LessonSection {
  id: string;
  title: string;
  narration: string;
  examples?: string[];
}

export interface QuizQuestion {
  id: string;
  prompt: string;
  expected: string;
  accept?: string[];
  type?: string; // "numeric" | "conceptual" | "short-answer"
  explanation: string;
}

export interface Lesson {
  id: string;
  subject: string;
  topic: string;
  classLevel: string;
  language: string;
  verified: boolean;
  status?: string;
  note?: string;
  sections: LessonSection[];
  practice?: { id: string; prompt: string }[];
  quiz: QuizQuestion[];
}
