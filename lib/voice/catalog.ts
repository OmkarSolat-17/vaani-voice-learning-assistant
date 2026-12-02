// What `npm run voice:record` records: the exact lines the app speaks, built
// with the same functions the pages use, so every clip matches its line.
// Node only (reads lesson files).

import { getLesson, listLessons } from "@/lib/lessons/loader";
import { getTranslation } from "@/lib/lessons/translations";
import type { ExplainLang } from "@/lib/lessons/schema";
import { buildDemo } from "@/lib/demo/script";
import { demoGujarati, DEMO_LESSON } from "@/lib/demo/gujarati";
import { SAMPLE } from "@/lib/demo/sample";
import { sectionTextEn, questionStepText } from "@/lib/learning/stepSpeech";
import { sectionTextLocal, simplerLocal } from "@/lib/learning/explainLang";
import { localWelcome } from "@/lib/learning/localLesson";
import { reviewText } from "@/lib/learning/review";
import { clipKey, lineLang, normalizeSpoken } from "./recorded";

export type Speaker = "vaani" | "asha" | "guide";

export interface Line {
  key: string;
  text: string;
  lang: "en" | "hi" | "gu";
  speaker: Speaker;
  group: string;
}

const line = (text: string, speaker: Speaker, group: string): Line => {
  const t = normalizeSpoken(text);
  return { key: clipKey(t), text: t, lang: lineLang(t), speaker, group };
};

/** The 15-second "Hear VaaNi" sample on the home page. */
export function hearLines(): Line[] {
  return SAMPLE.map((l) => line(l.text, "vaani", "hear"));
}

/** Every spoken line of the 3-minute judge demo (/demo). */
export function demoLines(): Line[] {
  return buildDemo(demoGujarati()).flatMap((m) =>
    m.steps.filter((s) => s.text.trim()).map((s) => line(s.text, s.who, "demo")),
  );
}

/** A lesson: sections, recap, and question prompts, in English and in each full translation. */
export function lessonLines(lessonId: string, langs: ("en" | ExplainLang)[] = ["en", "hi-IN", "gu-IN"]): Line[] {
  const lesson = getLesson(lessonId);
  if (!lesson) throw new Error(`unknown lesson "${lessonId}"`);
  const g = `lesson:${lessonId}`;
  const out: Line[] = [];
  const questions = (t?: Parameters<typeof questionStepText>[4]) => {
    const add = (kind: "check" | "practice" | "quiz", list: typeof lesson.checks) =>
      list.forEach((q, i) => {
        if (t && !t.questions?.[q.id]) return;
        out.push(line(questionStepText(kind, q, kind === "check" ? 1 : i + 1, list.length, t), "vaani", g));
      });
    add("check", lesson.checks);
    add("practice", lesson.practice);
    add("quiz", lesson.quiz);
  };
  for (const lang of langs) {
    if (lang === "en") {
      lesson.sections.forEach((_, i) => out.push(line(sectionTextEn(lesson, i), "vaani", g)));
      out.push(line(reviewText(lesson), "vaani", g));
      questions();
      continue;
    }
    const t = getTranslation(lessonId, lang);
    if (!t) continue;
    const w = localWelcome(lesson, t);
    if (w) out.push(line(w, "vaani", g));
    lesson.sections.forEach((s, i) => {
      out.push(line(sectionTextLocal(lesson, i, t), "vaani", g));
      const simple = simplerLocal(lesson, s.id, t);
      if (simple) out.push(line(simple, "vaani", g));
    });
    out.push(line(reviewText(lesson, t), "vaani", g));
    questions(t);
  }
  return out;
}

/** Default targets: what a judge and Asha meet first, well inside the 25 MB budget. */
export const DEFAULT_TARGETS = ["hear", "demo", `lesson:${DEMO_LESSON}`];

/** "hear", "demo", "lesson:<id>" or "lessons" (all) -> lines, without duplicates, in order. */
export function catalog(targets: string[] = DEFAULT_TARGETS): Line[] {
  const all: Line[] = [];
  for (const t of targets) {
    if (t === "hear") all.push(...hearLines());
    else if (t === "demo") all.push(...demoLines());
    else if (t === "lessons") for (const l of listLessons()) all.push(...lessonLines(l.id));
    else if (t.startsWith("lesson:")) all.push(...lessonLines(t.slice(7)));
    else throw new Error(`unknown target "${t}" (use hear, demo, lesson:<id> or lessons)`);
  }
  const seen = new Set<string>();
  return all.filter((l) => (seen.has(l.key) ? false : (seen.add(l.key), true)));
}
