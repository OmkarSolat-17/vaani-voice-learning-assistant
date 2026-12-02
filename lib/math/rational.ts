// Exact fractions for the maths engines (Audio Graphs, Solve with me). Plain
// numbers would turn 1/3 into 0.333… and make "is this step still equal?"
// unreliable, so every coefficient is kept as a reduced fraction n/d (d > 0).

export interface Rat {
  n: number;
  d: number;
}

const gcd = (a: number, b: number): number => {
  a = Math.abs(a);
  b = Math.abs(b);
  while (b) [a, b] = [b, a % b];
  return a || 1;
};

export function rat(n: number, d = 1): Rat {
  if (d === 0) throw new Error("division by zero");
  if (!Number.isInteger(n) || !Number.isInteger(d)) return fromDecimal(n / d);
  const g = gcd(n, d);
  const s = d < 0 ? -1 : 1;
  return { n: (s * n) / g || 0, d: (s * d) / g };
}

/** 0.25 -> 1/4, 2.5 -> 5/2 (up to 6 decimal places). */
export function fromDecimal(x: number): Rat {
  if (Number.isInteger(x)) return { n: x, d: 1 };
  const p = 1_000_000;
  return rat(Math.round(x * p), p);
}

export const ZERO = rat(0);
export const ONE = rat(1);

export const add = (a: Rat, b: Rat) => rat(a.n * b.d + b.n * a.d, a.d * b.d);
export const sub = (a: Rat, b: Rat) => rat(a.n * b.d - b.n * a.d, a.d * b.d);
export const mul = (a: Rat, b: Rat) => rat(a.n * b.n, a.d * b.d);
export const div = (a: Rat, b: Rat) => rat(a.n * b.d, a.d * b.n);
export const neg = (a: Rat) => rat(-a.n, a.d);
export const eq = (a: Rat, b: Rat) => a.n === b.n && a.d === b.d;
export const isZero = (a: Rat) => a.n === 0;
export const isInt = (a: Rat) => a.d === 1;
export const toNum = (a: Rat) => a.n / a.d;

const ORD: Record<number, [string, string]> = {
  2: ["half", "halves"],
  3: ["third", "thirds"],
  4: ["quarter", "quarters"],
  5: ["fifth", "fifths"],
  6: ["sixth", "sixths"],
  8: ["eighth", "eighths"],
  10: ["tenth", "tenths"],
};

/** Spoken: "minus 3", "1 half", "minus 2 thirds", "7 over 12". */
export function sayRat(a: Rat): string {
  const sign = a.n < 0 ? "minus " : "";
  const n = Math.abs(a.n);
  if (a.d === 1) return `${sign}${n}`;
  const w = ORD[a.d];
  if (w && n < a.d) return `${sign}${n} ${n === 1 ? w[0] : w[1]}`;
  return `${sign}${n} over ${a.d}`;
}

/** Written: "-3", "1/2", "-7/12". */
export const showRat = (a: Rat) => (a.d === 1 ? String(a.n) : `${a.n}/${a.d}`);

/** A plain number, said aloud: whole numbers exactly, others to 2 decimal places. */
export function sayNum(x: number): string {
  const r = Math.round(x * 100) / 100;
  const s = Math.abs(r);
  const body = Number.isInteger(s) ? String(s) : String(s);
  return `${r < 0 ? "minus " : ""}${body}`;
}
