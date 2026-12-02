import type { Lesson, Section } from "@/lib/lessons/types";
import type { ResponseKind, TutorMode } from "./prompts";
import { termsToEnglish } from "@/lib/i18n/glossary";

// Deterministic, lesson-grounded tutor used when no LLM is configured, the
// provider fails, or the device is offline. It can only say things that are
// written in the lesson, so it can never hallucinate — and when the lesson
// doesn't cover a question it says so honestly.

export interface OfflineAnswer {
  kind: ResponseKind;
  text: string;
  /** Which FAQ / section the answer came from (for transparency + tests). */
  source?: string;
}

const STOP = new Set(
  "a an the is are was were be to of in on for and or but if then so do does did i you we it this that what why how when where which who can could would should will me my your please tell explain about with by as at from into than there their them they he she his her its am not no yes just really very much more most some any".split(
    " ",
  ),
);

/** Lowercase, drop stop-words, crude stemming ("percentages" -> "percentag"). */
export function keywords(text: string): string[] {
  return text
    .toLowerCase()
    .replace(/[^a-z0-9\s]/g, " ")
    .split(/\s+/)
    .filter((w) => w && !STOP.has(w))
    .map((w) => w.replace(/(ing|es|s)$/, ""))
    .filter((w) => w.length > 1);
}

function overlap(query: string[], doc: string[]): number {
  const set = new Set(doc);
  return new Set(query.filter((w) => set.has(w))).size;
}

function sectionsFor(lesson: Lesson, conceptId?: string): Section[] {
  const s = lesson.sections.filter((x) => x.conceptId === conceptId);
  return s.length ? s : lesson.sections.slice(0, 1);
}

function topicsList(lesson: Lesson): string {
  const titles = lesson.concepts.map((c) => c.title.toLowerCase());
  return titles.length > 1 ? `${titles.slice(0, -1).join(", ")} and ${titles.at(-1)}` : titles[0];
}

export function offlineAnswer(
  lesson: Lesson,
  req: { mode: TutorMode; text?: string; conceptId?: string },
): OfflineAnswer {
  const secs = sectionsFor(lesson, req.conceptId);

  if (req.mode === "simplify") {
    const s = secs[0];
    return { kind: "explanation", text: s.simpler ?? s.narration, source: `section:${s.id}` };
  }

  if (req.mode === "example") {
    const s = secs.find((x) => x.workedExample) ?? secs[0];
    if (s.workedExample) {
      const w = s.workedExample;
      return {
        kind: "explanation",
        text: `Here is an example. ${w.problem} ${w.steps.join(" ")} So the answer is ${w.answer}.`,
        source: `worked:${s.id}`,
      };
    }
    if (s.examples.length) return { kind: "explanation", text: `For example: ${s.examples.join(" ")}`, source: `examples:${s.id}` };
    return { kind: "explanation", text: s.simpler ?? s.narration, source: `section:${s.id}` };
  }

  // ask (and talk: the same lesson search; the shortest fitting text, since it is a conversation)
  // Hindi/Gujarati subject words ("प्रतिशत", "ટકા") are mapped to the lesson's English terms.
  const q = keywords(termsToEnglish(req.text ?? ""));
  if (q.length === 0) {
    return {
      kind: "unsupported",
      text: `I didn't catch a question. This lesson covers ${topicsList(lesson)}. You can ask me about any of those.`,
    };
  }

  let best: { score: number; answer: OfflineAnswer } | null = null;
  const consider = (score: number, answer: OfflineAnswer) => {
    if (!best || score > best.score) best = { score, answer };
  };

  for (const f of lesson.faq) {
    const doc = keywords(`${f.question} ${f.keywords.join(" ")}`);
    let score = overlap(q, doc) * 2;
    if (f.conceptId && f.conceptId === req.conceptId) score += 0.5;
    consider(score, { kind: "explanation", text: f.answer, source: `faq:${f.id}` });
  }
  for (const s of lesson.sections) {
    const doc = keywords(`${s.title} ${s.narration} ${s.examples.join(" ")}`);
    let score = overlap(q, doc);
    if (s.conceptId === req.conceptId) score += 0.5;
    consider(score, { kind: "explanation", text: req.mode === "talk" && s.simpler ? s.simpler : s.narration, source: `section:${s.id}` });
  }

  const found = best as { score: number; answer: OfflineAnswer } | null;
  if (found && found.score >= 2) return found.answer;

  return {
    kind: "unsupported",
    text: `I'm not sure that is covered in this lesson, so I don't want to guess. This lesson covers ${topicsList(
      lesson,
    )}. Try asking about one of those, or say give me an example.`,
  };
}
