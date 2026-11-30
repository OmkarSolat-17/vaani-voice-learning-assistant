// Step-by-step calculator: the student says a calculation and VaaNi works it
// out one step at a time ("next step", "repeat step", "why?"). Deterministic,
// exact arithmetic; every step has a reason. Spoken text avoids symbols.

export interface Step {
  say: string;
  why: string;
}

export interface Working {
  /** The problem as VaaNi understood it, in words. */
  problem: string;
  steps: Step[];
  /** Final answer in words. */
  answer: string;
  /** Numeric answer (for drills/tests). */
  value: number;
}

import { formatIndian, indianWords } from "@/lib/quiz/numbers";

const gcd = (a: number, b: number): number => (b === 0 ? Math.abs(a) : gcd(b, a % b));
const lcm = (a: number, b: number) => Math.abs(a / gcd(a, b)) * Math.abs(b);
const r2 = (x: number) => Math.round(x * 100) / 100;
/** Spoken number: "minus 3", "2.5", and big ones the Indian way: "1 lakh 50 thousand". */
const n = (x: number) => {
  const v = r2(x);
  return v < 0 ? `minus ${indianWords(-v)}` : indianWords(v);
};

const SCALE: Record<string, [number, string]> = {
  thousand: [1_000, "thousand"],
  lakh: [100_000, "lakh"],
  crore: [10_000_000, "crore"],
  million: [1_000_000, "million"],
  billion: [1_000_000_000, "billion"],
};
// A bare unit word has already become digits by the time rules run ("in lakh" -> "in 100000").
const BY_SIZE: Record<string, string> = { "1000": "thousand", "100000": "lakh", "10000000": "crore", "1000000": "million", "1000000000": "billion" };
const scaleOf = (w: string) => SCALE[BY_SIZE[w] ?? w.replace(/s$/, "").replace(/^lac$/, "lakh")];
const fr = (a: number, b: number) => `${n(a)} over ${n(b)}`;

function simplify(a: number, b: number): [number, number] {
  const g = gcd(a, b) || 1;
  const s = b < 0 ? -1 : 1;
  return [(s * a) / g, (s * b) / g];
}

function simplifySteps(a: number, b: number, what = "fraction"): Step[] {
  const g = gcd(a, b);
  if (g <= 1) return [{ say: `${fr(a, b)} is already in simplest form.`, why: `${n(a)} and ${n(b)} have no common factor except 1.` }];
  return [
    { say: `The highest common factor of ${n(a)} and ${n(b)} is ${g}.`, why: `${g} is the biggest number that divides both exactly.` },
    {
      say: `Divide both by ${g}: ${n(a)} divided by ${g} is ${n(a / g)}, and ${n(b)} divided by ${g} is ${n(b / g)}.`,
      why: `Dividing the top and bottom of a ${what} by the same number keeps its value the same.`,
    },
  ];
}

/** Multiplication broken into tens and ones, the way it's done in your head. */
function multiplySteps(a: number, b: number): Step[] {
  if (!Number.isInteger(a) || !Number.isInteger(b) || Math.abs(b) < 11 || Math.abs(a) < 11)
    return [{ say: `${n(a)} times ${n(b)} is ${n(a * b)}.`, why: "This is a times-table fact, or a quick multiplication." }];
  const tens = Math.floor(b / 10) * 10;
  const ones = b - tens;
  const steps: Step[] = [
    { say: `Split ${n(b)} into ${tens} and ${ones}.`, why: "Multiplying by tens and ones separately is easier in your head." },
    { say: `${n(a)} times ${tens} is ${n(a * tens)}.`, why: `Multiply by ${tens / 10}, then add a zero for the ten.` },
  ];
  if (ones) steps.push({ say: `${n(a)} times ${ones} is ${n(a * ones)}.`, why: "Now the ones part." });
  if (ones) steps.push({ say: `Add them: ${n(a * tens)} plus ${n(a * ones)} is ${n(a * b)}.`, why: "The two parts together make the whole multiplication." });
  return steps;
}

type Rule = { re: RegExp; make: (m: RegExpMatchArray) => Working | string };

const NUM = String.raw`(-?\d+(?:\.\d+)?)`;
const INT = String.raw`(\d+)`;

const RULES: Rule[] = [
  // Place value, Indian system: "read 150000", "1,50,000 in words"
  {
    re: new RegExp(`^(?:read|say|how (?:do (?:i|you)|to) (?:read|say)|place value(?: of)?|write) ${INT}(?: in words)?$|^${INT} in (?:words|lakhs?|the indian system)$`),
    make: (m) => {
      const v = Number(m[1] ?? m[2]);
      if (v < 1000) return { problem: `reading ${v}`, steps: [{ say: `${v} is read as ${v}.`, why: "Numbers below 1000 need no grouping." }], answer: `${v}.`, value: v };
      const grouped = formatIndian(v).split(",");
      const groupsSaid = grouped.map((g) => (/^0+$/.test(g) ? g.split("").join(" ") : String(Number(g)))).join(", then ");
      const intl = v >= 1_000_000 ? `${r2(v / 1_000_000)} million` : `${r2(v / 1000)} thousand`;
      return {
        problem: `reading ${n(v)}`,
        steps: [
          {
            say: `Group the digits from the right: the last 3, then 2 at a time. The groups are ${groupsSaid}.`,
            why: "In the Indian system, after hundreds and thousands we count in lakhs and crores, so digits are grouped in twos after the first three.",
          },
          { say: `Read each group with its name: ${indianWords(v)}.`, why: "From the left, the groups are crores, lakhs, thousands, then hundreds, tens and ones." },
          { say: `In the international system, the same number is ${intl}.`, why: "10 lakh is 1 million, and 1 crore is 10 million." },
        ],
        answer: `${formatIndian(v).replace(/,/g, " ")} is read as ${indianWords(v)}.`,
        value: v,
      };
    },
  },
  // 5 million in lakh, 2 crore in million (number words are already digits: "5000000 in lakh")
  {
    re: new RegExp(`^(?:convert )?${NUM} (?:in|to|into|in terms of) (thousands?|lakhs?|lacs?|crores?|millions?|billions?|1000|100000|10000000|1000000|1000000000)$`),
    make: (m) => {
      const v = +m[1];
      const [size, word] = scaleOf(m[2]);
      const q = r2(v / size);
      const toIndian = word === "lakh" || word === "crore";
      // Say the starting number in the *other* system: "5 million is 50 lakh".
      const from = toIndian
        ? v >= 1e9 ? `${r2(v / 1e9)} billion` : v >= 1e6 ? `${r2(v / 1e6)} million` : `${r2(v / 1000)} thousand`
        : n(v);
      const UNIT: Record<string, string> = {
        thousand: "1 thousand is 1000.",
        lakh: "1 lakh is 100 thousand.",
        crore: "1 crore is 100 lakh, which is 10 million.",
        million: "1 million is 10 lakh.",
        billion: "1 billion is 100 crore.",
      };
      return {
        problem: `${from} in ${word}`,
        steps: [
          { say: UNIT[word], why: "10 lakh make 1 million, and 1 crore is 10 million." },
          { say: `Divide: ${n(v)} divided by ${n(size)} is ${q}.`, why: `This counts how many ${word}s fit into the number.` },
        ],
        answer: `${from} is ${q} ${word}.`,
        value: q,
      };
    },
  },
  // P percent of N
  {
    re: new RegExp(`^(?:what is |find |calculate )?${NUM} percent of ${NUM}$`),
    make: (m) => {
      const p = +m[1];
      const x = +m[2];
      const prod = p * x;
      const v = prod / 100;
      return {
        problem: `${n(p)} percent of ${n(x)}`,
        steps: [
          { say: `${n(p)} percent means ${n(p)} out of 100, so we find ${n(p)} hundredths of ${n(x)}.`, why: "Percent means per hundred." },
          { say: `Multiply: ${n(x)} times ${n(p)} is ${n(prod)}.`, why: `Taking ${n(p)} hundredths is the same as multiplying by ${n(p)}, then dividing by 100.` },
          { say: `Divide by 100: ${n(prod)} divided by 100 is ${n(v)}.`, why: "Dividing by 100 moves the decimal point two places to the left." },
        ],
        answer: `${n(p)} percent of ${n(x)} is ${n(v)}.`,
        value: v,
      };
    },
  },
  // N increased / decreased by P percent; discount P percent on N
  {
    re: new RegExp(
      `^(?:${NUM} (increased|decreased|reduced|raised) by ${NUM} percent|(?:a )?${NUM} percent (discount|off|increase|decrease|profit|loss) (?:on|of|from) ${NUM})$`,
    ),
    make: (m) => {
      const x = m[1] !== undefined ? +m[1] : +m[6];
      const p = m[1] !== undefined ? +m[3] : +m[4];
      const word = m[2] ?? m[5];
      const up = /increased|raised|increase|profit/.test(word);
      const change = (x * p) / 100;
      const v = up ? x + change : x - change;
      const label = /discount|off/.test(word) ? "discount" : up ? "increase" : "decrease";
      return {
        problem: `${n(x)} ${up ? "increased" : "decreased"} by ${n(p)} percent`,
        steps: [
          { say: `First find ${n(p)} percent of ${n(x)}: ${n(x)} times ${n(p)}, divided by 100, is ${n(change)}.`, why: `The ${label} is a percentage of the starting amount, ${n(x)}.` },
          {
            say: `${up ? "Add" : "Subtract"} it: ${n(x)} ${up ? "plus" : "minus"} ${n(change)} is ${n(v)}.`,
            why: up ? "An increase is added to the original amount." : "A decrease or discount is taken away from the original amount.",
          },
        ],
        answer: `The new amount is ${n(v)}.`,
        value: v,
      };
    },
  },
  // X out of Y as a percent
  {
    re: new RegExp(`^${NUM} out of ${NUM}(?: as a percent(?:age)?| in percent| percent)?$`),
    make: (m) => {
      const a = +m[1];
      const b = +m[2];
      if (b === 0) return "You can't have something out of 0.";
      const v = (a / b) * 100;
      return {
        problem: `${n(a)} out of ${n(b)} as a percentage`,
        steps: [
          { say: `Write it as a fraction: ${fr(a, b)}.`, why: `"Out of" means divide: ${n(a)} parts of ${n(b)}.` },
          { say: `Multiply by 100: ${n(a)} times 100 is ${n(a * 100)}.`, why: "A percentage is the fraction out of 100." },
          { say: `Divide by ${n(b)}: ${n(a * 100)} divided by ${n(b)} is ${n(v)}${Number.isInteger(v * 100) ? "" : ", roughly"}.`, why: "This gives how many out of every 100." },
        ],
        answer: `${n(a)} out of ${n(b)} is ${n(v)} percent.`,
        value: v,
      };
    },
  },
  // a/b of N
  {
    re: new RegExp(`^(?:what is |find )?${INT}/${INT} of ${NUM}$`),
    make: (m) => {
      const a = +m[1];
      const b = +m[2];
      const x = +m[3];
      if (b === 0) return "A fraction can't have 0 at the bottom.";
      const part = x / b;
      const v = part * a;
      return {
        problem: `${fr(a, b)} of ${n(x)}`,
        steps: [
          { say: `Divide ${n(x)} into ${n(b)} equal parts: ${n(x)} divided by ${n(b)} is ${n(part)}.`, why: `The bottom number, ${n(b)}, tells how many equal parts.` },
          { say: `Take ${n(a)} of those parts: ${n(part)} times ${n(a)} is ${n(v)}.`, why: `The top number, ${n(a)}, tells how many parts we take.` },
        ],
        answer: `${fr(a, b)} of ${n(x)} is ${n(v)}.`,
        value: v,
      };
    },
  },
  // a/b plus/minus c/d
  {
    re: new RegExp(`^${INT}/${INT} (plus|minus|add|and|take away) ${INT}/${INT}$`),
    make: (m) => {
      const [a, b, c, d] = [+m[1], +m[2], +m[4], +m[5]];
      if (b === 0 || d === 0) return "A fraction can't have 0 at the bottom.";
      const minus = /minus|take away/.test(m[3]);
      const L = lcm(b, d);
      const A = (a * L) / b;
      const C = (c * L) / d;
      const top = minus ? A - C : A + C;
      const [sa, sb] = simplify(top, L);
      const steps: Step[] = [
        { say: `Find a common denominator for ${n(b)} and ${n(d)}: the lowest is ${L}.`, why: "We can only add or subtract fractions with the same size of parts." },
        { say: `${fr(a, b)} is ${fr(A, L)}, and ${fr(c, d)} is ${fr(C, L)}.`, why: "Multiply the top and bottom by the same number to change the size of the parts without changing the value." },
        { say: `${minus ? "Subtract" : "Add"} the tops: ${n(A)} ${minus ? "minus" : "plus"} ${n(C)} is ${n(top)}. That gives ${fr(top, L)}.`, why: "The parts are the same size now, so just count them." },
      ];
      if (sb !== L) steps.push(...simplifySteps(top, L));
      return {
        problem: `${fr(a, b)} ${minus ? "minus" : "plus"} ${fr(c, d)}`,
        steps,
        answer: `The answer is ${sb === 1 ? n(sa) : fr(sa, sb)}.`,
        value: top / L,
      };
    },
  },
  // a/b as a decimal / percent
  {
    re: new RegExp(`^(?:convert )?${INT}/${INT} (?:as an? |to an? |into an? |in )?(decimal|percent|percentage)$`),
    make: (m) => {
      const a = +m[1];
      const b = +m[2];
      if (b === 0) return "A fraction can't have 0 at the bottom.";
      const d = a / b;
      const pct = /percent/.test(m[3]);
      const steps: Step[] = [
        { say: `Divide the top by the bottom: ${n(a)} divided by ${n(b)} is ${n(d)}${Number.isInteger(d * 100) ? "" : ", roughly"}.`, why: "A fraction is a division: the top shared into the bottom number of parts." },
      ];
      if (pct) steps.push({ say: `Multiply by 100: ${n(d)} times 100 is ${n(d * 100)}.`, why: "Percent means out of 100, so multiply the decimal by 100." });
      return {
        problem: `${fr(a, b)} as a ${pct ? "percentage" : "decimal"}`,
        steps,
        answer: pct ? `${fr(a, b)} is ${n(d * 100)} percent.` : `${fr(a, b)} is ${n(d)}.`,
        value: pct ? d * 100 : d,
      };
    },
  },
  // simplify a/b, simplify ratio a to b
  {
    re: new RegExp(`^simplify (?:the )?(?:(ratio) )?${INT}(?:/| to | is to |:)${INT}$`),
    make: (m) => {
      const ratio = Boolean(m[1]);
      const a = +m[2];
      const b = +m[3];
      if (a === 0 || b === 0) return "Both numbers need to be more than 0.";
      const [sa, sb] = simplify(a, b);
      const what = ratio ? "ratio" : "fraction";
      const steps = simplifySteps(a, b, what).map((s) =>
        ratio ? { say: s.say.replace(/ over /g, " to "), why: s.why } : s,
      );
      return {
        problem: ratio ? `simplify the ratio ${n(a)} to ${n(b)}` : `simplify ${fr(a, b)}`,
        steps,
        answer: ratio ? `${n(a)} to ${n(b)} simplifies to ${sa} to ${sb}.` : `${fr(a, b)} simplifies to ${fr(sa, sb)}.`,
        value: sa / sb,
      };
    },
  },
  // profit / loss from cost and selling price
  {
    re: new RegExp(`^(?:profit|loss|profit or loss)?(?: if)? ?(?:cost|cost price|cp|bought(?: for)?) (?:is |of )?${NUM},? (?:and )?(?:selling price|sp|sold(?: for)?|sell(?: for)?|selling) (?:is |of )?${NUM}$`),
    make: (m) => {
      const cp = +m[1];
      const sp = +m[2];
      if (cp <= 0) return "The cost price needs to be more than 0.";
      const diff = sp - cp;
      if (diff === 0) return { problem: `cost ${n(cp)}, selling price ${n(sp)}`, steps: [{ say: "Selling price equals cost price.", why: "Nothing gained, nothing lost." }], answer: "No profit and no loss.", value: 0 };
      const kind = diff > 0 ? "profit" : "loss";
      const amt = Math.abs(diff);
      const pct = (amt / cp) * 100;
      return {
        problem: `cost price ${n(cp)}, selling price ${n(sp)}`,
        steps: [
          { say: `The selling price is ${diff > 0 ? "more" : "less"} than the cost price, so it's a ${kind}.`, why: "Selling for more than you paid is a profit; for less is a loss." },
          { say: `${kind === "profit" ? "Profit" : "Loss"}: ${n(Math.max(sp, cp))} minus ${n(Math.min(sp, cp))} is ${n(amt)}.`, why: "The difference between the two prices." },
          { say: `${kind === "profit" ? "Profit" : "Loss"} percent: ${n(amt)} divided by the cost price ${n(cp)}, times 100, is ${n(pct)}.`, why: "Profit and loss percent are always worked out on the cost price." },
        ],
        answer: `A ${kind} of ${n(amt)}, which is ${n(pct)} percent.`,
        value: pct,
      };
    },
  },
  // basic arithmetic
  {
    re: new RegExp(`^(?:what is )?${NUM} (plus|minus|times|multiplied by|into|divided by|by|x|\\*) ${NUM}$`),
    make: (m) => {
      const a = +m[1];
      const b = +m[3];
      const op = m[2];
      if (/divided by|^by$/.test(op)) {
        if (b === 0) return "You can't divide by 0.";
        const q = a / b;
        const steps: Step[] = Number.isInteger(a) && Number.isInteger(b) && a % b !== 0 && Math.abs(a) < 1e6
          ? [
              { say: `${n(b)} goes into ${n(a)} ${Math.trunc(a / b)} times, with ${n(a % b)} left over.`, why: `${n(b)} times ${Math.trunc(a / b)} is ${n(b * Math.trunc(a / b))}.` },
              { say: `As a decimal, ${n(a)} divided by ${n(b)} is ${n(q)}${Number.isInteger(q * 100) ? "" : ", roughly"}.`, why: "Keep dividing the remainder to get the decimal part." },
            ]
          : [{ say: `${n(a)} divided by ${n(b)} is ${n(q)}.`, why: `${n(b)} times ${n(q)} is ${n(a)}.` }];
        return { problem: `${n(a)} divided by ${n(b)}`, steps, answer: `${n(a)} divided by ${n(b)} is ${n(q)}.`, value: q };
      }
      if (/times|multiplied|into|^x$|\*/.test(op)) {
        return { problem: `${n(a)} times ${n(b)}`, steps: multiplySteps(a, b), answer: `${n(a)} times ${n(b)} is ${n(a * b)}.`, value: a * b };
      }
      const plus = op === "plus";
      const v = plus ? a + b : a - b;
      return {
        problem: `${n(a)} ${op} ${n(b)}`,
        steps: [{ say: `${n(a)} ${op} ${n(b)} is ${n(v)}.`, why: plus ? "Adding puts the two amounts together." : "Subtracting takes the second amount away from the first." }],
        answer: `${n(a)} ${op} ${n(b)} is ${n(v)}.`,
        value: v,
      };
    },
  },
];

/** Normalised text in ("15 percent of 800", "3/4 plus 1/3"), working out. */
export function solve(text: string): Working | string | null {
  const t = text
    .toLowerCase()
    .replace(/%/g, " percent")
    .replace(/×/g, " times ")
    .replace(/÷/g, " divided by ")
    .replace(/[?!]$|\.$/, "")
    .replace(/\s+/g, " ")
    .trim();
  for (const r of RULES) {
    const m = t.match(r.re);
    if (m) return r.make(m);
  }
  return null;
}

export const CALC_EXAMPLES = [
  "15 percent of 800",
  "3 quarters of 20",
  "2 thirds plus 1 quarter",
  "3 over 8 as a decimal",
  "45 out of 60 as a percent",
  "500 increased by 12 percent",
  "simplify 18 over 24",
  "cost 400, sold for 500",
  "45 times 12",
  "read 150000",
  "5 million in lakh",
];

export const CALC_HELP =
  `Step-by-step calculator. Say a calculation, like ${CALC_EXAMPLES.slice(0, 4).join(", or ")}. ` +
  "Then say next step, repeat step, why, previous step, or all steps.";
