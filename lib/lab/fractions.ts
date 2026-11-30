// Fraction pizza and fraction comparison, in sound and words (pure).

import { compareSounds, fractionSounds, type Sound } from "./sonify";

export interface Pizza {
  num: number;
  den: number;
}

export const START_PIZZA: Pizza = { num: 3, den: 4 };
export const MAX_SLICES = 12;

const gcd = (a: number, b: number): number => (b === 0 ? Math.abs(a) : gcd(b, a % b));
const lcm = (a: number, b: number) => (a / gcd(a, b)) * b;
const round2 = (x: number) => Math.round(x * 100) / 100;

const ORD: Record<number, [string, string]> = {
  2: ["half", "halves"],
  3: ["third", "thirds"],
  4: ["quarter", "quarters"],
  5: ["fifth", "fifths"],
  6: ["sixth", "sixths"],
  7: ["seventh", "sevenths"],
  8: ["eighth", "eighths"],
  9: ["ninth", "ninths"],
  10: ["tenth", "tenths"],
  11: ["eleventh", "elevenths"],
  12: ["twelfth", "twelfths"],
};

/** "3 quarters", "1 half", "5 twelfths". */
export function fractionWords(num: number, den: number): string {
  if (den === 1) return `${num} whole${num === 1 ? "" : "s"}`;
  const w = ORD[den];
  if (!w) return `${num} over ${den}`;
  return `${num} ${num === 1 ? w[0] : w[1]}`;
}

export type PizzaAction =
  | { kind: "set"; num: number; den: number }
  | { kind: "compare"; a: Pizza; b: Pizza }
  | { kind: "play" };

const FR = String.raw`(\d+)\s*(?:/|over|out of)\s*(\d+)`;

/** "cut into 4, take 3", "3/4" (normalised), "compare 3/4 and 2/3", "play". */
export function parsePizza(text: string): PizzaAction | null {
  const t = text.toLowerCase().replace(/[.?!,]/g, " ").replace(/\s+/g, " ").trim();
  let m: RegExpMatchArray | null;
  if (/^(?:play|play it|again|listen|hear it)$/.test(t)) return { kind: "play" };
  if ((m = t.match(new RegExp(`^(?:compare )?${FR} (?:and|with|vs|versus|or|to) ${FR}$`))))
    return { kind: "compare", a: { num: +m[1], den: +m[2] }, b: { num: +m[3], den: +m[4] } };
  if ((m = t.match(/^(?:cut|cut it|slice|slice it|divide it|split it)(?: into)? (\d+)(?: pieces| slices| parts)?(?: and)? (?:take|eat|shade|choose) (\d+)$/)))
    return { kind: "set", num: +m[2], den: +m[1] };
  if ((m = t.match(/^(?:cut|slice|divide|split)(?: it)?(?: into)? (\d+)(?: pieces| slices| parts)?$/))) return { kind: "set", num: -1, den: +m[1] };
  if ((m = t.match(/^(?:take|eat|shade|choose) (\d+)(?: slices?| pieces?)?$/))) return { kind: "set", num: +m[1], den: -1 };
  if ((m = t.match(new RegExp(`^(?:show |make )?${FR}$`)))) return { kind: "set", num: +m[1], den: +m[2] };
  return null;
}

export interface PizzaResult {
  pizza: Pizza;
  speech: string;
  sounds: Sound[];
  compare?: { a: Pizza; b: Pizza };
}

/** 0.25, 0.375 (exact to 3 places), or "0.33 roughly". */
function decimalWords(v: number): string {
  const d3 = Math.round(v * 1000) / 1000;
  return Math.abs(d3 - v) < 1e-9 ? String(d3) : `${round2(v)} roughly`;
}

export function describePizza(p: Pizza): string {
  const value = p.num / p.den;
  const simple = gcd(p.num, p.den);
  const simplest = simple > 1 && p.num > 0 ? ` In simplest form that's ${fractionWords(p.num / simple, p.den / simple)}.` : "";
  return (
    `${p.num} of ${p.den} slices: ${fractionWords(p.num, p.den)}.${simplest} ` +
    `As a decimal ${decimalWords(value)}, or ${round2(value * 100)} percent${Math.abs(round2(value * 100) - value * 100) < 1e-9 ? "" : " roughly"}.`
  );
}

export function applyPizza(p: Pizza, a: PizzaAction): PizzaResult {
  if (a.kind === "play") return { pizza: p, speech: describePizza(p), sounds: fractionSounds(p.num, p.den) };
  if (a.kind === "set") {
    const den = a.den === -1 ? p.den : a.den;
    const num = a.num === -1 ? Math.min(p.num, den) : a.num;
    if (den < 1 || den > MAX_SLICES) return { pizza: p, speech: `Cut the pizza into 1 to ${MAX_SLICES} slices.`, sounds: [] };
    if (num < 0 || num > den) return { pizza: p, speech: `You can take from 0 to ${den} slices.`, sounds: [] };
    const next = { num, den };
    return { pizza: next, speech: describePizza(next), sounds: fractionSounds(num, den) };
  }
  const { a: x, b: y } = a;
  if ([x, y].some((f) => f.den < 1 || f.den > 100 || f.num < 0 || f.num > f.den * 10))
    return { pizza: p, speech: "Say two fractions, like compare 3 over 4 and 2 over 3.", sounds: [] };
  const vx = x.num / x.den;
  const vy = y.num / y.den;
  const common = lcm(x.den, y.den);
  const ex = (x.num * common) / x.den;
  const ey = (y.num * common) / y.den;
  const fx = fractionWords(x.num, x.den);
  const fy = fractionWords(y.num, y.den);
  const verdict = ex === ey ? "They are equal." : `${ex > ey ? fx : fy} is bigger.`;
  const speech =
    `${verdict} The first bar is ${fx}, the second is ${fy}; the longer bar is the bigger fraction. ` +
    `With the same denominator, ${common}: ${fractionWords(ex, common)} and ${fractionWords(ey, common)}.`;
  return { pizza: p, speech, sounds: compareSounds(vx, vy), compare: { a: x, b: y } };
}

export const PIZZA_HELP =
  "Fraction pizza. Say cut into 4, take 3. Or say 2 over 5, or compare 3 over 4 and 2 over 3. Each slice is a tone from left to right; the slices you take are loud.";
