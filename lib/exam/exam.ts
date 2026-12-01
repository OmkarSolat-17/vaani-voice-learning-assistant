import type { Lesson, Misconception, Question } from "@/lib/lessons/types";
import { evaluateAnswer } from "@/lib/quiz/evaluate";
import { generateQuestion, seededRng } from "@/lib/practice/generators";
import { parseConfirmation } from "@/lib/tutor/commands";

// Exam practice mode (Phase 7.4): a spoken paper under exam conditions,
// modelled on how a blind student sits a board exam with a reader and a scribe.
//
// - The paper is read aloud; the student can ask for any question again, and
//   every repeat is counted (a real reader would also note it).
// - Answers are read back before they are written down, as a scribe must.
//   A spoken answer is saved only after the student confirms it.
// - No hints and no marking until the paper is handed in.
// - Compensatory time: at least 20 minutes per hour, pro rata for shorter
//   papers, rounded up to 5 minutes (as used for candidates with a disability).
//
// This module is pure (no timers, no storage) so every rule is unit-tested.

export const MINUTES_PER_QUESTION = 1.5;
export type TimeMode = "standard" | "extra" | "untimed";

export interface ExamQuestion {
  lessonId: string;
  topic: string;
  question: Question;
}

export interface ExamPaper {
  id: string;
  createdAt: string;
  lessonIds: string[];
  questions: ExamQuestion[];
  /** null = untimed. */
  minutes: number | null;
  timeMode: TimeMode;
}

/** Compensatory time: 20 minutes per hour, pro rata, at least 5, in steps of 5. */
export function compensatoryMinutes(baseMinutes: number): number {
  return Math.max(5, Math.ceil(((baseMinutes * 20) / 60) / 5) * 5);
}

export function paperMinutes(count: number, mode: TimeMode): number | null {
  if (mode === "untimed") return null;
  const base = Math.ceil(count * MINUTES_PER_QUESTION);
  return mode === "extra" ? base + compensatoryMinutes(base) : base;
}

/**
 * A fresh paper: questions spread evenly over the chosen lessons' concepts,
 * with new numbers each time (generators), so a paper cannot be memorised.
 * Falls back to the lesson's own quiz questions for concepts with no generator.
 */
export function buildPaper(
  lessons: Lesson[],
  opts: { count: number; seed: number; timeMode: TimeMode; now?: string },
): ExamPaper {
  const r = seededRng(opts.seed);
  const slots = lessons.flatMap((l) => l.concepts.map((c) => ({ lesson: l, conceptId: c.id })));
  // shuffle the concept order so every paper starts somewhere different
  for (let i = slots.length - 1; i > 0; i--) {
    const j = Math.floor(r.next() * (i + 1));
    [slots[i], slots[j]] = [slots[j], slots[i]];
  }
  const questions: ExamQuestion[] = [];
  const seen = new Set<string>();
  for (let k = 0; questions.length < opts.count && k < opts.count * 6 && slots.length; k++) {
    const { lesson, conceptId } = slots[k % slots.length];
    const seed = (opts.seed + k * 7919) % 2 ** 31;
    const q =
      generateQuestion(lesson.id, conceptId, seed) ??
      [...lesson.quiz, ...lesson.practice].find((x) => x.conceptId === conceptId && !seen.has(x.id)) ??
      null;
    if (!q || seen.has(q.prompt)) continue;
    seen.add(q.prompt);
    seen.add(q.id);
    questions.push({ lessonId: lesson.id, topic: lesson.topic, question: q });
  }
  return {
    id: `exam-${opts.seed}`,
    createdAt: opts.now ?? new Date().toISOString(),
    lessonIds: lessons.map((l) => l.id),
    questions,
    minutes: paperMinutes(questions.length, opts.timeMode),
    timeMode: opts.timeMode,
  };
}

// ---------- the exam conversation ----------

export interface ExamState {
  paper: ExamPaper;
  index: number;
  answers: (string | null)[];
  /** Times each question was read again (after the first reading). */
  repeats: number[];
  /** A spoken answer waiting to be confirmed. */
  pending: string | null;
  /** "finish" was said once; say it again to hand in. */
  confirmingFinish: boolean;
  startedMs: number;
  finished: boolean;
  /** Time warnings already given, in minutes left. */
  warned: number[];
}

export interface ExamTurn {
  state: ExamState;
  say: string;
  /** Hand the paper in now. */
  finish?: boolean;
}

export function startExam(paper: ExamPaper, nowMs: number): ExamState {
  const n = paper.questions.length;
  return {
    paper,
    index: 0,
    answers: Array(n).fill(null),
    repeats: Array(n).fill(0),
    pending: null,
    confirmingFinish: false,
    startedMs: nowMs,
    finished: false,
    warned: [],
  };
}

export function msLeft(st: ExamState, nowMs: number): number | null {
  return st.paper.minutes === null ? null : Math.max(0, st.startedMs + st.paper.minutes * 60_000 - nowMs);
}

export function minutesInWords(ms: number): string {
  const min = Math.ceil(ms / 60_000);
  if (ms < 60_000) return `less than 1 minute`;
  return min === 1 ? "1 minute" : `${min} minutes`;
}

export function introText(p: ExamPaper): string {
  const n = p.questions.length;
  const time =
    p.minutes === null
      ? "There is no time limit."
      : `You have ${p.minutes} minutes${p.timeMode === "extra" ? `, including ${compensatoryMinutes(Math.ceil(n * MINUTES_PER_QUESTION))} minutes of extra time` : ""}.`;
  return (
    `Exam practice. ${n} questions, 1 mark each. ${time} ` +
    `I will read each question. Say your answer, and I will read it back before I write it down. ` +
    `Say read again at any time, next, previous, go to question 3, time left, or finish exam. There are no hints in the exam.`
  );
}

export function questionText(st: ExamState, i: number, again = false): string {
  const q = st.paper.questions[i];
  const saved = st.answers[i];
  return (
    `Question ${i + 1} of ${st.paper.questions.length}${again ? ", again" : ""}. ${q.question.prompt}` +
    (saved !== null && !again ? ` Your saved answer is ${saved}. Say a new answer to change it, or say next.` : "")
  );
}

const unanswered = (st: ExamState) => st.answers.flatMap((a, i) => (a === null ? [i + 1] : []));

function list(nums: number[]): string {
  if (nums.length <= 1) return nums.join("");
  return `${nums.slice(0, -1).join(", ")} and ${nums[nums.length - 1]}`;
}

export function statusText(st: ExamState, nowMs: number): string {
  const left = msLeft(st, nowMs);
  const missing = unanswered(st);
  return (
    `${st.answers.length - missing.length} of ${st.answers.length} answered.` +
    (missing.length ? ` Not answered: ${list(missing)}.` : "") +
    (left === null ? "" : ` Time left: ${minutesInWords(left)}.`)
  );
}

type ExamCommand =
  | { kind: "again" | "next" | "previous" | "time" | "status" | "finish" | "help" | "hint" | "skip" | "stop" }
  | { kind: "goto"; n: number }
  | { kind: "answer"; text: string };

const WORD_NUM: Record<string, number> = {
  one: 1, two: 2, three: 3, four: 4, five: 5, six: 6, seven: 7, eight: 8, nine: 9, ten: 10,
  eleven: 11, twelve: 12, thirteen: 13, fourteen: 14, fifteen: 15, sixteen: 16, seventeen: 17, eighteen: 18, nineteen: 19, twenty: 20,
};

export function parseExamCommand(input: string): ExamCommand {
  const t = input.toLowerCase().replace(/[.!?,]/g, " ").replace(/\s+/g, " ").trim();
  const go = /^(?:go to|goto|jump to|open)?\s*question (?:number )?(\d+|[a-z]+)$/.exec(t);
  if (go) {
    const n = /^\d+$/.test(go[1]) ? Number(go[1]) : WORD_NUM[go[1]];
    if (n) return { kind: "goto", n };
  }
  if (/^(read (it |the question |that )?again|repeat( the question| that| it)?|say (it|that) again|again|phir se( padho)?|dobara)$/.test(t)) return { kind: "again" };
  if (/^(next|next question|aage|agla)$/.test(t)) return { kind: "next" };
  if (/^(previous|previous question|back|go back|pichla|peeche)$/.test(t)) return { kind: "previous" };
  if (/^(time|time left|how much time( is left| left| do i have)?|kitna samay)$/.test(t)) return { kind: "time" };
  if (/^(status|review|which (questions )?(are )?(left|unanswered|not answered)|what is left)$/.test(t)) return { kind: "status" };
  if (/^(finish|finish (the )?(exam|paper|test)|hand in|submit (the )?(exam|paper|test)|i am done|i'm done|end (the )?(exam|test))$/.test(t)) return { kind: "finish" };
  if (/^(help|what can i say)$/.test(t)) return { kind: "help" };
  if (/^(hint|give me a hint|clue)$/.test(t)) return { kind: "hint" };
  if (/^(skip|skip (it|this|this question)|pass|leave it|i don'?t know)$/.test(t)) return { kind: "skip" };
  if (/^(stop|quiet|pause|be quiet)$/.test(t)) return { kind: "stop" };
  return { kind: "answer", text: input.trim() };
}

function moveTo(st: ExamState, i: number, prefix = ""): ExamTurn {
  const next = { ...st, index: i, pending: null, confirmingFinish: false };
  return { state: next, say: `${prefix}${questionText(next, i)}` };
}

function nextIndex(st: ExamState): number | null {
  const n = st.answers.length;
  for (let k = 1; k <= n; k++) {
    const i = (st.index + k) % n;
    if (st.answers[i] === null) return i;
  }
  return null;
}

function saveAnswer(st: ExamState, text: string, how: string): ExamTurn {
  const answers = st.answers.slice();
  answers[st.index] = text;
  const saved = { ...st, answers, pending: null, confirmingFinish: false };
  const ni = nextIndex(saved);
  if (ni === null)
    return {
      state: saved,
      say: `${how} Saved for question ${st.index + 1}. All questions are answered. Say finish exam to hand in, or go to a question to check it.`,
    };
  return moveTo(saved, ni, `${how} Saved for question ${st.index + 1}. `);
}

/**
 * One turn of the exam. `source` matters for read-back: a spoken answer is
 * read back and needs "yes"; a typed answer is saved and read back at once
 * (the student typed it themselves; their screen reader echoes it too).
 */
export function examTurn(st: ExamState, input: string, source: "voice" | "typed"): ExamTurn {
  if (st.finished) return { state: st, say: "The exam is over. Your results are below." };
  const text = input.trim();
  if (!text) return { state: st, say: "I didn't catch that. Say your answer, or say read again." };

  if (st.pending !== null) {
    const yn = parseConfirmation(text);
    if (yn === "yes") return saveAnswer(st, st.pending, "");
    if (yn === "no") return { state: { ...st, pending: null }, say: "Okay, not saved. Say your answer again." };
  }

  const cmd = parseExamCommand(text);
  if (cmd.kind !== "finish" && st.confirmingFinish) st = { ...st, confirmingFinish: false };
  const n = st.paper.questions.length;
  switch (cmd.kind) {
    case "again": {
      const repeats = st.repeats.slice();
      repeats[st.index] += 1;
      const s = { ...st, repeats };
      return { state: s, say: questionText(s, st.index, true) };
    }
    case "next":
      return st.index + 1 < n ? moveTo(st, st.index + 1) : { state: st, say: `This is the last question. ${statusText(st, Date.now())}` };
    case "previous":
      return st.index > 0 ? moveTo(st, st.index - 1) : { state: st, say: "This is the first question." };
    case "goto":
      return cmd.n >= 1 && cmd.n <= n ? moveTo(st, cmd.n - 1) : { state: st, say: `There are ${n} questions. Say a number from 1 to ${n}.` };
    case "skip": {
      const ni = nextIndex(st);
      return ni === null || ni === st.index
        ? { state: st, say: "This is the only question left. Answer it, or say finish exam." }
        : moveTo(st, ni, `Left question ${st.index + 1} for later. `);
    }
    case "time":
    case "status":
      return { state: st, say: statusText(st, Date.now()) };
    case "hint":
      return { state: st, say: "There are no hints in the exam, just like a board exam. Say read again to hear the question, or skip it for now." };
    case "help":
      return {
        state: st,
        say: "Say your answer. Or say read again, next, previous, go to question 3, skip, time left, or finish exam.",
      };
    case "stop":
      return { state: st, say: "" };
    case "finish": {
      const missing = unanswered(st);
      if (!st.confirmingFinish && missing.length > 0)
        return {
          state: { ...st, confirmingFinish: true, pending: null },
          say: `${missing.length === 1 ? "Question" : "Questions"} ${list(missing)} ${missing.length === 1 ? "is" : "are"} not answered. Say finish exam again to hand in now, or say go to question ${missing[0]}.`,
        };
      return { state: { ...st, finished: true, pending: null }, say: "Paper handed in.", finish: true };
    }
    case "answer":
      if (source === "typed") return saveAnswer(st, cmd.text, `You wrote ${cmd.text}.`);
      return { state: { ...st, pending: cmd.text }, say: `I will write: ${cmd.text}. Is that right? Say yes, or say your answer again.` };
  }
}

/** Time warnings (half time, 5 minutes, 1 minute) and the end of time. */
export function examTick(st: ExamState, nowMs: number): ExamTurn | null {
  const left = msLeft(st, nowMs);
  if (left === null || st.finished) return null;
  if (left === 0) return { state: { ...st, finished: true, pending: null }, say: "Time is up. The paper is handed in.", finish: true };
  const total = st.paper.minutes! * 60_000;
  // smallest first, so a late tick says "1 minute left", not "5 minutes left"
  const marks = [1, 5, Math.round(st.paper.minutes! / 2)].filter((m, i, a) => m * 60_000 < total && a.indexOf(m) === i).sort((x, y) => x - y);
  for (const m of marks) {
    if (left <= m * 60_000 && !st.warned.includes(m)) {
      const warned = [...st.warned, ...marks.filter((x) => x >= m)];
      const extra = st.pending !== null ? " Your last answer is not saved yet: say yes to save it." : "";
      return { state: { ...st, warned }, say: `${m === 1 ? "1 minute" : `${m} minutes`} left.${extra}` };
    }
  }
  return null;
}

// ---------- marking ----------

export interface MarkedQuestion {
  n: number;
  lessonId: string;
  conceptId: string;
  topic: string;
  prompt: string;
  given: string | null;
  expected: string;
  correct: boolean;
  repeats: number;
  explanation: string;
  misconceptionId?: string;
  remediation?: string;
}

export interface ExamResult {
  paperId: string;
  date: string;
  lessonIds: string[];
  score: number;
  total: number;
  minutesUsed: number;
  minutesAllowed: number | null;
  timeMode: TimeMode;
  repeats: number;
  questions: MarkedQuestion[];
}

export function markExam(st: ExamState, misconceptions: Record<string, Misconception[]>, nowMs: number): ExamResult {
  const questions = st.paper.questions.map((eq, i): MarkedQuestion => {
    const given = st.answers[i];
    const mis = misconceptions[eq.lessonId] ?? [];
    const r = given === null ? null : evaluateAnswer(eq.question, given, mis);
    return {
      n: i + 1,
      lessonId: eq.lessonId,
      conceptId: eq.question.conceptId,
      topic: eq.topic,
      prompt: eq.question.prompt,
      given,
      expected: eq.question.expected,
      correct: Boolean(r?.correct),
      repeats: st.repeats[i],
      explanation: eq.question.explanation,
      ...(r?.misconceptionId ? { misconceptionId: r.misconceptionId, remediation: mis.find((m) => m.id === r.misconceptionId)?.remediation } : {}),
    };
  });
  const minutesUsed = Math.max(1, Math.round((nowMs - st.startedMs) / 60_000));
  return {
    paperId: st.paper.id,
    date: new Date(nowMs).toISOString(),
    lessonIds: st.paper.lessonIds,
    score: questions.filter((q) => q.correct).length,
    total: questions.length,
    minutesUsed: st.paper.minutes === null ? minutesUsed : Math.min(minutesUsed, st.paper.minutes),
    minutesAllowed: st.paper.minutes,
    timeMode: st.paper.timeMode,
    repeats: st.repeats.reduce((a, b) => a + b, 0),
    questions,
  };
}

/** Spoken summary after handing in. */
export function resultText(r: ExamResult): string {
  const wrong = r.questions.filter((q) => !q.correct).map((q) => q.n);
  const blank = r.questions.filter((q) => q.given === null).length;
  return (
    `You scored ${r.score} out of ${r.total}, in ${r.minutesUsed} ${r.minutesUsed === 1 ? "minute" : "minutes"}.` +
    (r.repeats ? ` You asked for ${r.repeats} ${r.repeats === 1 ? "repeat" : "repeats"}.` : "") +
    (blank ? ` ${blank} not answered.` : "") +
    (wrong.length ? ` Look again at question ${list(wrong)}. Each one is explained below.` : " Every answer is correct. Excellent work!")
  );
}

// ---------- history (local only) ----------

export const EXAM_HISTORY_KEY = "vaani.exams.v1";
export const MAX_HISTORY = 20;

export function loadExamHistory(storage: Pick<Storage, "getItem"> | undefined = globalThis.localStorage): ExamResult[] {
  try {
    const raw = storage?.getItem(EXAM_HISTORY_KEY);
    const v = raw ? JSON.parse(raw) : [];
    return Array.isArray(v) ? v.filter((x) => x && typeof x.score === "number" && Array.isArray(x.questions)) : [];
  } catch {
    return [];
  }
}

export function clearExamHistory(storage: Pick<Storage, "removeItem"> | undefined = globalThis.localStorage): void {
  try {
    storage?.removeItem(EXAM_HISTORY_KEY);
  } catch {
    /* nothing to clear */
  }
}

export function saveExamResult(r: ExamResult, storage: Pick<Storage, "getItem" | "setItem"> | undefined = globalThis.localStorage): void {
  try {
    const all = [r, ...loadExamHistory(storage)].slice(0, MAX_HISTORY);
    storage?.setItem(EXAM_HISTORY_KEY, JSON.stringify(all));
  } catch {
    /* storage full or blocked: the result is still shown */
  }
}
