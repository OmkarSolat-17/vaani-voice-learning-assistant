import type { Lesson, Question } from "@/lib/lessons/types";

// Pure lesson-flow state machine (v2). Drives the adaptive learning loop:
//
//   welcome -> section -> [verification check] -> section -> ... -> practice -> quiz -> summary
//
// A verification check is also inserted *ad hoc* after the tutor explains
// something (question / simplify / example): the student answers a short
// question so we know the explanation worked. Ad-hoc checks return to where
// the student was without re-reading it. Free of React and speech so it is
// easy to test, serialise (for resume) and reason about.

export type BaseStep =
  | { kind: "welcome" }
  | { kind: "section"; index: number }
  | { kind: "practice"; index: number; attempt: number }
  | { kind: "quiz"; index: number }
  | { kind: "summary" };

export type CheckStep = {
  kind: "check";
  questionId: string;
  attempt: number;
  /** Where to go once the check is finished. */
  returnTo: BaseStep;
  /** true = inserted after a tutor explanation (return without re-presenting). */
  adhoc: boolean;
};

export type LessonStep = BaseStep | CheckStep;

/** Max attempts on a check / practice question before moving on. */
export const MAX_ATTEMPTS = 2;

export function startFlow(): LessonStep {
  return { kind: "welcome" };
}

function firstPractice(lesson: Lesson): BaseStep {
  if (lesson.practice.length > 0) return { kind: "practice", index: 0, attempt: 0 };
  return firstQuiz(lesson);
}

function firstQuiz(lesson: Lesson): BaseStep {
  return lesson.quiz.length > 0 ? { kind: "quiz", index: 0 } : { kind: "summary" };
}

export function afterSection(lesson: Lesson, index: number): BaseStep {
  if (index + 1 < lesson.sections.length) return { kind: "section", index: index + 1 };
  return firstPractice(lesson);
}

/** First verification check for a concept that hasn't been asked yet. */
export function pickCheck(lesson: Lesson, conceptId: string, asked: ReadonlySet<string>): Question | undefined {
  return lesson.checks.find((q) => q.conceptId === conceptId && !asked.has(q.id));
}

function isLastSectionOfConcept(lesson: Lesson, index: number): boolean {
  const cid = lesson.sections[index]?.conceptId;
  return !lesson.sections.slice(index + 1).some((s) => s.conceptId === cid);
}

/** The next step when the student says "next" (or finishes a question). */
export function nextStep(step: LessonStep, lesson: Lesson, asked: ReadonlySet<string> = new Set()): LessonStep {
  switch (step.kind) {
    case "welcome":
      return { kind: "section", index: 0 };
    case "section": {
      const sec = lesson.sections[step.index];
      if (sec && isLastSectionOfConcept(lesson, step.index)) {
        const q = pickCheck(lesson, sec.conceptId, asked);
        if (q) {
          return { kind: "check", questionId: q.id, attempt: 0, returnTo: afterSection(lesson, step.index), adhoc: false };
        }
      }
      return afterSection(lesson, step.index);
    }
    case "check":
      return step.returnTo;
    case "practice":
      if (step.index + 1 < lesson.practice.length) return { kind: "practice", index: step.index + 1, attempt: 0 };
      return firstQuiz(lesson);
    case "quiz":
      if (step.index + 1 < lesson.quiz.length) return { kind: "quiz", index: step.index + 1 };
      return { kind: "summary" };
    case "summary":
      return { kind: "summary" };
  }
}

function lastSection(lesson: Lesson): BaseStep {
  return lesson.sections.length ? { kind: "section", index: lesson.sections.length - 1 } : { kind: "welcome" };
}

function lastPractice(lesson: Lesson): BaseStep {
  return lesson.practice.length ? { kind: "practice", index: lesson.practice.length - 1, attempt: 0 } : lastSection(lesson);
}

/**
 * "Go back": the previous place in the lesson. A check returns to the section
 * it belongs to, so the student can hear the explanation again.
 */
export function previousStep(step: LessonStep, lesson: Lesson): LessonStep {
  switch (step.kind) {
    case "welcome":
      return step;
    case "section":
      return step.index > 0 ? { kind: "section", index: step.index - 1 } : { kind: "welcome" };
    case "check":
      // An ad-hoc check returns to where the student was; an end-of-concept
      // check goes back to the last section of its concept.
      if (step.adhoc) return step.returnTo;
      {
        const conceptId = lesson.checks.find((q) => q.id === step.questionId)?.conceptId;
        const sec = lesson.sections.findLastIndex((s) => s.conceptId === conceptId);
        return sec >= 0 ? { kind: "section", index: sec } : step.returnTo;
      }
    case "practice":
      return step.index > 0 ? { kind: "practice", index: step.index - 1, attempt: 0 } : lastSection(lesson);
    case "quiz":
      return step.index > 0 ? { kind: "quiz", index: step.index - 1 } : lastPractice(lesson);
    case "summary":
      return lesson.quiz.length ? { kind: "quiz", index: lesson.quiz.length - 1 } : lastPractice(lesson);
  }
}

/** Same question, one more attempt (after a wrong answer + hint/remediation). */
export function retry(step: LessonStep): LessonStep {
  if (step.kind === "check" || step.kind === "practice") return { ...step, attempt: step.attempt + 1 };
  return step;
}

export function canRetry(step: LessonStep): boolean {
  return (step.kind === "check" || step.kind === "practice") && step.attempt + 1 < MAX_ATTEMPTS;
}

/** Insert a verification check after a tutor explanation. */
export function adhocCheck(
  step: LessonStep,
  lesson: Lesson,
  asked: ReadonlySet<string>,
): CheckStep | null {
  if (step.kind === "check" || step.kind === "quiz" || step.kind === "summary") return null;
  const cid = conceptOf(step, lesson);
  if (!cid) return null;
  const q = pickCheck(lesson, cid, asked);
  if (!q) return null;
  return { kind: "check", questionId: q.id, attempt: 0, returnTo: step, adhoc: true };
}

export function gotoQuiz(lesson: Lesson): LessonStep {
  return firstQuiz(lesson);
}

export function currentQuestion(step: LessonStep, lesson: Lesson): Question | undefined {
  switch (step.kind) {
    case "check":
      return lesson.checks.find((q) => q.id === step.questionId);
    case "practice":
      return lesson.practice[step.index];
    case "quiz":
      return lesson.quiz[step.index];
    default:
      return undefined;
  }
}

export function isAnswering(step: LessonStep): boolean {
  return step.kind === "check" || step.kind === "practice" || step.kind === "quiz";
}

/** The concept the student is working on right now. */
export function conceptOf(step: LessonStep, lesson: Lesson): string | undefined {
  switch (step.kind) {
    case "welcome":
      return lesson.concepts[0]?.id;
    case "section":
      return lesson.sections[step.index]?.conceptId;
    case "summary":
      return undefined;
    default:
      return currentQuestion(step, lesson)?.conceptId;
  }
}

export function phaseLabel(step: LessonStep, lesson: Lesson): string {
  switch (step.kind) {
    case "welcome":
      return "Introduction";
    case "section":
      return `Section ${step.index + 1} of ${lesson.sections.length}: ${lesson.sections[step.index]?.title ?? ""}`;
    case "check":
      return "Quick check";
    case "practice":
      return `Practice ${step.index + 1} of ${lesson.practice.length}`;
    case "quiz":
      return `Quiz question ${step.index + 1} of ${lesson.quiz.length}`;
    case "summary":
      return "Summary";
  }
}

const isInt = (n: unknown, max: number): n is number => Number.isInteger(n) && (n as number) >= 0 && (n as number) < max;

function sanitizeBase(raw: unknown, lesson: Lesson): BaseStep | null {
  const s = raw as Record<string, unknown> | null;
  if (!s || typeof s !== "object") return null;
  switch (s.kind) {
    case "welcome":
    case "summary":
      return { kind: s.kind };
    case "section":
      return isInt(s.index, lesson.sections.length) ? { kind: "section", index: s.index } : null;
    case "practice":
      return isInt(s.index, lesson.practice.length)
        ? { kind: "practice", index: s.index, attempt: isInt(s.attempt, MAX_ATTEMPTS) ? s.attempt : 0 }
        : null;
    case "quiz":
      return isInt(s.index, lesson.quiz.length) ? { kind: "quiz", index: s.index } : null;
    default:
      return null;
  }
}

/**
 * Validate a stored step against the (possibly updated) lesson. Anything
 * invalid falls back to the welcome step instead of crashing the lesson.
 */
export function sanitizeStep(raw: unknown, lesson: Lesson): LessonStep {
  const s = raw as Record<string, unknown> | null;
  if (s && s.kind === "check") {
    const returnTo = sanitizeBase(s.returnTo, lesson);
    const exists = lesson.checks.some((q) => q.id === s.questionId);
    if (returnTo && exists) {
      return {
        kind: "check",
        questionId: s.questionId as string,
        attempt: isInt(s.attempt, MAX_ATTEMPTS) ? s.attempt : 0,
        returnTo,
        adhoc: Boolean(s.adhoc),
      };
    }
    return returnTo ?? startFlow();
  }
  return sanitizeBase(raw, lesson) ?? startFlow();
}
