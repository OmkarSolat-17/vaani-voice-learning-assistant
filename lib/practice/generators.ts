import type { Question } from "@/lib/lessons/types";
import { SCIENCE_AI_TEMPLATES } from "./scienceAi";
import { SENIOR_MATH_TEMPLATES } from "./mathSenior";

// Question generators: endless fresh practice with new numbers for every
// concept. Each template computes the correct answer AND the wrong answers
// that reveal each known misconception (e.g. "divide by ten" for percent),
// so generated questions are graded by exactly the same deterministic rules
// as hand-written ones — and the remediation still fires.
//
// Prompts are written to be spoken: words like "over", "to" and "percent"
// instead of the symbols / : %.

// ---------- seeded randomness (reproducible questions) ----------

export interface Rng {
  next(): number;
  int(min: number, max: number): number;
  pick<T>(items: readonly T[]): T;
}

/** mulberry32: tiny, fast, good enough for picking numbers. */
export function seededRng(seed: number): Rng {
  let a = seed >>> 0 || 1;
  const next = () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
  return {
    next,
    int: (min, max) => min + Math.floor(next() * (max - min + 1)),
    pick: (items) => items[Math.floor(next() * items.length)],
  };
}

// ---------- helpers ----------

const gcd = (a: number, b: number): number => (b === 0 ? Math.abs(a) : gcd(b, a % b));

/** Up to 2 decimals, no trailing zeros: 0.250 -> "0.25", 13.0434 -> "13.04". */
export function fmt(x: number): string {
  return String(Math.round(x * 100) / 100);
}

type Mis = [answer: number | string, misconceptionId: string];

interface Draft {
  prompt: string;
  expected: number | string;
  type: Question["type"];
  hints: string[];
  explanation: string;
  accept?: string[];
  reject?: string[];
  tolerance?: number;
  mis?: Mis[];
  /** Negative numbers are valid here (rational numbers, equations), including wrong answers. */
  signed?: boolean;
}

export interface Template {
  id: string;
  lessonId: string;
  conceptId: string;
  make(r: Rng): Draft;
}

const FRACTIONS = "math-fractions-decimals";
const PERCENT = "math-percentages";
const RATIO = "math-ratio-proportion";
const PROFIT = "math-profit-loss-discount";

const RATIONAL = "math-rational-numbers";
const EQUATIONS = "math-linear-equations";
const MENSURATION = "math-mensuration";

/** Spoken signed number: -3 -> "minus 3". */
const say = (n: number) => (n < 0 ? `minus ${-n}` : `${n}`);
/** Simplest-form fraction with the sign on top: (6, -8) -> "-3/4"; (4, 2) -> "2". */
export function frac(n: number, d: number): string {
  const g = gcd(n, d) || 1;
  let [a, b] = [n / g, d / g];
  if (b < 0) [a, b] = [-a, -b];
  return b === 1 ? `${a}` : `${a}/${b}`;
}
/** Spoken fraction: "-3/4" -> "minus 3 over 4". */
const sayFrac = (f: string) => f.replace(/^-/, "minus ").replace("/", " over ");
const nonZero = (r: Rng, min: number, max: number) => {
  for (;;) {
    const v = r.int(min, max);
    if (v !== 0) return v;
  }
};

const coprimePair = (r: Rng, max: number): [number, number] => {
  for (;;) {
    const a = r.int(1, max - 1);
    const b = r.int(a + 1, max);
    if (gcd(a, b) === 1) return [a, b];
  }
};

// ---------- templates ----------

export const TEMPLATES: Template[] = [
  // Fractions and decimals
  {
    id: "frac-slices",
    lessonId: FRACTIONS,
    conceptId: "fraction-meaning",
    make(r) {
      const [n, d] = coprimePair(r, 12);
      const food = r.pick(["pizza", "roti", "cake", "chikki bar"]);
      return {
        prompt: `A ${food} is cut into ${d} equal pieces and you eat ${n}. What fraction did you eat?`,
        expected: `${n}/${d}`,
        type: "short-answer",
        hints: [`How many equal pieces are there in total? That is the bottom number.`],
        explanation: `You ate ${n} of ${d} equal pieces, so the fraction is ${n} over ${d}.`,
      };
    },
  },
  {
    id: "frac-of-amount",
    lessonId: FRACTIONS,
    conceptId: "fraction-meaning",
    make(r) {
      const d = r.pick([2, 3, 4, 5, 6, 8, 10]);
      const n = r.int(1, d - 1);
      const k = r.int(2, 9);
      return {
        prompt: `What is ${n} over ${d} of ${d * k}?`,
        expected: n * k,
        type: "numeric",
        hints: [`First find 1 over ${d} of ${d * k} by dividing by ${d}.`, `Then multiply by ${n}.`],
        explanation: `${d * k} divided by ${d} is ${k}. ${k} times ${n} is ${n * k}.`,
      };
    },
  },
  {
    id: "frac-simplest",
    lessonId: FRACTIONS,
    conceptId: "equivalent",
    make(r) {
      const [a, b] = coprimePair(r, 9);
      const k = r.int(2, 6);
      return {
        prompt: `What is ${a * k} over ${b * k} in simplest form?`,
        expected: `${a}/${b}`,
        type: "short-answer",
        hints: [`Find a number that divides both ${a * k} and ${b * k}.`, `Both divide by ${k}.`],
        explanation: `Divide the top and the bottom by ${k}, and ${a * k} over ${b * k} becomes ${a} over ${b}.`,
        mis: [[`${a * k - k}/${b * k - k}`, "m-subtract-to-simplify"]],
      };
    },
  },
  {
    id: "frac-equivalent-missing",
    lessonId: FRACTIONS,
    conceptId: "equivalent",
    make(r) {
      const [a, b] = coprimePair(r, 7);
      const k = r.int(2, 8);
      return {
        prompt: `${a} over ${b} is the same as how many over ${b * k}?`,
        expected: a * k,
        type: "numeric",
        hints: [`What do you multiply ${b} by to get ${b * k}?`, `Multiply the top by the same number.`],
        explanation: `${b} times ${k} is ${b * k}, so multiply the top by ${k} too: ${a} times ${k} is ${a * k}.`,
      };
    },
  },
  {
    id: "frac-to-decimal",
    lessonId: FRACTIONS,
    conceptId: "to-decimal",
    make(r) {
      // denominators that give exact decimals of at most 2 places
      const d = r.pick([2, 4, 5, 10, 20, 25]);
      let n = r.int(1, d - 1);
      while (gcd(n, d) !== 1) n = r.int(1, d - 1);
      return {
        prompt: `Write ${n} over ${d} as a decimal.`,
        expected: fmt(n / d),
        type: "numeric",
        hints: [
          `Divide ${n} by ${d}.`,
          ...(100 % d === 0 ? [`Or make the bottom 100: multiply the top and the bottom by ${100 / d}.`] : []),
        ],
        explanation: `${n} divided by ${d} is ${fmt(n / d)}.`,
        mis: [[`${n}.${d}`, "m-digits-as-decimal"]],
      };
    },
  },
  {
    id: "frac-compare-unit",
    lessonId: FRACTIONS,
    conceptId: "comparing",
    make(r) {
      const a = r.int(2, 6);
      const b = r.int(a + 1, 12);
      const [first, second] = r.next() < 0.5 ? [a, b] : [b, a];
      return {
        prompt: `Which is bigger: 1 over ${first} or 1 over ${second}?`,
        expected: `1/${a}`,
        type: "short-answer",
        hints: [`Think of one cake cut into ${a} pieces, and another cut into ${b} pieces. Which pieces are bigger?`],
        explanation: `Cutting into fewer pieces makes each piece bigger, so 1 over ${a} is bigger than 1 over ${b}.`,
        mis: [[`1/${b}`, "m-bigger-denominator-bigger"]],
      };
    },
  },
  {
    id: "dec-compare",
    lessonId: FRACTIONS,
    conceptId: "comparing",
    make(r) {
      const big = r.int(3, 9) / 10;
      const small = (r.int(1, big * 10 - 1) * 10 + r.int(1, 9)) / 100;
      const [x, y] = r.next() < 0.5 ? [big, small] : [small, big];
      return {
        prompt: `Which is bigger: ${fmt(x)} or ${fmt(y)}?`,
        expected: fmt(big),
        type: "numeric",
        hints: [`Write both with two decimal places: ${big.toFixed(2)} and ${small.toFixed(2)}.`],
        explanation: `${fmt(big)} is the same as ${big.toFixed(2)}, which is more than ${fmt(small)}. More digits does not mean bigger.`,
        mis: [[fmt(small), "m-longer-decimal-bigger"]],
      };
    },
  },

  // Percentages
  {
    id: "pct-out-of-100",
    lessonId: PERCENT,
    conceptId: "meaning",
    make(r) {
      const p = r.int(3, 97);
      const thing = r.pick(["wear glasses", "walk to school", "like cricket", "have a pet"]);
      return {
        prompt: `In a group of 100 students, ${p} ${thing}. What percent ${thing}?`,
        expected: p,
        type: "numeric",
        hints: [`Percent means out of 100.`],
        explanation: `${p} out of 100 is ${p} percent.`,
      };
    },
  },
  {
    id: "pct-to-decimal",
    lessonId: PERCENT,
    conceptId: "to-fraction-decimal",
    make(r) {
      const p = r.pick([4, 5, 8, 12, 15, 25, 35, 40, 45, 60, 75, 80, 90]);
      return {
        prompt: `What is ${p} percent as a decimal?`,
        expected: fmt(p / 100),
        type: "numeric",
        hints: [`Percent means divide by 100.`],
        explanation: `${p} divided by 100 is ${fmt(p / 100)}.`,
        mis: [[fmt(p / 10), "m-divide-by-ten"]],
      };
    },
  },
  {
    id: "pct-of-number",
    lessonId: PERCENT,
    conceptId: "percent-of",
    make(r) {
      const p = r.pick([5, 10, 20, 25, 30, 40, 50, 75]);
      const step = 100 / gcd(p, 100);
      const n = step * r.int(Math.ceil(20 / step), Math.floor(400 / step));
      const ans = (p * n) / 100;
      return {
        prompt: `What is ${p} percent of ${n}?`,
        expected: ans,
        type: "numeric",
        hints: [`${p} percent means ${p} over 100.`, `Divide ${n} by 100, then multiply by ${p}.`],
        explanation: `${n} divided by 100 is ${fmt(n / 100)}. Times ${p} is ${fmt(ans)}.`,
        mis: [
          [n + p, "m-add-instead-of-multiply"],
          [n - p, "m-add-instead-of-multiply"],
          [p, "m-percent-as-amount"],
        ],
      };
    },
  },
  {
    id: "pct-discount",
    lessonId: PERCENT,
    conceptId: "percent-of",
    make(r) {
      const p = r.pick([10, 20, 25, 50]);
      const n = r.pick([120, 200, 240, 300, 400, 480, 600, 800]);
      const off = (p * n) / 100;
      const item = r.pick(["shirt", "school bag", "pair of shoes", "water bottle"]);
      return {
        prompt: `A ${item} costs ${n} rupees and is ${p} percent off. How many rupees do you pay?`,
        expected: n - off,
        type: "numeric",
        hints: [`First find ${p} percent of ${n}. That is the discount.`, `Then subtract the discount from ${n}.`],
        explanation: `${p} percent of ${n} is ${off} rupees. ${n} minus ${off} is ${n - off} rupees.`,
        mis: [[n - p, "m-add-instead-of-multiply"]],
      };
    },
  },
  {
    id: "pct-score",
    lessonId: PERCENT,
    conceptId: "as-percent",
    make(r) {
      const t = r.pick([10, 20, 25, 50]);
      // every score out of 10, 20, 25 or 50 is a whole percent
      const s = r.int(Math.ceil(t / 3), t - 1);
      const pct = (s * 100) / t;
      return {
        prompt: `You scored ${s} out of ${t} in a test. What is that as a percent?`,
        expected: pct,
        type: "numeric",
        hints: [`Divide ${s} by ${t}.`, `Then multiply by 100.`],
        explanation: `${s} divided by ${t} is ${fmt(s / t)}. Times 100 is ${pct} percent.`,
        mis: [
          [fmt(s / t), "m-forget-times-100"],
          [fmt((t / s) * 100), "m-whole-over-part"],
        ],
      };
    },
  },

  // Ratio and proportion
  {
    id: "ratio-order",
    lessonId: RATIO,
    conceptId: "ratio-meaning",
    make(r) {
      // Both counts at least 2, so the plural nouns are always right.
      let [a, b] = coprimePair(r, 11);
      if (a === 1) a = b === 2 ? 3 : 2;
      if (a === b || gcd(a, b) !== 1) [a, b] = [2, 3];
      if (r.next() < 0.5) [a, b] = [b, a];
      const [x, y] = r.pick([
        ["boys", "girls"],
        ["mangoes", "apples"],
        ["red beads", "blue beads"],
        ["wins", "losses"],
      ]);
      return {
        prompt: `There are ${a} ${x} and ${b} ${y}. What is the ratio of ${x} to ${y}?`,
        expected: `${a}:${b}`,
        type: "short-answer",
        hints: [`Say the ${x} first, then the ${y}.`],
        explanation: `Say the ${x} first, so the ratio is ${a} to ${b}. Order matters in a ratio.`,
        mis: [[`${b}:${a}`, "m-order-ignored"]],
      };
    },
  },
  {
    id: "ratio-simplify",
    lessonId: RATIO,
    conceptId: "simplify-ratio",
    make(r) {
      let [a, b] = coprimePair(r, 9);
      if (a === 1) a = 2;
      if (gcd(a, b) !== 1 || a >= b) [a, b] = [2, 3];
      const k = r.int(2, 9);
      return {
        prompt: `Simplify the ratio ${a * k} to ${b * k}.`,
        expected: `${a}:${b}`,
        type: "short-answer",
        hints: [`Find a number that divides both ${a * k} and ${b * k}.`, `Both divide by ${k}.`],
        explanation: `Divide both by ${k}, and ${a * k} to ${b * k} becomes ${a} to ${b}.`,
        mis: [[`${a * k - k}:${b * k - k}`, "m-subtract-ratio"]],
      };
    },
  },
  {
    id: "ratio-complete",
    lessonId: RATIO,
    conceptId: "proportion",
    make(r) {
      const [a, b] = coprimePair(r, 9);
      const k = r.int(2, 5);
      return {
        prompt: `Complete: ${a} is to ${b} as ${a * k} is to what?`,
        expected: b * k,
        type: "numeric",
        hints: [`What do you multiply ${a} by to get ${a * k}?`, `Multiply ${b} by the same number.`],
        explanation: `${a} times ${k} is ${a * k}, so ${b} times ${k} is ${b * k}.`,
        mis: [[b + (a * k - a), "m-additive-scaling"]],
      };
    },
  },
  {
    id: "ratio-pens",
    lessonId: RATIO,
    conceptId: "proportion",
    make(r) {
      const a = r.int(2, 6);
      const unit = r.pick([5, 10, 12, 15, 20, 25]);
      let b = r.int(2, 10);
      if (b === a) b = a + 1;
      const thing = r.pick(["pens", "notebooks", "erasers", "bananas"]);
      return {
        prompt: `If ${a} ${thing} cost ${a * unit} rupees, how many rupees do ${b} ${thing} cost?`,
        expected: b * unit,
        type: "numeric",
        hints: [`First find the cost of 1. Divide ${a * unit} by ${a}.`, `Then multiply by ${b}.`],
        explanation: `1 costs ${unit} rupees, so ${b} cost ${b} times ${unit}, which is ${b * unit} rupees.`,
        mis: [[a * unit + (b - a), "m-additive-scaling"]],
      };
    },
  },
  {
    id: "unitary-one",
    lessonId: RATIO,
    conceptId: "unitary",
    make(r) {
      const n = r.int(2, 9);
      const unit = r.pick([6, 8, 12, 15, 25, 40, 45, 60]);
      const [what, per] = r.pick([
        ["kilograms of rice", "kilogram"],
        ["litres of milk", "litre"],
        ["metres of cloth", "metre"],
      ]);
      return {
        prompt: `${n} ${what} cost ${n * unit} rupees. How many rupees does 1 ${per} cost?`,
        expected: unit,
        type: "numeric",
        hints: [`Share ${n * unit} rupees equally among ${n}.`],
        explanation: `${n * unit} divided by ${n} is ${unit} rupees.`,
      };
    },
  },
  {
    id: "unitary-distance",
    lessonId: RATIO,
    conceptId: "unitary",
    make(r) {
      const speed = r.pick([30, 40, 45, 50, 60]);
      const h1 = r.int(2, 4);
      let h2 = r.int(2, 6);
      if (h2 === h1) h2 = h1 + 1;
      return {
        prompt: `A bus travels ${speed * h1} kilometres in ${h1} hours. At the same speed, how far does it go in ${h2} hours?`,
        expected: speed * h2,
        type: "numeric",
        hints: [`How far does it go in 1 hour? Divide ${speed * h1} by ${h1}.`, `Then multiply by ${h2}.`],
        explanation: `In 1 hour it goes ${speed} kilometres, so in ${h2} hours it goes ${speed * h2} kilometres.`,
        mis: [[speed * h1 + (h2 - h1), "m-additive-scaling"]],
      };
    },
  },

  // Profit, loss and discount
  {
    id: "pl-which",
    lessonId: PROFIT,
    conceptId: "cp-sp",
    make(r) {
      const cp = r.pick([50, 80, 120, 150, 200, 250, 400]);
      const delta = r.pick([10, 20, 30, 40]);
      const profit = r.next() < 0.5;
      const sp = profit ? cp + delta : cp - delta;
      const item = r.pick(["toy", "book", "pen set", "lunch box"]);
      return {
        prompt: `A shopkeeper buys a ${item} for ${cp} rupees and sells it for ${sp} rupees. Is that a profit or a loss?`,
        expected: profit ? "profit" : "loss",
        type: "short-answer",
        hints: [`Is the selling price more or less than the cost price?`],
        explanation: profit
          ? `${sp} is more than ${cp}, so it is a profit of ${delta} rupees.`
          : `${sp} is less than ${cp}, so it is a loss of ${delta} rupees.`,
        mis: [[profit ? "loss" : "profit", "m-profit-loss-swap"]],
      };
    },
  },
  {
    id: "pl-amount",
    lessonId: PROFIT,
    conceptId: "cp-sp",
    make(r) {
      const cp = r.int(5, 40) * 10;
      const sp = cp + r.int(1, 15) * 5;
      return {
        prompt: `Bought for ${cp} rupees and sold for ${sp} rupees. How many rupees is the profit?`,
        expected: sp - cp,
        type: "numeric",
        hints: [`Profit is selling price minus cost price.`],
        explanation: `${sp} minus ${cp} is ${sp - cp} rupees profit.`,
      };
    },
  },
  {
    id: "pl-percent",
    lessonId: PROFIT,
    conceptId: "profit-percent",
    make(r) {
      const cp = r.pick([200, 400, 500, 800, 1000, 1200, 2000, 2500]);
      const p = r.pick([10, 15, 20, 25, 40]);
      const profit = r.next() < 0.6;
      const change = (cp * p) / 100;
      const sp = profit ? cp + change : cp - change;
      const word = profit ? "profit" : "loss";
      return {
        prompt: `Bought for ${cp} rupees and sold for ${sp} rupees. What is the ${word} percent?`,
        expected: p,
        type: "numeric",
        hints: [`The ${word} is ${change} rupees.`, `Divide ${change} by the cost price ${cp}, then multiply by 100.`],
        explanation: `${change} divided by ${cp}, times 100, is ${p} percent. Always divide by the cost price.`,
        mis: [[fmt((change / sp) * 100), "m-percent-on-sp"]],
      };
    },
  },
  {
    id: "pl-discount-pay",
    lessonId: PROFIT,
    conceptId: "discount",
    make(r) {
      const mp = r.pick([200, 300, 400, 500, 600, 800, 1000, 1200]);
      const p = r.pick([10, 20, 25, 30, 50]);
      const off = (mp * p) / 100;
      const item = r.pick(["jacket", "pair of shoes", "school bag", "watch"]);
      return {
        prompt: `A ${item} is marked ${mp} rupees with a ${p} percent discount. How many rupees do you pay?`,
        expected: mp - off,
        type: "numeric",
        hints: [`The discount is ${p} percent of ${mp}.`, `Subtract the discount from the marked price.`],
        explanation: `The discount is ${off} rupees. ${mp} minus ${off} is ${mp - off} rupees.`,
        mis: [
          [off, "m-discount-as-price"],
          [mp - p, "m-percent-as-rupees"],
        ],
      };
    },
  },

  // Rational numbers
  {
    id: "rn-integer",
    lessonId: RATIONAL,
    conceptId: "rational-meaning",
    make(r) {
      const v = nonZero(r, -12, 12);
      const d = r.int(2, 9);
      return {
        prompt: `Which integer is the same as ${say(v * d)} over ${d}?`,
        expected: v,
        type: "numeric",
        signed: true,
        hints: [`Work out ${Math.abs(v * d)} divided by ${d}.`, `Then keep the sign.`],
        explanation: `${Math.abs(v * d)} divided by ${d} is ${Math.abs(v)}, so the answer is ${say(v)}.`,
        mis: [[-v, "m-sign-dropped"]],
      };
    },
  },
  {
    id: "rn-compare",
    lessonId: RATIONAL,
    conceptId: "number-line",
    make(r) {
      const a = r.int(1, 15);
      let b = r.int(1, 15);
      if (b === a) b = a + r.int(1, 5);
      const ask = r.next() < 0.5 ? "bigger" : "smaller";
      const right = ask === "bigger" ? -Math.min(a, b) : -Math.max(a, b);
      const wrong = ask === "bigger" ? -Math.max(a, b) : -Math.min(a, b);
      return {
        prompt: `Which is ${ask}, minus ${a} or minus ${b}?`,
        expected: String(right),
        type: "short-answer",
        signed: true,
        hints: [ask === "bigger" ? "Which one is closer to zero?" : "Which one is further from zero?"],
        explanation: `Minus ${-right} is ${ask === "bigger" ? "closer to" : "further from"} zero, so minus ${-right} is ${ask}.`,
        mis: [[String(wrong), "m-negative-bigger"]],
      };
    },
  },
  {
    id: "rn-add-unlike",
    lessonId: RATIONAL,
    conceptId: "add-subtract",
    make(r) {
      const [b, d] = r.pick([[2, 3], [2, 5], [3, 4], [3, 5], [4, 5], [2, 7], [3, 7]] as const);
      const a = r.int(1, b - 1);
      const c = r.int(1, d - 1);
      const minus = r.next() < 0.4;
      const top = minus ? a * d - c * b : a * d + c * b;
      const word = minus ? "minus" : "plus";
      return {
        prompt: `What is ${a} over ${b} ${word} ${c} over ${d}?`,
        expected: frac(top, b * d),
        type: "numeric",
        signed: true,
        hints: [`Make the bottom numbers the same: ${b * d}.`, `${a} over ${b} is ${a * d} over ${b * d}, and ${c} over ${d} is ${c * b} over ${b * d}.`],
        explanation: `${a * d} over ${b * d} ${word} ${c * b} over ${b * d} is ${sayFrac(frac(top, b * d))}.`,
        // "1 over 2 plus 1 over 3 is 2 over 5" (the subtraction version has no sensible wrong answer).
        mis: minus ? [] : [[frac(a + c, b + d), "m-add-denominators"]],
      };
    },
  },
  {
    id: "rn-signs",
    lessonId: RATIONAL,
    conceptId: "multiply-divide",
    make(r) {
      // 2 to 9 with a random sign; at least one factor is negative
      const a = r.int(2, 9) * (r.next() < 0.5 ? 1 : -1);
      const b = r.int(2, 9) * (a > 0 || r.next() < 0.5 ? -1 : 1);
      return {
        prompt: `What is ${say(a)} times ${say(b)}?`,
        expected: a * b,
        type: "numeric",
        signed: true,
        hints: [`Are the two signs the same or different?`],
        explanation: `${Math.abs(a)} times ${Math.abs(b)} is ${Math.abs(a * b)}. The signs are ${a * b > 0 ? "the same, so the answer is positive" : "different, so the answer is negative"}: ${say(a * b)}.`,
        mis: [[-a * b, "m-sign-rule"]],
      };
    },
  },
  {
    id: "rn-divide",
    lessonId: RATIONAL,
    conceptId: "multiply-divide",
    make(r) {
      const b = r.pick([2, 3, 4, 5, 6]);
      const d = r.pick([2, 3, 4, 6, 8, 10]);
      const a = r.int(1, b + 2);
      const c = r.int(1, Math.min(3, d - 1));
      return {
        prompt: `What is ${a} over ${b} divided by ${c} over ${d}?`,
        expected: frac(a * d, b * c),
        type: "numeric",
        hints: [`Flip ${c} over ${d} to make ${d} over ${c}.`, `Then multiply ${a} over ${b} by ${d} over ${c}.`],
        explanation:
          `${a} over ${b} times ${d} over ${c} is ${a * d} over ${b * c}` +
          (frac(a * d, b * c) === `${a * d}/${b * c}` ? "." : `, which is ${sayFrac(frac(a * d, b * c))}.`),
        mis: [[frac(a * c, b * d), "m-divide-no-flip"]],
      };
    },
  },

  // Linear equations
  {
    id: "le-check",
    lessonId: EQUATIONS,
    conceptId: "equation-meaning",
    make(r) {
      const a = r.int(2, 6);
      const x = r.int(1, 9);
      const b = r.int(1, 12);
      const c = a * x + b;
      const tryX = r.next() < 0.5 ? x : x + r.pick([-1, 1, 2]);
      const yes = tryX === x;
      return {
        prompt: `Is x equals ${tryX} a solution of ${a} x plus ${b} equals ${c}? Say yes or no.`,
        expected: yes ? "yes" : "no",
        type: "short-answer",
        hints: [`Put ${tryX} in place of x: ${a} times ${tryX}, plus ${b}.`],
        explanation: `${a} times ${tryX} plus ${b} is ${a * tryX + b}. ${yes ? `That equals ${c}, so yes.` : `That is not ${c}, so no.`}`,
      };
    },
  },
  {
    id: "le-add",
    lessonId: EQUATIONS,
    conceptId: "one-step",
    make(r) {
      const a = r.int(2, 15);
      const b = r.int(-10, 25);
      const plus = r.next() < 0.6;
      const x = plus ? b - a : b + a;
      return {
        prompt: `Solve x ${plus ? "plus" : "minus"} ${a} equals ${say(b)}.`,
        expected: x,
        type: "numeric",
        signed: true,
        hints: [plus ? `Take ${a} from both sides.` : `Add ${a} to both sides.`],
        explanation: `${say(b)} ${plus ? "minus" : "plus"} ${a} is ${say(x)}. Check: ${say(x)} ${plus ? "plus" : "minus"} ${a} is ${say(b)}.`,
        mis: [[plus ? b + a : b - a, "m-transpose-no-sign"]],
      };
    },
  },
  {
    id: "le-times",
    lessonId: EQUATIONS,
    conceptId: "one-step",
    make(r) {
      const k = r.int(2, 9);
      const x = nonZero(r, -6, 12);
      return {
        prompt: `Solve ${k} x equals ${say(k * x)}.`,
        expected: x,
        type: "numeric",
        signed: true,
        hints: [`${k} x means ${k} times x. Divide both sides by ${k}.`],
        explanation: `${say(k * x)} divided by ${k} is ${say(x)}. Check: ${k} times ${say(x)} is ${say(k * x)}.`,
        mis: [[k * k * x, "m-divide-wrong-way"]],
      };
    },
  },
  {
    id: "le-two-step",
    lessonId: EQUATIONS,
    conceptId: "two-step",
    make(r) {
      const a = r.int(2, 6);
      const x = nonZero(r, -5, 10);
      const b = r.int(1, 12);
      const plus = r.next() < 0.6;
      const c = plus ? a * x + b : a * x - b;
      return {
        prompt: `Solve ${a} x ${plus ? "plus" : "minus"} ${b} equals ${say(c)}.`,
        expected: x,
        type: "numeric",
        signed: true,
        hints: [plus ? `First take ${b} from both sides.` : `First add ${b} to both sides.`, `Then divide both sides by ${a}.`],
        explanation: `${a} x equals ${say(a * x)}, so x equals ${say(x)}.`,
        mis: [
          [fmt((plus ? c + b : c - b) / a), "m-transpose-no-sign"],
          [fmt(plus ? c / a - b : c / a + b), "m-wrong-order"],
        ],
      };
    },
  },
  {
    id: "le-think-of",
    lessonId: EQUATIONS,
    conceptId: "word-problems",
    make(r) {
      const a = r.int(2, 5);
      const x = r.int(2, 15);
      const b = r.int(1, 20);
      return {
        prompt: `I think of a number, multiply it by ${a} and add ${b}. The answer is ${a * x + b}. What is my number?`,
        expected: x,
        type: "numeric",
        hints: [`Write it as ${a} x plus ${b} equals ${a * x + b}.`, `Take ${b} from both sides, then divide by ${a}.`],
        explanation: `${a} x equals ${a * x}, so the number is ${x}.`,
        mis: [[fmt((a * x + 2 * b) / a), "m-transpose-no-sign"]],
      };
    },
  },
  {
    id: "le-consecutive",
    lessonId: EQUATIONS,
    conceptId: "word-problems",
    make(r) {
      const n = r.int(5, 60);
      return {
        prompt: `Two consecutive numbers add up to ${2 * n + 1}. What is the smaller number?`,
        expected: n,
        type: "numeric",
        hints: [`Call them x and x plus 1.`, `So 2 x plus 1 equals ${2 * n + 1}.`],
        explanation: `2 x equals ${2 * n}, so x is ${n}. The numbers are ${n} and ${n + 1}.`,
        mis: [[n + 0.5, "m-same-unknown"]],
      };
    },
  },

  // Mensuration (shapes are described in words; no figures)
  {
    id: "ms-rect-perimeter",
    lessonId: MENSURATION,
    conceptId: "perimeter-area",
    make(r) {
      const l = r.int(5, 30);
      const b = r.int(2, l - 1);
      const what = r.pick(["field", "garden", "playground", "farm"]);
      return {
        prompt: `A rectangular ${what} is ${l} metres long and ${b} metres wide. How many metres of fence go all the way around it?`,
        expected: 2 * (l + b),
        type: "numeric",
        hints: [`A fence goes around the edge: add all four sides.`],
        explanation: `${l} plus ${b} plus ${l} plus ${b} is ${2 * (l + b)} metres.`,
        mis: [
          [l * b, "m-area-perimeter-swap"],
          [l + b, "m-perimeter-two-sides"],
        ],
      };
    },
  },
  {
    id: "ms-rect-area",
    lessonId: MENSURATION,
    conceptId: "perimeter-area",
    make(r) {
      const l = r.int(3, 15);
      const b = r.int(2, l);
      const square = l === b;
      return {
        prompt: square
          ? `A square floor has sides of ${l} metres. How many square metres of tiles cover it?`
          : `A floor is ${l} metres long and ${b} metres wide. How many square metres of tiles cover it?`,
        expected: l * b,
        type: "numeric",
        hints: [`Tiles cover the space inside, so find the area.`, `Multiply the length by the breadth.`],
        explanation: `${l} times ${b} is ${l * b} square metres.`,
        mis: [[2 * (l + b), "m-area-perimeter-swap"]],
      };
    },
  },
  {
    id: "ms-triangle",
    lessonId: MENSURATION,
    conceptId: "triangle-parallelogram",
    make(r) {
      const base = r.int(2, 15) * 2;
      const h = r.int(3, 20);
      return {
        prompt: `A triangle has a base of ${base} centimetres and a height of ${h} centimetres. What is its area in square centimetres?`,
        expected: (base * h) / 2,
        type: "numeric",
        hints: [`Multiply the base by the height.`, `A triangle is half of that.`],
        explanation: `${base} times ${h} is ${base * h}, and half of that is ${(base * h) / 2} square centimetres.`,
        mis: [[base * h, "m-triangle-no-half"]],
      };
    },
  },
  {
    id: "ms-parallelogram",
    lessonId: MENSURATION,
    conceptId: "triangle-parallelogram",
    make(r) {
      const base = r.int(3, 20);
      const h = r.int(2, 15);
      return {
        prompt: `A parallelogram has a base of ${base} metres and a height of ${h} metres. What is its area in square metres?`,
        expected: base * h,
        type: "numeric",
        hints: [`The area of a parallelogram is base times height.`],
        explanation: `${base} times ${h} is ${base * h} square metres.`,
      };
    },
  },
  {
    id: "ms-trapezium",
    lessonId: MENSURATION,
    conceptId: "trapezium",
    make(r) {
      const a = r.int(3, 15);
      const b = a + r.int(1, 10);
      let h = r.int(2, 12);
      if (((a + b) * h) % 2 === 1) h += 1;
      return {
        prompt: `A trapezium has parallel sides of ${a} and ${b} metres, and a height of ${h} metres. What is its area in square metres?`,
        expected: ((a + b) * h) / 2,
        type: "numeric",
        hints: [`Add the parallel sides: ${a} plus ${b}.`, `Multiply by the height, then take half.`],
        explanation: `${a} plus ${b} is ${a + b}. ${a + b} times ${h} is ${(a + b) * h}, and half of that is ${((a + b) * h) / 2} square metres.`,
        mis: [[(a + b) * h, "m-trapezium-no-half"]],
      };
    },
  },
  {
    id: "ms-volume",
    lessonId: MENSURATION,
    conceptId: "cuboid",
    make(r) {
      const l = r.int(2, 12);
      const b = r.int(2, 10);
      const h = r.int(2, 8);
      const what = r.pick(["box", "brick", "water tank", "fish tank"]);
      const unit = what === "water tank" ? "metres" : "centimetres";
      return {
        prompt: `A ${what} is ${l} ${unit} long, ${b} ${unit} wide and ${h} ${unit} high. What is its volume in cubic ${unit}?`,
        expected: l * b * h,
        type: "numeric",
        hints: [`Multiply length, breadth and height.`],
        explanation: `${l} times ${b} is ${l * b}, and ${l * b} times ${h} is ${l * b * h} cubic ${unit}.`,
        mis: [[l + b + h, "m-volume-add"]],
      };
    },
  },
  {
    id: "ms-surface",
    lessonId: MENSURATION,
    conceptId: "cuboid",
    make(r) {
      const l = r.int(3, 12);
      const b = r.int(2, 10);
      const h = r.int(2, 8);
      const sa = 2 * (l * b + b * h + l * h);
      return {
        prompt: `A box is ${l} centimetres long, ${b} centimetres wide and ${h} centimetres high. How many square centimetres of paper cover it exactly?`,
        expected: sa,
        type: "numeric",
        hints: [`Find the area of the top, the front and one end.`, `Each face has a matching opposite face, so double the total.`],
        explanation: `The top is ${l * b}, the front is ${l * h} and the end is ${b * h}. Together that is ${l * b + l * h + b * h}, and doubling gives ${sa} square centimetres.`,
        mis: [[l * b * h, "m-surface-as-volume"]],
      };
    },
  },
  // Class 9 and 10 mathematics (lib/practice/mathSenior.ts)
  ...SENIOR_MATH_TEMPLATES,
  // Class 8 science and CBSE AI (lib/practice/scienceAi.ts)
  ...SCIENCE_AI_TEMPLATES,
];

// ---------- building questions ----------

/** "3/4" -> 0.75 as well as "0.25" -> 0.25, so fraction answers are compared by value. */
const numOf = (x: number | string) => {
  if (typeof x === "number") return x;
  const [a, b] = x.split("/");
  return b === undefined ? Number.parseFloat(a) : Number.parseFloat(a) / Number.parseFloat(b);
};

/** Turn a draft into a Question; drop misconception answers that clash with the right one. */
function finalize(t: Template, seed: number, d: Draft): Question {
  const expected = typeof d.expected === "number" ? fmt(d.expected) : d.expected;
  const seen = new Set<string>([expected]);
  const misconceptionAnswers = (d.mis ?? [])
    .map(([answer, misconceptionId]) => ({ answer: typeof answer === "number" ? fmt(answer) : answer, misconceptionId }))
    .filter((m) => {
      if (seen.has(m.answer)) return false;
      if (d.type === "numeric") {
        const a = numOf(m.answer);
        const e = numOf(expected);
        if (!Number.isFinite(a) || (a < 0 && !d.signed) || Math.abs(a - e) < 0.3) return false;
      }
      seen.add(m.answer);
      return true;
    });
  return {
    id: `gen-${t.id}-${seed}`,
    conceptId: t.conceptId,
    prompt: d.prompt,
    expected,
    accept: d.accept ?? [],
    ...(d.reject?.length ? { reject: d.reject } : {}),
    type: d.type,
    ...(d.tolerance !== undefined ? { tolerance: d.tolerance } : {}),
    hints: d.hints,
    explanation: d.explanation,
    misconceptionAnswers,
  };
}

const GEN_ID = /^gen-(.+)-(\d+)$/;

export function isGeneratedId(id: string): boolean {
  return GEN_ID.test(id);
}

/** Rebuild a generated question from its id ("gen-pct-of-number-1234"), for resume. */
export function resolveGenerated(id: string, lessonId: string): Question | undefined {
  const m = GEN_ID.exec(id);
  if (!m) return undefined;
  const t = TEMPLATES.find((x) => x.id === m[1] && x.lessonId === lessonId);
  return t ? buildQuestion(t, Number(m[2])) : undefined;
}

/** Build a question from one template. Same seed -> same question. */
export function buildQuestion(t: Template, seed: number): Question {
  return finalize(t, seed, t.make(seededRng(seed)));
}

export function templatesFor(lessonId: string, conceptId?: string): Template[] {
  return TEMPLATES.filter((t) => t.lessonId === lessonId && (!conceptId || t.conceptId === conceptId));
}

/** A fresh question for a concept, or null when no template exists. Same seed -> same question. */
export function generateQuestion(lessonId: string, conceptId: string, seed: number): Question | null {
  const ts = templatesFor(lessonId, conceptId);
  if (ts.length === 0) return null;
  const r = seededRng(seed);
  const t = ts[Math.floor(r.next() * ts.length)];
  return finalize(t, seed, t.make(r));
}

/**
 * A question that targets a misconception: prefers templates that can
 * detect the same misconception again, with new numbers.
 */
export function generateForMisconception(
  lessonId: string,
  conceptId: string,
  misconceptionId: string,
  seed: number,
): Question | null {
  for (let i = 0; i < 12; i++) {
    const q = generateQuestion(lessonId, conceptId, seed + i * 7919);
    if (q && q.misconceptionAnswers.some((m) => m.misconceptionId === misconceptionId)) return q;
  }
  return generateQuestion(lessonId, conceptId, seed);
}
