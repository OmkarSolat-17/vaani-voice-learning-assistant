import type { ExamResult } from "@/lib/exam/exam";

// Anonymised study log for a supervised pilot (docs/PILOT.md).
//
// OFF by default. A researcher turns it on, on one device, with a participant
// code such as "P03" (never a name). It records WHAT happened, never what was
// said: no transcripts, no answer text, no tutor questions, no recordings, no
// device id. Everything stays in this browser until the researcher saves the
// file; "Delete study log" removes it.

export const PILOT_KEY = "vaani.pilot.v1";
export const MAX_EVENTS = 3000;

export type StartMode = "fresh" | "resume" | "revise" | "warmup";
export type AnswerStep = "check" | "practice" | "quiz";

export type PilotEvent =
  | { type: "open"; at: string; lesson: string }
  | { type: "start"; at: string; lesson: string; mode: StartMode; msFromOpen: number }
  | { type: "warmup-done"; at: string; lesson: string; correct: number; total: number }
  | {
      type: "answer";
      at: string;
      lesson: string;
      step: AnswerStep;
      correct: boolean;
      misconception?: string;
      source: "voice" | "typed";
      hintUsed: boolean;
    }
  | { type: "confirm"; at: string; lesson: string; outcome: "yes" | "no" | "other" }
  | { type: "command"; at: string; lesson: string; command: string }
  | { type: "complete"; at: string; lesson: string; quizCorrect: number; quizTotal: number; mastered: number; concepts: number };

export type PilotEventInput = PilotEvent extends infer E ? (E extends PilotEvent ? Omit<E, "at"> : never) : never;

export interface PilotState {
  enabled: boolean;
  code: string;
  events: PilotEvent[];
}

const EMPTY: PilotState = { enabled: false, code: "", events: [] };

/** Participant codes are short and carry no personal information: P03, S12, BPA07. */
export function validCode(code: string): boolean {
  return /^[A-Z]{1,4}\d{1,3}$/.test(code.trim().toUpperCase());
}

export const normaliseCode = (code: string) => code.trim().toUpperCase();

type Store = Pick<Storage, "getItem" | "setItem" | "removeItem">;
const ls = (): Store | undefined => {
  try {
    return globalThis.localStorage;
  } catch {
    return undefined;
  }
};

export function loadPilot(storage: Pick<Storage, "getItem"> | undefined = ls()): PilotState {
  try {
    const raw = storage?.getItem(PILOT_KEY);
    if (!raw) return { ...EMPTY, events: [] };
    const v = JSON.parse(raw) as Partial<PilotState>;
    return {
      enabled: v.enabled === true && typeof v.code === "string" && validCode(v.code),
      code: typeof v.code === "string" ? v.code : "",
      events: Array.isArray(v.events) ? v.events.filter((e) => e && typeof e.type === "string" && typeof e.at === "string") : [],
    };
  } catch {
    return { ...EMPTY, events: [] };
  }
}

function save(st: PilotState, storage: Store | undefined): void {
  try {
    storage?.setItem(PILOT_KEY, JSON.stringify(st));
  } catch {
    /* storage full or blocked: the study log is best effort */
  }
}

/** Turn logging on for a participant. Returns false (and changes nothing) for a bad code. */
export function startPilot(code: string, storage: Store | undefined = ls()): boolean {
  if (!validCode(code)) return false;
  const st = loadPilot(storage);
  const c = normaliseCode(code);
  // A new participant on the same device starts a clean log.
  save({ enabled: true, code: c, events: st.code === c ? st.events : [] }, storage);
  return true;
}

export function stopPilot(storage: Store | undefined = ls()): void {
  save({ ...loadPilot(storage), enabled: false }, storage);
}

export function deletePilot(storage: Store | undefined = ls()): void {
  try {
    storage?.removeItem(PILOT_KEY);
  } catch {
    /* nothing to delete */
  }
}

/** Append one event if logging is on. A no-op otherwise, so callers never check. */
export function logPilot(e: PilotEventInput, now: Date = new Date(), storage: Store | undefined = ls()): void {
  const st = loadPilot(storage);
  if (!st.enabled) return;
  const events = [...st.events, { ...e, at: now.toISOString() } as PilotEvent].slice(-MAX_EVENTS);
  save({ ...st, events }, storage);
}

export const pilotOn = (storage: Pick<Storage, "getItem"> | undefined = ls()) => loadPilot(storage).enabled;

// ---------- summary: the Section 4 metrics the app can measure ----------

/** Commands that show a student needed help with the content (not navigation). */
export const HELP_COMMANDS = ["repeat", "simplify", "example", "hint", "help", "basics", "question", "readQuestion", "spell", "more"];

export interface LessonSummary {
  lesson: string;
  starts: number;
  completed: boolean;
  /** Warm-up (start-of-lesson test) and end quiz, as percentages, when both were taken. */
  warmupPercent: number | null;
  quizPercent: number | null;
  answers: number;
  correct: number;
  helpCommands: number;
}

export interface PilotSummary {
  code: string;
  from: string | null;
  to: string | null;
  lessonsStarted: number;
  lessonsCompleted: number;
  /** Median seconds from opening a lesson page to the lesson continuing, over resumes. */
  medianResumeSeconds: number | null;
  resumes: number;
  answers: { total: number; voice: number; typed: number; correct: number; hintUsed: number; misconceptions: number };
  /** Voice answers VaaNi asked to confirm ("I heard 2.5. Is that right?") and how they ended. */
  confirmations: { asked: number; yes: number; no: number; other: number };
  commands: Record<string, number>;
  helpCommands: number;
  lessons: LessonSummary[];
}

const pct = (a: number, b: number) => (b > 0 ? Math.round((a / b) * 100) : null);

function median(xs: number[]): number | null {
  if (!xs.length) return null;
  const s = [...xs].sort((a, b) => a - b);
  const m = Math.floor(s.length / 2);
  return s.length % 2 ? s[m] : (s[m - 1] + s[m]) / 2;
}

export function summarisePilot(st: Pick<PilotState, "code" | "events">): PilotSummary {
  const ev = st.events;
  const by = <T extends PilotEvent["type"]>(t: T) => ev.filter((e): e is Extract<PilotEvent, { type: T }> => e.type === t);
  const starts = by("start");
  const answers = by("answer");
  const confirms = by("confirm");
  const commands = by("command");
  const completes = by("complete");
  const warmups = by("warmup-done");

  const commandCounts: Record<string, number> = {};
  for (const c of commands) commandCounts[c.command] = (commandCounts[c.command] ?? 0) + 1;
  const isHelp = (c: string) => HELP_COMMANDS.includes(c);

  const lessonIds = [...new Set(ev.filter((e) => e.type !== "open").map((e) => e.lesson))];
  const lessons = lessonIds.map((id): LessonSummary => {
    const done = completes.filter((c) => c.lesson === id).at(-1);
    // The warm-up that came last before the lesson was completed.
    const warm = done ? warmups.filter((w) => w.lesson === id && w.at <= done.at).at(-1) : undefined;
    const a = answers.filter((x) => x.lesson === id);
    return {
      lesson: id,
      starts: starts.filter((s) => s.lesson === id).length,
      completed: !!done,
      warmupPercent: warm && done ? pct(warm.correct, warm.total) : null,
      quizPercent: done ? pct(done.quizCorrect, done.quizTotal) : null,
      answers: a.length,
      correct: a.filter((x) => x.correct).length,
      helpCommands: commands.filter((c) => c.lesson === id && isHelp(c.command)).length,
    };
  });

  const resumeTimes = starts.filter((s) => s.mode === "resume").map((s) => s.msFromOpen / 1000);
  const asked = confirms.length;
  return {
    code: st.code,
    from: ev[0]?.at ?? null,
    to: ev.at(-1)?.at ?? null,
    lessonsStarted: new Set(starts.map((s) => s.lesson)).size,
    lessonsCompleted: new Set(completes.map((c) => c.lesson)).size,
    medianResumeSeconds: median(resumeTimes),
    resumes: resumeTimes.length,
    answers: {
      total: answers.length,
      voice: answers.filter((a) => a.source === "voice").length,
      typed: answers.filter((a) => a.source === "typed").length,
      correct: answers.filter((a) => a.correct).length,
      hintUsed: answers.filter((a) => a.hintUsed).length,
      misconceptions: answers.filter((a) => a.misconception).length,
    },
    confirmations: {
      asked,
      yes: confirms.filter((c) => c.outcome === "yes").length,
      no: confirms.filter((c) => c.outcome === "no").length,
      other: confirms.filter((c) => c.outcome === "other").length,
    },
    commands: commandCounts,
    helpCommands: commands.filter((c) => isHelp(c.command)).length,
    lessons,
  };
}

/** Plain-language lines for the researcher, also read by a screen reader. */
export function summaryLines(s: PilotSummary): string[] {
  const out = [
    `Participant ${s.code}: ${s.lessonsStarted} ${s.lessonsStarted === 1 ? "lesson" : "lessons"} started, ${s.lessonsCompleted} finished.`,
    `${s.answers.total} answers (${s.answers.voice} by voice, ${s.answers.typed} typed), ${s.answers.correct} correct.`,
    `VaaNi asked to confirm ${s.confirmations.asked} voice ${s.confirmations.asked === 1 ? "answer" : "answers"}: ${s.confirmations.no} ${s.confirmations.no === 1 ? "was" : "were"} misheard (the student said no).`,
    `${s.helpCommands} requests for help (repeat, simpler, example, hint, questions).`,
  ];
  if (s.medianResumeSeconds !== null)
    out.push(`Resuming a lesson took ${s.medianResumeSeconds.toFixed(1)} seconds (median of ${s.resumes}), from opening the page.`);
  for (const l of s.lessons)
    if (l.warmupPercent !== null && l.quizPercent !== null)
      out.push(`${l.lesson}: warm-up ${l.warmupPercent} percent, end quiz ${l.quizPercent} percent.`);
  return out;
}

export interface PilotExport {
  kind: "vaani-pilot-log";
  version: 1;
  code: string;
  exportedAt: string;
  note: string;
  summary: PilotSummary;
  /** Exam practice scores only (no answers). */
  exams: { date: string; lessonIds: string[]; score: number; total: number; minutesUsed: number; timeMode: string; repeats: number }[];
  events: PilotEvent[];
}

export function buildPilotExport(st: PilotState, exams: ExamResult[], now: string): PilotExport {
  return {
    kind: "vaani-pilot-log",
    version: 1,
    code: st.code,
    exportedAt: now,
    note: "Anonymised VaaNi study log: participant code only, no names, transcripts, answers or recordings. Observer notes are kept separately on the observation sheet.",
    summary: summarisePilot(st),
    exams: exams.map((e) => ({
      date: e.date,
      lessonIds: e.lessonIds,
      score: e.score,
      total: e.total,
      minutesUsed: e.minutesUsed,
      timeMode: e.timeMode,
      repeats: e.repeats,
    })),
    events: st.events,
  };
}

export const pilotFileName = (code: string, date: string) => `vaani-pilot-${normaliseCode(code).toLowerCase()}-${date.slice(0, 10)}.json`;

/** One CSV row per participant for the study spreadsheet, from several exports. */
export function pilotCsv(exports: PilotExport[]): string {
  const head = [
    "participant",
    "from",
    "to",
    "lessons_started",
    "lessons_finished",
    "answers",
    "voice_answers",
    "correct",
    "confirmations_asked",
    "misheard_caught",
    "help_requests",
    "median_resume_seconds",
  ];
  const rows = exports.map((x) => {
    const s = x.summary;
    return [
      s.code,
      s.from ?? "",
      s.to ?? "",
      s.lessonsStarted,
      s.lessonsCompleted,
      s.answers.total,
      s.answers.voice,
      s.answers.correct,
      s.confirmations.asked,
      s.confirmations.no,
      s.helpCommands,
      s.medianResumeSeconds ?? "",
    ].join(",");
  });
  return [head.join(","), ...rows].join("\n") + "\n";
}
