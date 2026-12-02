import type { Lesson } from "@/lib/lessons/types";
import { currentQuestion, type LessonStep } from "./flow";
import { isGeneratedId } from "@/lib/practice/generators";
import { lessonPosition } from "@/lib/lessons/subjects";

// Spoken orientation for students who cannot glance at the screen:
// "where am I", "what can I say now", and reading numbers digit by digit.

export interface CatalogEntry {
  id: string;
  topic: string;
  subject?: string;
}

const stop = (t: string) => (/[.?!]$/.test(t.trim()) ? t.trim() : `${t.trim()}.`);

/** "Understanding Percentages, lesson 2 of 4. Section 1 of 4: What is a percentage?" */
export function orientationText(step: LessonStep, lesson: Lesson, catalog: CatalogEntry[] = []): string {
  const pos = lessonPosition(lesson.id, catalog);
  const head = pos ? `${lesson.topic}, ${pos}.` : `${lesson.topic}.`;
  const concept = (id?: string) => lesson.concepts.find((c) => c.id === id)?.title;
  let where: string;
  switch (step.kind) {
    case "welcome":
      where = "Introduction.";
      break;
    case "section": {
      const s = lesson.sections[step.index];
      where = `Section ${step.index + 1} of ${lesson.sections.length}: ${stop(s?.title ?? "")}`;
      break;
    }
    case "check": {
      const q = currentQuestion(step, lesson);
      const label = isGeneratedId(step.questionId) ? "Extra practice" : "Quick check";
      where = `${label} on ${concept(q?.conceptId) ?? "this idea"}. The question is: ${stop(q?.prompt ?? "")}`;
      break;
    }
    case "practice":
      where = `Practice question ${step.index + 1} of ${lesson.practice.length}: ${stop(lesson.practice[step.index]?.prompt ?? "")}`;
      break;
    case "quiz":
      where = `Quiz question ${step.index + 1} of ${lesson.quiz.length}: ${stop(lesson.quiz[step.index]?.prompt ?? "")}`;
      break;
    case "review":
      where = "Recap and common mistakes, before the practice questions.";
      break;
    case "summary":
      where = "End of lesson summary.";
      break;
  }
  return `${head} ${where} ${contextHelp(step)}`;
}

/** Short, situation-specific "what can I say now?" */
export function contextHelp(step: LessonStep): string {
  switch (step.kind) {
    case "welcome":
      return "Say next to begin, or ask me a question.";
    case "section":
      return "Say next, go back, repeat, simplify, or example. Or ask a question.";
    case "review":
      return "Say next for practice questions, repeat to hear the recap again, or go back. Or ask a question.";
    case "check":
    case "practice":
    case "quiz":
      return "Say your answer. Or say hint, read the question, spell it, skip, or go back.";
    case "summary":
      return "Say go back to review, or open the progress page to see what to revise.";
  }
}

const DIGIT = /\d/;

/**
 * Read numbers slowly: "250" -> "2, 5, 0"; "2.5" -> "2, point, 5";
 * "3/4" -> "3 over 4"; "25%" -> "2, 5 percent"; "₹800" -> "rupees 8, 0, 0".
 */
export function spellOut(text: string): string {
  return text
    .replace(/₹\s?/g, "rupees ")
    .replace(/\bRs\.?\s?/g, "rupees ")
    .replace(/(\d+)\s*\/\s*(\d+)/g, (_, a: string, b: string) => `${digits(a)} over ${digits(b)}`)
    .replace(/(\d+)\s*:\s*(\d+)/g, (_, a: string, b: string) => `${digits(a)} to ${digits(b)}`)
    .replace(/\d+(?:[.,]\d+)*/g, (n) => (DIGIT.test(n) ? numberDigits(n) : n))
    .replace(/%/g, " percent")
    .replace(/\s+/g, " ")
    .trim();
}

function digits(n: string): string {
  return n.split("").join(", ");
}

function numberDigits(n: string): string {
  return n
    .replace(/,/g, "")
    .split(".")
    .map(digits)
    .join(", point, ");
}
