import type { LessonV2 } from "@/lib/lessons/schema";

// "Write for the ear": checks every piece of lesson text a student will HEAR.
// Speech voices misread symbols (3/4 -> "March 4th", % -> silence, ₹ -> "rupee
// sign"), sight words ("as shown below") mean nothing to a blind student, and
// long sentences are hard to hold in memory. Errors block a lesson; warnings
// are for the author to judge.

export type Severity = "error" | "warning";

export interface EarIssue {
  severity: Severity;
  rule: string;
  /** Where in the lesson, e.g. "sections[2].narration". */
  path: string;
  excerpt: string;
  message: string;
}

export interface SpokenText {
  path: string;
  text: string;
}

/** Every student-facing string that is spoken aloud. */
export function spokenTexts(l: LessonV2): SpokenText[] {
  const out: SpokenText[] = [];
  const add = (path: string, text: string | undefined) => text && out.push({ path, text });
  l.objectives.forEach((t, i) => add(`objectives[${i}]`, t));
  l.concepts.forEach((c, i) => add(`concepts[${i}].title`, c.title));
  l.sections.forEach((s, i) => {
    const p = `sections[${i}]`;
    add(`${p}.title`, s.title);
    add(`${p}.narration`, s.narration);
    add(`${p}.simpler`, s.simpler);
    s.examples.forEach((e, j) => add(`${p}.examples[${j}]`, e));
    if (s.workedExample) {
      add(`${p}.workedExample.problem`, s.workedExample.problem);
      s.workedExample.steps.forEach((t, j) => add(`${p}.workedExample.steps[${j}]`, t));
      add(`${p}.workedExample.answer`, s.workedExample.answer);
    }
  });
  l.misconceptions.forEach((m, i) => add(`misconceptions[${i}].remediation`, m.remediation));
  l.faq.forEach((f, i) => add(`faq[${i}].answer`, f.answer));
  (["checks", "practice", "quiz"] as const).forEach((g) =>
    l[g].forEach((q, i) => {
      add(`${g}[${i}].prompt`, q.prompt);
      q.hints.forEach((h, j) => add(`${g}[${i}].hints[${j}]`, h));
      add(`${g}[${i}].explanation`, q.explanation);
    }),
  );
  return out;
}

interface Rule {
  rule: string;
  severity: Severity;
  re: RegExp;
  message: string;
}

const RULES: Rule[] = [
  { rule: "fraction-symbol", severity: "error", re: /\d\s*\/\s*\d/, message: 'Say "3 over 4" or "three quarters": voices read 3/4 as a date.' },
  { rule: "ratio-symbol", severity: "error", re: /\d\s*:\s*\d/, message: 'Say "3 to 2": voices read 3:2 as a time.' },
  { rule: "percent-symbol", severity: "error", re: /%/, message: 'Write "percent": some voices skip the % sign.' },
  { rule: "rupee-symbol", severity: "error", re: /₹|\bRs\.?\s*\d/, message: 'Write "300 rupees": voices say "rupee sign" or "R S".' },
  { rule: "math-symbol", severity: "error", re: /[×÷=<>^√≤≥≠±·]|\d\s*[*+]\s*\d/, message: 'Write the words: "times", "divided by", "equals", "is less than", "plus", "squared".' },
  { rule: "superscript", severity: "error", re: /[²³¹⁰⁴-⁹]/, message: 'Write "squared" or "cubed": many voices skip superscripts.' },
  { rule: "minus-sign", severity: "error", re: /(^|[\s(])[-−–]\s?\d/, message: 'Write "minus 3" (or "negative 3"): voices read "-3" as "dash 3" or drop the sign.' },
  { rule: "bare-decimal", severity: "error", re: /(^|\s)\.\d/, message: 'Write "0.5": ".5" is often read as "dot 5" or "5".' },
  { rule: "sight-word", severity: "warning", re: /\b(look at|as shown|shown (?:below|above)|see the|(?:in|on) the (?:figure|diagram|picture|graph|table)|(?:figure|table|diagram) (?:below|above)|highlighted|in (?:red|blue|green|bold))\b/i, message: "A blind student cannot see it: describe it in words instead." },
  { rule: "parentheses", severity: "warning", re: /\(/, message: "Brackets are not heard: make it a separate short sentence." },
  { rule: "abbreviation", severity: "warning", re: /\b(e\.g\.|i\.e\.|etc\.|approx\.|fig\.)/i, message: 'Write it out: "for example", "that is", "and so on".' },
  { rule: "one-plural", severity: "warning", re: /\b1 (?!is\b|was\b|has\b|and\b|or\b|of\b|to\b|over\b|out\b|more\b|less\b|whole\b|in\b|percent\b|equals\b|minus\b|plus\b|times\b|is\b)[a-z]+s\b/i, message: 'Check the grammar: "1 mango", not "1 mangoes".' },
];

export const MAX_SENTENCE_WORDS = 25;
export const MAX_NARRATION_WORDS = 110;

const words = (s: string) => s.split(/\s+/).filter(Boolean).length;

function excerpt(text: string, index: number): string {
  const start = Math.max(0, index - 20);
  return (start > 0 ? "…" : "") + text.slice(start, index + 30).trim() + (index + 30 < text.length ? "…" : "");
}

/** Split into sentences without breaking decimals like 0.25. */
export function sentences(text: string): string[] {
  return text
    .split(/(?<=[.!?])\s+(?=[A-Z0-9"“])/)
    .map((s) => s.trim())
    .filter(Boolean);
}

export function lintText(text: string, path: string): EarIssue[] {
  const out: EarIssue[] = [];
  for (const r of RULES) {
    const m = r.re.exec(text);
    if (m) out.push({ severity: r.severity, rule: r.rule, path, excerpt: excerpt(text, m.index), message: r.message });
  }
  for (const s of sentences(text)) {
    const n = words(s);
    if (n > MAX_SENTENCE_WORDS)
      out.push({
        severity: "warning",
        rule: "long-sentence",
        path,
        excerpt: s.length > 80 ? `${s.slice(0, 77)}…` : s,
        message: `${n} words in one sentence (keep under ${MAX_SENTENCE_WORDS}): split it so it can be held in memory.`,
      });
  }
  return out;
}

export function lintLesson(l: LessonV2): EarIssue[] {
  const out = spokenTexts(l).flatMap((t) => lintText(t.text, t.path));
  l.sections.forEach((s, i) => {
    const n = words(s.narration);
    if (n > MAX_NARRATION_WORDS)
      out.push({
        severity: "warning",
        rule: "long-section",
        path: `sections[${i}].narration`,
        excerpt: s.title,
        message: `${n} words (about ${Math.round(listeningSeconds(s.narration))} seconds): consider splitting the section.`,
      });
    if (!s.simpler)
      out.push({ severity: "warning", rule: "no-simpler", path: `sections[${i}]`, excerpt: s.title, message: 'No "simpler" re-telling: "simplify" will repeat the narration.' });
  });
  return out;
}

/** Listening time at a normal speech rate (about 150 words a minute at rate 1). */
export function listeningSeconds(text: string, wordsPerMinute = 150): number {
  return (words(text) / wordsPerMinute) * 60;
}

export function lessonListeningMinutes(l: LessonV2): number {
  const secs = l.sections.reduce((t, s) => t + listeningSeconds(s.narration), 0);
  return Math.round((secs / 60) * 10) / 10;
}
