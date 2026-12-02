import type { Lesson, Question } from "@/lib/lessons/types";
import type { ExplainLang, LessonTranslation } from "@/lib/lessons/schema";

// The whole lesson in Hindi or Gujarati: welcome, questions, hints, feedback,
// mistakes and the end. Grading never changes: answers are still marked
// against the English answer key, and the grader understands Hindi and
// Gujarati words and digits. Only what the student hears is swapped, and
// only where a translation exists; anything missing stays in English.

export interface LocalUi {
  welcome: (topic: string, objectives: string[]) => string;
  quickCheck: string;
  practice: (n: number, of: number) => string;
  question: (n: number, of: number) => string;
  correct: string;
  notQuite: string;
  tryAgain: string;
  hint: string;
  noProblem: string;
  thinkAgain: string;
  noAnswer: string;
  end: (topic: string, correct: number, of: number) => string;
}

export const LOCAL_UI: Record<ExplainLang, LocalUi> = {
  "hi-IN": {
    welcome: (topic, obj) =>
      `${topic} में आपका स्वागत है। इस पाठ में आप सीखेंगे: ${obj.join("; ")}। शुरू करने के लिए आगे बोलो। आप कभी भी सवाल पूछ सकते हो।`,
    quickCheck: "छोटा सा सवाल।",
    practice: (n, of) => `अभ्यास ${n}, ${of} में से।`,
    question: (n, of) => `प्रश्न ${n}, ${of} में से।`,
    correct: "सही!",
    notQuite: "पूरी तरह सही नहीं।",
    tryAgain: "फिर से कोशिश करो:",
    hint: "संकेत:",
    noProblem: "कोई बात नहीं।",
    thinkAgain: "जो समझाया था, उसके बारे में फिर से सोचो।",
    noAnswer: "मुझे जवाब सुनाई नहीं दिया। फिर से कोशिश करो, या संकेत बोलो।",
    end: (topic, c, of) => `${topic} पूरा हुआ। आपने क्विज़ के ${of} में से ${c} सवाल सही किए।`,
  },
  "gu-IN": {
    welcome: (topic, obj) =>
      `${topic} માં તમારું સ્વાગત છે. આ પાઠમાં તમે શીખશો: ${obj.join("; ")}. શરૂ કરવા માટે આગળ બોલો. તમે ગમે ત્યારે પ્રશ્ન પૂછી શકો છો.`,
    quickCheck: "નાનો પ્રશ્ન.",
    practice: (n, of) => `અભ્યાસ ${n}, ${of} માંથી.`,
    question: (n, of) => `પ્રશ્ન ${n}, ${of} માંથી.`,
    correct: "સાચું!",
    notQuite: "બરાબર નથી.",
    tryAgain: "ફરી પ્રયત્ન કરો:",
    hint: "સંકેત:",
    noProblem: "કોઈ વાંધો નહીં.",
    thinkAgain: "જે સમજાવ્યું હતું, તેના વિશે ફરી વિચારો.",
    noAnswer: "મને જવાબ સંભળાયો નહીં. ફરી પ્રયત્ન કરો, અથવા સંકેત બોલો.",
    end: (topic, c, of) => `${topic} પૂરો થયો. તમે ક્વિઝના ${of} માંથી ${c} પ્રશ્નો સાચા કર્યા.`,
  },
};

/** The question as the student hears it: translated prompt, hints and explanation where available. */
export function localQuestion(q: Question, t?: LessonTranslation): Question {
  const tr = t?.questions?.[q.id];
  if (!tr) return q;
  return {
    ...q,
    prompt: tr.prompt,
    hints: tr.hints?.length ? tr.hints : q.hints,
    explanation: tr.explanation ?? q.explanation,
  };
}

/** The fix for a known mistake, in the student's language when translated. */
export function localRemediation(lesson: Lesson, misconceptionId: string | undefined, t?: LessonTranslation): string | undefined {
  if (!misconceptionId) return undefined;
  return t?.misconceptions?.[misconceptionId]?.remediation ?? lesson.misconceptions.find((m) => m.id === misconceptionId)?.remediation;
}

/** Welcome line: translated topic and objectives when the translation has them. */
export function localWelcome(lesson: Lesson, t: LessonTranslation): string | undefined {
  if (!t.objectives?.length) return undefined;
  return LOCAL_UI[t.language].welcome(t.topic, t.objectives.map((o) => o.replace(/[.।]$/, "")));
}

export interface Coverage {
  sections: boolean;
  questions: number;
  totalQuestions: number;
  mistakes: number;
  totalMistakes: number;
  objectives: boolean;
  /** Everything a student meets on the lesson path is translated. */
  complete: boolean;
}

/** How much of the lesson path a translation covers (authored questions; generated extras stay English). */
export function coverage(lesson: Lesson, t: LessonTranslation): Coverage {
  const qs = [...lesson.checks, ...lesson.practice, ...lesson.quiz];
  const questions = qs.filter((q) => t.questions?.[q.id]).length;
  const mistakes = lesson.misconceptions.filter((m) => t.misconceptions?.[m.id]).length;
  const sections = lesson.sections.every((s) => t.sections[s.id]?.simpler);
  const objectives = (t.objectives?.length ?? 0) === lesson.objectives.length;
  return {
    sections,
    questions,
    totalQuestions: qs.length,
    mistakes,
    totalMistakes: lesson.misconceptions.length,
    objectives,
    complete: sections && objectives && questions === qs.length && mistakes === lesson.misconceptions.length,
  };
}
