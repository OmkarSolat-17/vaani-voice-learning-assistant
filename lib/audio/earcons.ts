// Earcons: tiny synthesized sound cues. For a blind student these play the
// role that spinners, colours and check-marks play for sighted users — they
// signal state instantly without words. Generated with Web Audio (no files,
// works offline) and kept short and soft.

export type Earcon =
  | "listenStart"
  | "listenEnd"
  | "correct"
  | "incorrect"
  | "thinking"
  | "complete"
  | "notice"
  | "yourTurn";

type Note = [freq: number, startMs: number, durMs: number];

const PATTERNS: Record<Earcon, { notes: Note[]; type: OscillatorType; gain: number }> = {
  // rising two-note "I'm listening"
  listenStart: { notes: [[523, 0, 90], [784, 90, 120]], type: "sine", gain: 0.18 },
  // falling two-note "got it"
  listenEnd: { notes: [[784, 0, 80], [523, 80, 110]], type: "sine", gain: 0.15 },
  // bright major arpeggio
  correct: { notes: [[523, 0, 90], [659, 90, 90], [784, 180, 160]], type: "triangle", gain: 0.2 },
  // gentle low two-note (never harsh — encouraging, not punishing)
  incorrect: { notes: [[392, 0, 140], [330, 140, 200]], type: "sine", gain: 0.18 },
  thinking: { notes: [[660, 0, 60]], type: "sine", gain: 0.08 },
  complete: {
    notes: [[523, 0, 110], [659, 110, 110], [784, 220, 110], [1047, 330, 280]],
    type: "triangle",
    gain: 0.2,
  },
  notice: { notes: [[880, 0, 70], [880, 120, 70]], type: "sine", gain: 0.12 },
  // soft rising "over to you" after VaaNi finishes asking a question
  yourTurn: { notes: [[440, 0, 70], [587, 80, 120]], type: "sine", gain: 0.12 },
};

/** Spoken guide to every sound, in the order a student meets them. */
export const EARCON_GUIDE: { name: Earcon; meaning: string }[] = [
  { name: "yourTurn", meaning: "Your turn: VaaNi has asked a question and is waiting for your answer." },
  { name: "listenStart", meaning: "VaaNi is listening. Speak now." },
  { name: "listenEnd", meaning: "VaaNi stopped listening and got what you said." },
  { name: "correct", meaning: "Correct answer." },
  { name: "incorrect", meaning: "Not quite. VaaNi will help you try again." },
  { name: "notice", meaning: "Something needs your attention, like a hint or a question to confirm." },
  { name: "thinking", meaning: "VaaNi is thinking about your question." },
  { name: "complete", meaning: "Lesson complete." },
];

let ctx: AudioContext | null = null;

function getCtx(): AudioContext | null {
  if (typeof window === "undefined") return null;
  const AC =
    window.AudioContext ??
    (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
  if (!AC) return null;
  if (!ctx) ctx = new AC();
  if (ctx.state === "suspended") void ctx.resume();
  return ctx;
}

export function playEarcon(name: Earcon): void {
  const { notes, type, gain } = PATTERNS[name];
  playTune(notes, type, gain);
}

/** Plays any short note pattern (used for each badge's own tune). */
export function playTune(notes: Note[], type: OscillatorType = "triangle", gain = 0.2): void {
  const ac = getCtx();
  if (!ac) return;
  const t0 = ac.currentTime + 0.01;
  for (const [freq, startMs, durMs] of notes) {
    const osc = ac.createOscillator();
    const g = ac.createGain();
    osc.type = type;
    osc.frequency.value = freq;
    const s = t0 + startMs / 1000;
    const e = s + durMs / 1000;
    // short attack/release envelope avoids clicks
    g.gain.setValueAtTime(0, s);
    g.gain.linearRampToValueAtTime(gain, s + 0.01);
    g.gain.exponentialRampToValueAtTime(0.0001, e);
    osc.connect(g).connect(ac.destination);
    osc.start(s);
    osc.stop(e + 0.02);
  }
}

const VIBES: Partial<Record<Earcon, number[]>> = {
  correct: [40],
  incorrect: [60, 80, 60],
  complete: [50, 60, 50, 60, 120],
  listenStart: [20],
};

/** Vibration feedback on supported devices (mostly Android Chrome). */
export function vibrate(name: Earcon): void {
  if (typeof navigator === "undefined" || typeof navigator.vibrate !== "function") return;
  const p = VIBES[name];
  if (p) navigator.vibrate(p);
}

export const EARCON_NAMES = Object.keys(PATTERNS) as Earcon[];
