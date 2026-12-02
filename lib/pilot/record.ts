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
