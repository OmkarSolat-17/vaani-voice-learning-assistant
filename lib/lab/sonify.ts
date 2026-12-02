// Audio Maths Lab: turning numbers into sound (pure, testable). The player in
// ./player.ts renders these descriptions with Web Audio; nothing here touches
// the browser.

export type SoundKind = "tone" | "click" | "chime" | "sweep";

export interface Sound {
  kind: SoundKind;
  /** Start time in ms from now. */
  at: number;
  dur: number;
  freq: number;
  /** Sweep end frequency. */
  freq2?: number;
  /** -1 (left) .. 1 (right). */
  pan: number;
  gain: number;
  /** Timbre; defaults by kind (graphs use "sawtooth" below the x axis). */
  wave?: "sine" | "triangle" | "square" | "sawtooth";
}

export const LOW_HZ = 220;
export const HIGH_HZ = 880;

const clamp = (x: number, lo: number, hi: number) => Math.min(hi, Math.max(lo, x));
const frac = (v: number, min: number, max: number) => (max === min ? 0.5 : clamp((v - min) / (max - min), 0, 1));

/** Higher numbers sound higher: two octaves, evenly spaced to the ear. */
export function pitchFor(v: number, min: number, max: number): number {
  return LOW_HZ * Math.pow(HIGH_HZ / LOW_HZ, frac(v, min, max));
}

/** Smaller numbers on the left, bigger on the right (headphones help). */
export function panFor(v: number, min: number, max: number): number {
  return frac(v, min, max) * 2 - 1;
}

const STEP_MS = 140;

/**
 * Walking along the number line from `from` to `to`: a short tone for each
 * number passed, a click at zero, a chime when crossing a multiple of ten, and
 * a longer tone where you land.
 */
export function moveSounds(from: number, to: number, min: number, max: number): Sound[] {
  const out: Sound[] = [];
  const dir = to >= from ? 1 : -1;
  const steps = Math.abs(to - from);
  // Short moves play every number. Long jumps play at most 20 evenly spaced
  // notes (always including zero and the landing number) in about 2 seconds.
  const MAX_NOTES = 20;
  const stride = Math.ceil(steps / MAX_NOTES);
  const stepMs = steps > 14 ? Math.floor(2000 / Math.min(steps, MAX_NOTES)) : STEP_MS;
  const chimeEvery = steps > 60 ? 100 : 10;
  let slot = 0;
  for (let i = 1; i <= steps; i++) {
    const v = from + dir * i;
    const last = i === steps;
    const chime = v !== 0 && v % chimeEvery === 0;
    if (!(last || v === 0 || i % stride === 0 || (chime && steps <= 60))) continue;
    const at = slot++ * stepMs;
    const pan = panFor(v, min, max);
    if (v === 0) out.push({ kind: "click", at, dur: 30, freq: 1800, pan, gain: 0.35 });
    else out.push({ kind: "tone", at, dur: last ? 380 : Math.min(110, stepMs - 20), freq: pitchFor(v, min, max), pan, gain: last ? 0.22 : 0.12 });
    if (chime) out.push({ kind: "chime", at, dur: 260, freq: 1568, pan, gain: 0.12 });
  }
  return out;
}

/** The sound of standing on one number (for "where am I"). */
export function pointSound(v: number, min: number, max: number): Sound[] {
  const pan = panFor(v, min, max);
  if (v === 0) return [{ kind: "click", at: 0, dur: 30, freq: 1800, pan, gain: 0.35 }];
  return [{ kind: "tone", at: 0, dur: 420, freq: pitchFor(v, min, max), pan, gain: 0.22 }];
}

/**
 * A fraction as slices: one tone per slice, left to right; taken slices are
 * loud, the rest quiet.
 */
export function fractionSounds(num: number, den: number): Sound[] {
  return Array.from({ length: den }, (_, i) => ({
    kind: "tone" as const,
    at: i * 260,
    dur: 200,
    freq: 523,
    pan: den === 1 ? 0 : (i / (den - 1)) * 1.6 - 0.8,
    gain: i < num ? 0.24 : 0.04,
  }));
}

/** Two tone bars: the longer bar is the bigger fraction. */
export function compareSounds(a: number, b: number): Sound[] {
  const MAX = 1500;
  const top = Math.max(a, b, 1e-9);
  const da = Math.max(120, Math.round((a / top) * MAX));
  const db = Math.max(120, Math.round((b / top) * MAX));
  return [
    { kind: "tone", at: 0, dur: da, freq: 440, pan: -0.5, gain: 0.2 },
    { kind: "tone", at: da + 400, dur: db, freq: 554, pan: 0.5, gain: 0.2 },
  ];
}

export const PERCENT_TICKS = [25, 50, 75];

/** A rising tone that fills to the percentage, with ticks at 25, 50 and 75. */
export function percentSounds(p: number): Sound[] {
  const pc = clamp(p, 0, 100);
  const FULL = 2400;
  const dur = Math.max(60, Math.round((pc / 100) * FULL));
  const out: Sound[] = [
    { kind: "sweep", at: 0, dur, freq: LOW_HZ, freq2: pitchFor(pc, 0, 100), pan: 0, gain: 0.16 },
  ];
  for (const t of PERCENT_TICKS) {
    if (t <= pc) out.push({ kind: "click", at: Math.round((t / 100) * FULL), dur: 25, freq: 2000, pan: 0, gain: 0.3 });
  }
  if (pc >= 100) out.push({ kind: "chime", at: dur, dur: 300, freq: 1568, pan: 0, gain: 0.14 });
  return out;
}

/** How long a set of sounds lasts, in ms. */
export function soundsLength(sounds: Sound[]): number {
  return sounds.reduce((m, s) => Math.max(m, s.at + s.dur), 0);
}
