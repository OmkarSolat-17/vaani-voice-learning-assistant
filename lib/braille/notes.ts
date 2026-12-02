// Lesson notes for a braille embosser or a refreshable braille display: the
// topic, objectives, every section's explanation and examples, and worked
// examples. English uses UEB grade 1 (uncontracted); Hindi and Gujarati use
// Bharati Braille. Output is a .brf file (40 cells x 25 lines per page).
// Drafts: not yet checked by a braille transcriber.

import type { Lesson } from "@/lib/lessons/types";
import type { LessonTranslation } from "@/lib/lessons/schema";
import { brailleDocument, type BrailleDoc, type BrailleLang } from "./braille";

/** Plain-text paragraphs for the notes, in the given language where a translation exists. */
export function lessonNotes(lesson: Lesson, tr?: LessonTranslation): string[] {
  const out: string[] = [];
  out.push(tr?.topic ?? lesson.topic);
  out.push(`VaaNi lesson notes. ${lesson.subject}, class ${lesson.classLevel}. Draft: teacher review pending.`);
  if (!tr) out.push(`You will learn to: ${lesson.objectives.map((o) => o.replace(/\.$/, "")).join("; ")}.`);
  lesson.sections.forEach((s, i) => {
    const t = tr?.sections[s.id];
    out.push(`${i + 1}. ${t?.title ?? s.title}`);
    out.push(t?.narration ?? s.narration);
    const examples = t?.examples.length ? t.examples : s.examples;
    for (const e of examples) out.push(`- ${e}`);
    if (!tr && s.workedExample) {
      const w = s.workedExample;
      out.push(`Worked example: ${w.problem}`);
      w.steps.forEach((x, j) => out.push(`Step ${j + 1}: ${x}`));
      out.push(`Answer: ${w.answer}`);
    }
  });
  return out;
}

export function lessonBraille(lesson: Lesson, lang: BrailleLang = "en", tr?: LessonTranslation): BrailleDoc {
  return brailleDocument(lessonNotes(lesson, lang === "en" ? undefined : tr), lang);
}
