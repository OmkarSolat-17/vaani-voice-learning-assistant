import type { Lesson } from "@/lib/lessons/types";
import type { ExplainLang, LessonTranslation } from "@/lib/lessons/schema";

// "Recap and common mistakes": one step after the last section, before
// practice. Built from what every lesson already has, so nothing new needs
// writing or translating to keep it in step with the lesson:
//   recap   = each section's short "simpler" re-telling, in order
//   mistakes = the lesson's misconception fixes (the same words VaaNi uses
//             when a student actually makes that mistake)

/** At most this many mistakes are read, to keep the step about a minute. */
export const MAX_MISTAKES = 5;

const LOCAL: Record<ExplainLang, { head: string; recap: string; mistakes: string; english: string; tip: string }> = {
  "hi-IN": {
    head: "दोहराव और आम गलतियाँ।",
    recap: "चलो, जो सीखा उसे दोहराते हैं।",
    mistakes: "अब कुछ आम गलतियाँ, जिनसे बचना है।",
    english: "अब कुछ आम गलतियाँ, अंग्रेज़ी में।",
    tip: "अभ्यास के लिए आगे बोलो, या फिर से सुनने के लिए दोहराओ बोलो।",
  },
  "gu-IN": {
    head: "પુનરાવર્તન અને સામાન્ય ભૂલો.",
    recap: "ચાલો, જે શીખ્યા તેનું પુનરાવર્તન કરીએ.",
    mistakes: "હવે કેટલીક સામાન્ય ભૂલો, જેનાથી બચવાનું છે.",
    english: "હવે કેટલીક સામાન્ય ભૂલો, અંગ્રેજીમાં.",
    tip: "અભ્યાસ માટે આગળ બોલો, અથવા ફરીથી સાંભળવા માટે ફરી બોલો.",
  },
};

const end = (s: string) => (/[.!?।]$/.test(s.trim()) ? s.trim() : `${s.trim()}.`);

/** The recap points, one per section, in the lesson's order (no repeats). */
export function recapPoints(lesson: Lesson, local?: LessonTranslation): string[] {
  const out: string[] = [];
  for (const s of lesson.sections) {
    const line = local ? (local.sections[s.id]?.simpler ?? s.simpler) : s.simpler;
    if (line && !out.includes(line)) out.push(end(line));
  }
  return out;
}

/** The common-mistake fixes, in the lesson's order, translated when available. */
export function mistakeLines(lesson: Lesson, local?: LessonTranslation): { text: string; local: boolean }[] {
  return lesson.misconceptions.slice(0, MAX_MISTAKES).map((m) => {
    const tr = local?.misconceptions?.[m.id]?.remediation;
    return { text: end(tr ?? m.recap ?? m.remediation), local: !!tr };
  });
}

export function hasReview(lesson: Lesson): boolean {
  return recapPoints(lesson).length >= 2 || lesson.misconceptions.length > 0;
}

/** What VaaNi says at the review step. */
export function reviewText(lesson: Lesson, local?: LessonTranslation): string {
  const recap = recapPoints(lesson, local);
  const mistakes = mistakeLines(lesson, local);
  if (local) {
    const p = LOCAL[local.language];
    const allLocal = mistakes.every((m) => m.local);
    const parts = [p.head];
    if (recap.length) parts.push(p.recap, ...recap.map((r, i) => `${i + 1}. ${r}`));
    if (mistakes.length) parts.push(allLocal ? p.mistakes : p.english, ...mistakes.map((m, i) => `${i + 1}. ${m.text}`));
    parts.push(p.tip);
    return parts.join(" ");
  }
  const parts = ["Recap and common mistakes."];
  if (recap.length) parts.push("Let's go over what you learned.", ...recap.map((r, i) => `${i + 1}. ${r}`));
  if (mistakes.length)
    parts.push(
      `Now, ${mistakes.length === 1 ? "a common mistake" : `${mistakes.length} common mistakes`} to watch out for.`,
      ...mistakes.map((m, i) => `Mistake ${i + 1}. ${m.text}`),
    );
  parts.push("Say next for practice questions, or repeat to hear this again.");
  return parts.join(" ");
}

/** Visible lists for the review card. */
export function reviewView(lesson: Lesson, local?: LessonTranslation) {
  return { recap: recapPoints(lesson, local), mistakes: mistakeLines(lesson, local).map((m) => m.text) };
}
