// Percentage bar: a rising tone that fills to the percentage (pure).

import { percentSounds, type Sound } from "./sonify";

export function parsePercent(text: string): number | null {
  const t = text.toLowerCase().replace(/%/g, " percent").replace(/\s+/g, " ").trim();
  const m = t.match(/^(?:show |play |fill (?:to )?)?(\d+(?:\.\d+)?)(?: percent| per cent)?$/);
  if (!m) return null;
  const p = Number(m[1]);
  return p >= 0 && p <= 100 ? p : null;
}

const LANDMARKS: [number, string][] = [
  [0, "empty"],
  [10, "one tenth of the way"],
  [20, "one fifth of the way"],
  [25, "a quarter of the way"],
  [50, "exactly half way"],
  [75, "three quarters of the way"],
  [100, "the whole bar"],
];

export function describePercent(p: number): string {
  const exact = LANDMARKS.find(([v]) => v === p);
  const ticks = [25, 50, 75].filter((t) => t <= p).length;
  const where = exact
    ? exact[1]
    : p < 25
      ? "less than a quarter of the way"
      : p < 50
        ? "between a quarter and half way"
        : p < 75
          ? "between half way and three quarters"
          : "more than three quarters of the way";
  const tickWords = ticks === 0 ? "no ticks" : ticks === 1 ? "1 tick" : `${ticks} ticks`;
  return `${p} percent: ${where}. You heard ${tickWords}. ${p} percent means ${p} out of every 100.`;
}

export function applyPercent(p: number): { speech: string; sounds: Sound[] } {
  return { speech: describePercent(p), sounds: percentSounds(p) };
}

export const PERCENT_HELP =
  "Percentage bar. Say a percentage, like 25 percent. A rising tone fills the bar; you hear a tick at 25, 50 and 75 percent, and a chime at 100.";
