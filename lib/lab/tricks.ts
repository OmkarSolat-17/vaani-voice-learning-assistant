// Mental-maths tricks: short, named shortcuts with quick spoken drills and a
// streak. Deterministic (seeded) so the same seed always gives the same drill.

import { seededRng, type Rng } from "@/lib/practice/generators";
import { lastNumber } from "@/lib/quiz/numbers";

export interface Trick {
  id: string;
  name: string;
  /** How the trick works, in plain spoken words. */
  explain: string;
  make: (r: Rng) => Drill;
}

export interface Drill {
  ask: string;
  answer: number;
  /** The trick applied to these numbers. */
  hint: string;
}

const pct = (n: number) => `${n} percent`;

export const TRICKS: Trick[] = [
  {
    id: "times-5",
    name: "Times 5",
    explain: "To multiply by 5, multiply by 10, then halve. For 5 times 46: 460, half is 230.",
    make: (r) => {
      const x = r.int(12, 98);
      return { ask: `What is ${x} times 5?`, answer: x * 5, hint: `${x} times 10 is ${x * 10}. Half of that is ${x * 5}.` };
    },
  },
  {
    id: "times-11",
    name: "Times 11",
    explain:
      "To multiply a two-digit number by 11, add its two digits and put the sum in the middle. 11 times 32: 3 plus 2 is 5, so 352. If the sum is 10 or more, carry the 1.",
    make: (r) => {
      const x = r.int(11, 99);
      const a = Math.floor(x / 10);
      const b = x % 10;
      const s = a + b;
      const hint =
        s < 10
          ? `${a} plus ${b} is ${s}. Put ${s} between ${a} and ${b}: ${x * 11}.`
          : `${a} plus ${b} is ${s}. Put the ${s % 10} in the middle and carry the 1 to the ${a}: ${x * 11}.`;
      return { ask: `What is ${x} times 11?`, answer: x * 11, hint };
    },
  },
  {
    id: "times-9",
    name: "Times 9",
    explain: "To multiply by 9, multiply by 10, then take away the number once. 9 times 24: 240 minus 24 is 216.",
    make: (r) => {
      const x = r.int(12, 99);
      return { ask: `What is ${x} times 9?`, answer: x * 9, hint: `${x} times 10 is ${x * 10}. Take away ${x}: ${x * 9}.` };
    },
  },
  {
    id: "square-5",
    name: "Squares ending in 5",
    explain:
      "To square a number ending in 5, take the tens digit, multiply it by the next number up, and then say 25 after it. 35 squared: 3 times 4 is 12, so 1225.",
    make: (r) => {
      const t = r.int(1, 9);
      const x = t * 10 + 5;
      return { ask: `What is ${x} squared, ${x} times ${x}?`, answer: x * x, hint: `${t} times ${t + 1} is ${t * (t + 1)}. Then say 25: ${x * x}.` };
    },
  },
  {
    id: "ten-percent",
    name: "10 percent and 5 percent",
    explain:
      "10 percent is a tenth: move the decimal point one place left. 5 percent is half of 10 percent. 20 percent is double. So 15 percent is 10 percent plus 5 percent.",
    make: (r) => {
      const x = r.int(4, 90) * 20;
      const p = r.pick([10, 5, 20, 15, 30]);
      const ten = x / 10;
      const v = (x * p) / 100;
      const how =
        p === 10
          ? `10 percent is a tenth: ${v}.`
          : p === 5
            ? `10 percent is ${ten}; half of that is ${v}.`
            : p === 20
              ? `10 percent is ${ten}; double it: ${v}.`
              : p === 15
                ? `10 percent is ${ten}, 5 percent is ${ten / 2}; together ${v}.`
                : `10 percent is ${ten}; times 3 is ${v}.`;
      return { ask: `What is ${pct(p)} of ${x}?`, answer: v, hint: how };
    },
  },
  {
    id: "quarter",
    name: "25 and 50 percent",
    explain: "50 percent is half. 25 percent is a quarter: halve, then halve again. 75 percent is three quarters.",
    make: (r) => {
      const x = r.int(2, 60) * 8;
      const p = r.pick([25, 50, 75]);
      const v = (x * p) / 100;
      const hint =
        p === 50
          ? `Half of ${x} is ${v}.`
          : p === 25
            ? `Half of ${x} is ${x / 2}; half again is ${v}.`
            : `A quarter of ${x} is ${x / 4}; three of those is ${v}.`;
      return { ask: `What is ${pct(p)} of ${x}?`, answer: v, hint };
    },
  },
  {
    id: "near-hundred",
    name: "Adding 99 or 98",
    explain: "To add 99, add 100 and take away 1. To add 98, add 100 and take away 2. Round, then fix.",
    make: (r) => {
      const x = r.int(105, 880);
      const k = r.pick([99, 98, 199, 999].filter((v) => v < 1000));
      const round = k + (k === 98 ? 2 : 1);
      const fix = round - k;
      return { ask: `What is ${x} plus ${k}?`, answer: x + k, hint: `${x} plus ${round} is ${x + round}. Take away ${fix}: ${x + k}.` };
    },
  },
];

export function trickById(id: string): Trick | undefined {
  return TRICKS.find((t) => t.id === id);
}

export function drillFor(trick: Trick, seed: number): Drill {
  return trick.make(seededRng(seed));
}

/** Parse "times 11", "trick 3", "squares", "percent", … into a trick. */
export function parseTrick(text: string): Trick | null {
  const t = text.toLowerCase();
  const byNum = t.match(/\btrick (\d+)\b/) ?? t.match(/^(\d+)$/);
  if (byNum) return TRICKS[Number(byNum[1]) - 1] ?? null;
  if (/\b(11|eleven)\b/.test(t)) return trickById("times-11")!;
  if (/\btimes (9|nine)\b|\b9 times\b/.test(t)) return trickById("times-9")!;
  if (/\btimes (5|five)\b|\b5 times\b/.test(t)) return trickById("times-5")!;
  if (/squar/.test(t)) return trickById("square-5")!;
  if (/\b(25|quarter|half|50|75)\b/.test(t)) return trickById("quarter")!;
  if (/\b(10|ten|5|five) percent|\bpercent/.test(t)) return trickById("ten-percent")!;
  if (/\b99|98|ninety|adding|add\b/.test(t)) return trickById("near-hundred")!;
  return null;
}

export interface Streak {
  current: number;
  best: number;
}

export interface DrillResult {
  correct: boolean;
  streak: Streak;
  speech: string;
}

/** Grade a spoken answer (already normalised) and update the streak. */
export function gradeDrill(drill: Drill, said: string, streak: Streak): DrillResult {
  const v = lastNumber(said);
  const correct = v !== null && Math.abs(v - drill.answer) < 1e-9;
  if (!correct) {
    const next = { current: 0, best: streak.best };
    const heard = v === null ? "I didn't hear a number." : `Not quite, you said ${v}.`;
    return { correct, streak: next, speech: `${heard} ${drill.hint} The answer is ${drill.answer}.` };
  }
  const current = streak.current + 1;
  const best = Math.max(streak.best, current);
  const record = current > streak.best && current >= 3 ? " That's your best streak!" : "";
  const praise = current >= 5 ? "Brilliant" : current >= 3 ? "Great" : "Correct";
  return { correct, streak: { current, best }, speech: `${praise}! ${drill.answer}. Streak: ${current}.${record}` };
}

export const TRICKS_HELP =
  "Mental maths tricks. " +
  TRICKS.map((t, i) => `Trick ${i + 1}: ${t.name}.`).join(" ") +
  " Say a trick's name or number to learn it, then answer the questions. Say hint for help, or explain to hear the trick again.";

export const STREAK_KEY = "vaani-lab-streaks";
