import type { Lesson } from "./types";

// Pure lesson-flow state machine. Drives the student through:
// welcome -> sections -> (practice) -> quiz -> summary.
// Kept free of React/speech so it is easy to reason about and test.

export type LessonStep =
  | { kind: "welcome" }
  | { kind: "section"; index: number }
  | { kind: "practice"; index: number }
  | { kind: "quiz"; index: number }
  | { kind: "summary" };

export function startFlow(): LessonStep {
  return { kind: "welcome" };
}

export function nextStep(step: LessonStep, lesson: Lesson): LessonStep {
  switch (step.kind) {
    case "welcome":
      return { kind: "section", index: 0 };
    case "section":
      if (step.index + 1 < lesson.sections.length) {
        return { kind: "section", index: step.index + 1 };
      }
      if (lesson.practice && lesson.practice.length > 0) {
        return { kind: "practice", index: 0 };
      }
      if (lesson.quiz.length > 0) return { kind: "quiz", index: 0 };
      return { kind: "summary" };
    case "practice":
      if (step.index + 1 < (lesson.practice?.length ?? 0)) {
        return { kind: "practice", index: step.index + 1 };
      }
      if (lesson.quiz.length > 0) return { kind: "quiz", index: 0 };
      return { kind: "summary" };
    case "quiz":
      if (step.index + 1 < lesson.quiz.length) {
        return { kind: "quiz", index: step.index + 1 };
      }
      return { kind: "summary" };
    case "summary":
      return { kind: "summary" };
  }
}

export function gotoQuiz(): LessonStep {
  return { kind: "quiz", index: 0 };
}

export function phaseLabel(step: LessonStep, lesson: Lesson): string {
  switch (step.kind) {
    case "welcome":
      return "Introduction";
    case "section":
      return `Section ${step.index + 1} of ${lesson.sections.length}`;
    case "practice":
      return `Practice ${step.index + 1}`;
    case "quiz":
      return `Quiz question ${step.index + 1} of ${lesson.quiz.length}`;
    case "summary":
      return "Summary";
  }
}
