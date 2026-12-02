import type { Lesson } from "@/lib/lessons/types";
import type { ExplainLang, LessonTranslation } from "@/lib/lessons/schema";

// "Hindi mein samjhao": explanations switch language mid-lesson, while
// questions, grading and mastery stay with the English lesson (deterministic).
// Answers can still be spoken in Hindi or Gujarati — the grader understands both.

export type Translations = Partial<Record<ExplainLang, LessonTranslation>>;
export type Explain = "en" | ExplainLang;

/** The explanation language in use: the student's choice, else their speech setting. */
export function effectiveExplain(choice: Explain | null, speechLang: string, tr: Translations): Explain {
  const want = choice ?? (speechLang === "hi-IN" || speechLang === "gu-IN" ? speechLang : "en");
  return want !== "en" && tr[want] ? want : "en";
}

// The few fixed phrases VaaNi adds around translated lesson text.
const PHRASES: Record<
  ExplainLang,
  { part: (n: number, of: number) => string; tip: string; example: string; worked: string; step: string; answer: string }
> = {
  "hi-IN": {
    part: (n, of) => `भाग ${n}, ${of} में से`,
    tip: " आगे बढ़ने के लिए आगे बोलो, या कुछ भी पूछो।",
    example: "उदाहरण",
    worked: "हल किया हुआ उदाहरण",
    step: "चरण",
    answer: "उत्तर",
  },
  "gu-IN": {
    part: (n, of) => `ભાગ ${n}, ${of} માંથી`,
    tip: " આગળ વધવા માટે આગળ બોલો, અથવા કંઈ પણ પૂછો.",
    example: "ઉદાહરણ",
    worked: "ઉકેલેલું ઉદાહરણ",
    step: "પગલું",
    answer: "જવાબ",
  },
};

export function sectionTextLocal(lesson: Lesson, index: number, t: LessonTranslation): string {
  const sec = lesson.sections[index];
  const tr = t.sections[sec.id];
  const p = PHRASES[t.language];
  const tip = index === 0 ? p.tip : "";
  const title = /[?!।.]$/.test(tr.title) ? tr.title : `${tr.title}${t.language === "gu-IN" ? "." : "।"}`;
  const w = tr.workedExample;
  const worked = w ? ` ${p.worked}. ${w.problem} ${w.steps.map((st, i) => `${p.step} ${i + 1}. ${st}`).join(" ")} ${p.answer}: ${w.answer}` : "";
  return `${p.part(index + 1, lesson.sections.length)}: ${title} ${tr.narration}${worked}${tip}`;
}

export function simplerLocal(lesson: Lesson, sectionId: string, t: LessonTranslation): string | undefined {
  const tr = t.sections[sectionId];
  if (!tr) return undefined;
  const en = lesson.sections.find((s) => s.id === sectionId);
  return tr.simpler ?? (en ? tr.narration : undefined);
}

export function exampleLocal(sectionId: string, t: LessonTranslation, n: number): string | undefined {
  const ex = t.sections[sectionId]?.examples ?? [];
  if (!ex.length) return undefined;
  return `${PHRASES[t.language].example}: ${ex[n % ex.length]}`;
}

/** What VaaNi says when the student asks for another language. */
export function switchMessage(
  want: Explain,
  tr: Translations,
  opts: { hasVoice: boolean },
): { text: string; switched: boolean } {
  if (want === "en") {
    return { text: "Okay, I'll explain in English again.", switched: true };
  }
  if (!tr[want]) {
    const name = want === "gu-IN" ? "Gujarati" : "Hindi";
    const other = want === "gu-IN" && tr["hi-IN"] ? " Hindi explanations are ready: say Hindi mein samjhao." : "";
    return {
      text: `${name} explanations for this lesson aren't ready yet, so I'll keep explaining in English. You can still say commands and answers in ${name}.${other}`,
      switched: false,
    };
  }
  const name = want === "gu-IN" ? "Gujarati" : "Hindi";
  const warn = opts.hasVoice
    ? ""
    : ` This device has no ${name} voice, so it may sound wrong. You can add ${name} in your phone's text-to-speech settings, or say English mein to switch back.`;
  const text =
    want === "gu-IN"
      ? "સારું, હવેથી ગુજરાતીમાં સમજાવીશ. પ્રશ્નો અંગ્રેજીમાં રહેશે, પણ જવાબ ગુજરાતીમાં પણ બોલી શકો છો. અંગ્રેજી માટે બોલો English mein."
      : "ठीक है, अब से हिंदी में समझाया जाएगा। सवाल अंग्रेज़ी में रहेंगे, पर जवाब हिंदी में भी बोल सकते हो। अंग्रेज़ी के लिए बोलो English mein.";
  return { text: `${text}${warn}`, switched: true };
}
