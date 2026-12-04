// "Solve with me": the student works a linear equation out loud, one step at
// a time, and VaaNi acts as a patient scribe (pure, testable).
//
// The student can say what to do ("subtract 3 from both sides", "take 3 to the
// other side", "divide by 2") and VaaNi writes the new line, or say the new line
// ("2 x equals 8") and VaaNi checks it is still equal to the one before. When a
// line is wrong, VaaNi names the likely mistake at that exact step (sign not
// changed, only one side, divided the wrong way, an arithmetic slip) and gives
// a hint for that step only. It never just gives the answer unless asked.

import {
  coef,
  degree,
  evalExact,
  parseEquation,
  peq,
  pscale,
  psub,
  sayMath,
  padd,
  sayEquation,
  sayPoly,
  showEquation,
  speechToMath,
  trim,
  type Equation,
  type Poly,
} from "@/lib/math/expr";
import { ONE, ZERO, div, eq, isZero, mul, neg, rat, sayRat, sub, toNum, type Rat } from "@/lib/math/rational";
import { labText } from "./text";

export type Solution = { kind: "one"; x: Rat } | { kind: "all" } | { kind: "none" };

export interface Line {
  eq: Equation;
  /** What was done to reach this line, said aloud ("Subtract 3 from both sides"). */
  how: string;
}

export interface SolveState {
  /** The problem as the student or lesson gave it ("3(x - 2) = 12"). */
  startText: string;
  /** The letter the student used for the unknown, when it wasn't x ("y"). */
  renamed?: string;
  hasBrackets: boolean;
  lines: Line[];
  solution: Solution;
  mistakes: number;
  hints: number;
  /** How many hints were given on the current line (first a question, then the step). */
  hintLevel: number;
  done: boolean;
}

export type MistakeId =
  | "sign-not-changed"
  | "one-side-only"
  | "divide-wrong-way"
  | "divide-upside-down"
  | "subtract-instead-of-divide"
  | "divide-not-every-term"
  | "multiply-wrong-way"
  | "arithmetic"
  | "bracket-not-every-term"
  | "not-equal"
  | "wrong-answer";

export interface Feedback {
  ok: boolean;
  speech: string;
  mistake?: MistakeId;
}

// ---- reading equations ----------------------------------------------------------

/** Normal form: both sides as polynomials of degree ≤ 1. */
export function solutionOf(e: Equation): Solution {
  const d = psub(e.left, e.right); // (a - c) x + (b - d) = 0
  const a = coef(d, 1);
  const b = coef(d, 0);
  if (isZero(a)) return isZero(b) ? { kind: "all" } : { kind: "none" };
  return { kind: "one", x: div(neg(b), a) };
}

const sameSolution = (s: Solution, t: Solution) =>
  s.kind === t.kind && (s.kind !== "one" || (t.kind === "one" && eq(s.x, t.x)));

/**
 * The equation as maths text: "Solve: 2y + 3 = 7, please" -> "2x + 3 = 7"
 * (renamed "y"). A single unknown with another letter is renamed x, so a
 * student or judge who writes 2a + 3 = 7 isn't turned away.
 */
export function problemText(raw: string): { m: string; renamed?: string } {
  let m = speechToMath(raw)
    .replace(/^(?:solve|find x|find the value of x)(?: with me)?\s*(?:for x\s*)?:?\s*(?:(?:if|when|in)\s+)?/, "")
    .replace(/\s+(?:please|for x|for me|thanks|thank you)$/, "")
    .trim();
  const letters = new Set(m.match(/[a-z]/g) ?? []);
  if (letters.size === 1 && !letters.has("x")) {
    const [v] = letters;
    // only when the letter stands alone as a variable (not part of a word)
    if (!new RegExp(`[a-z]${v}|${v}[a-z]`).test(m)) {
      m = m.replace(new RegExp(v, "g"), "x");
      return { m, renamed: v };
    }
  }
  return { m };
}

export function readEquation(raw: string): { eq: Equation; brackets: boolean; renamed?: string } | { error: string } | null {
  const { m, renamed } = problemText(raw);
  if (!m.includes("=")) return null;
  if (/[a-wyz]/i.test(m)) return null;
  const r = parseEquation(m);
  if (!r.ok) return r.error === "not maths" || r.error === "not an equation" ? null : { error: r.error };
  if (degree(r.value.left) > 1 || degree(r.value.right) > 1)
    return { error: "Solve with me works with linear equations for now, where x has no powers. For curves, try the audio graphs." };
  return { eq: r.value, brackets: m.includes("("), renamed };
}

export function startSolve(text: string): SolveState | { error: string } | null {
  const r = readEquation(text);
  if (!r) {
    // "solve 2x + 3": helpful, rather than "I didn't understand"
    const { m } = problemText(text);
    if (/^solve\b/i.test(text.trim()) && /x/.test(m)) {
      const n = (m.match(/=/g) ?? []).length;
      if (n === 0) return { error: "That has no equals sign, so there's nothing to solve yet. Say a whole equation, like solve 2 x plus 3 equals 7." };
      if (n > 1) return { error: "Let's take one equation at a time. Say just one, like solve 2 x plus 3 equals 7." };
    }
    return null;
  }
  if ("error" in r) return r;
  const solution = solutionOf(r.eq);
  if (degree(psub(r.eq.left, r.eq.right)) === 0)
    return { error: solution.kind === "all" ? "Both sides are always equal, so every x works. Try an equation with one answer." : "Those sides can never be equal, so there is no answer. Try another equation." };
  return {
    startText: tidyStart(text),
    ...(r.renamed ? { renamed: r.renamed } : {}),
    hasBrackets: r.brackets,
    lines: [{ eq: r.eq, how: "start" }],
    solution,
    mistakes: 0,
    hints: 0,
    hintLevel: 0,
    done: isSolved(r.eq),
  };
}

const tidyStart = (t: string) => problemText(t).m.replace(/\s+/g, " ").trim();
export const current = (s: SolveState) => s.lines[s.lines.length - 1].eq;

/** x = v (either way round). */
export function isSolved(e: Equation): boolean {
  const xOnly = (p: Poly) => degree(p) === 1 && eq(coef(p, 1), ONE) && isZero(coef(p, 0));
  return (xOnly(e.left) && degree(e.right) === 0) || (xOnly(e.right) && degree(e.left) === 0);
}

/** How many terms are written: a rough measure of "simpler". */
const size = (e: Equation) =>
  [e.left, e.right].reduce((n, p) => n + trim(p).filter((c) => !isZero(c)).length, 0) +
  (degree(e.left) === 1 && degree(e.right) === 1 ? 2 : 0) +
  [e.left, e.right].reduce((n, p) => n + trim(p).filter((c) => c.d !== 1).length, 0);

/** The number beside the x term grew: "add 3" to 2x + 3 = 11 gives 2x + 6 = 14. */
function awayFromX(before: Equation, after: Equation): boolean {
  const xConst = (e: Equation) => {
    const left = !isZero(coef(e.left, 1));
    const right = !isZero(coef(e.right, 1));
    if (left === right) return null;
    return Math.abs(toNum(coef(left ? e.left : e.right, 0)));
  };
  const a = xConst(before);
  const b = xConst(after);
  return a !== null && b !== null && b > a;
}

// ---- understanding a step ----------------------------------------------------------

export type StepInput =
  | { kind: "op"; op: "add" | "sub" | "mul" | "div"; value: Poly }
  | { kind: "move"; term: Poly }
  | { kind: "expand" }
  | { kind: "line"; eq: Equation }
  | { kind: "hint" }
  | { kind: "read" }
  | { kind: "all" }
  | { kind: "undo" }
  | { kind: "check" }
  | { kind: "answer" }
  | { kind: "restart" };

const termPoly = (s: string): Poly | null => {
  const t = s.replace(/\s+/g, "");
  const m = t.match(/^(-?\d+(?:\.\d+)?(?:\/\d+)?)?(x)?$/);
  if (!m || (!m[1] && !m[2])) return null;
  const [n, d] = (m[1] ?? "1").replace(/^-$/, "-1").split("/");
  const num = Number(n);
  const value = d ? rat(num * 1e6, Number(d) * 1e6) : rat(Math.round(num * 1e6), 1e6);
  return m[2] ? [ZERO, value] : [value];
};

/** Understands a step. Returns null when the words aren't a step. */
// Steps said in Hindi or Gujarati (script or Roman letters), turned into the English
// phrase before number words are read: "5 घटाओ", "dono taraf se 5 ghatao",
// "2 से भाग दो", "બંને બાજુથી 5 બાદ કરો", "2 વડે ભાગો".
const BOTH_IN = String.raw`(?:दोनों (?:तरफ|ओर|पक्षों|साइड) (?:से|में)|dono (?:taraf|or|side) (?:se|me|mein)|બંને બાજુ(?:થી|એ|માંથી|માં)?|banne baju(?:thi|e)?)`;
const INDIC_STEPS: [RegExp, string][] = [
  [/^(.+?) (?:को |ko |ને |ne )?(?:घटाओ|घटा दो|घटाइए|घटाएं|ghatao|ghata do|ghatayein|બાદ કરો|બાદ કર|ઓછા કરો|baad karo|bad karo|ocha karo)$/, "subtract $1 from both sides"],
  [/^(.+?) (?:को |ko |ને |ne )?(?:जोड़ो|जोडो|जोड़ दो|जोड दो|जोड़िए|मिलाओ|jodo|jod do|milao|ઉમેરો|ઉમેર|umero|umer)$/, "add $1 to both sides"],
  [/^(.+?) (?:से |se |વડે |થી |vade |thi )(?:भाग दो|भाग करो|भाग|bhag do|bhaag do|bhag karo|divide karo|ભાગો|ભાગાકાર કરો|bhago)$/, "divide both sides by $1"],
  [/^(.+?) (?:से |se |વડે |થી |vade |thi )(?:गुणा करो|गुणा|guna karo|gunaa karo|multiply karo|ગુણો|ગુણાકાર કરો|guno)$/, "multiply both sides by $1"],
  [/^(?:कोष्ठक खोलो|ब्रैकेट खोलो|bracket kholo|koshthak kholo|કૌંસ ખોલો|kauns kholo)$/, "open the brackets"],
  [/^(?:संकेत|मदद|sanket|madad|સંકેત|મદદ|madad karo)$/, "hint"],
];
function fromIndic(c: string): string {
  let t = c
    .replace(/\b(?:बराबर|barabar|બરાબર|braabar)\b|(?:^|\s)(?:बराबर|બરાબર)(?=\s|$)/g, " equals ")
    .replace(/\s(?:है|छे|che|hai)$/, "")
    .replace(/\s+/g, " ")
    .trim();
  t = t.replace(new RegExp(`^${BOTH_IN} `), "").replace(new RegExp(` ${BOTH_IN}$`), "");
  for (const [re, en] of INDIC_STEPS) if (re.test(t)) return t.replace(re, en);
  return t;
}

export function parseStep(raw: string): StepInput | null {
  const c = fromIndic(raw.toLowerCase().replace(/\s+/g, " ").trim())
    // A full stop ends a sentence, but a decimal point ("x = 6.5") must stay.
    .replace(/[?!,]|\.(?!\d)|(?<!\d)\./g, " ")
    .replace(/\s+/g, " ")
    .trim();
  if (/^(?:hint|help|clue|give me a hint|what next|what now|what do i do|what should i do|next step|i am stuck|i'm stuck|stuck)$/.test(c)) return { kind: "hint" };
  if (/^(?:read|read it|read the line|repeat|again|where am i|what is it now|current line|say it again)$/.test(c)) return { kind: "read" };
  if (/^(?:read all|all steps|read all steps|read my working|my working|working|all lines)$/.test(c)) return { kind: "all" };
  if (/^(?:undo|undo that|take it back|go back|back|oops|scratch that)$/.test(c)) return { kind: "undo" };
  if (/^(?:check|check it|check my answer|is it right|verify)$/.test(c)) return { kind: "check" };
  if (/^(?:show (?:me )?the answer|tell me the answer|give up|i give up|just tell me|solve it|solve it for me)$/.test(c)) return { kind: "answer" };
  if (/^(?:start again|start over|restart|from the start|from the beginning)$/.test(c)) return { kind: "restart" };
  if (/^(?:open (?:the )?brackets?|expand(?: (?:the )?brackets?)?|remove (?:the )?brackets?|multiply out(?: the brackets?)?)$/.test(c)) return { kind: "expand" };

  const t = labText(c)
    .replace(/\b(?:minus|negative) (\d)/g, "-$1")
    .replace(/\b(\d+) (?=x\b)/g, "$1")
    .replace(/\b(?:ex|eks)\b/g, "x")
    .replace(/\bthe (?=\d|x|-)/g, "")
    // the reason repeated from a hint: "multiply both sides by 2 to clear the fractions"
    .replace(/ (?:to|so as to|in order to) (?:clear|get rid of|remove|cancel)(?: all)?(?: the)? (?:fractions?|decimals?|denominators?|bottoms?)$/, "");
  const TERM = String.raw`(-?\d+(?:\.\d+)?(?:/\d+)?x?|x)`;
  const BOTH = String.raw`(?: (?:from|to|on|with|for) (?:both|each) sides?| both sides?| on both sides| from each side)?`;
  let m: RegExpMatchArray | null;
  if ((m = t.match(new RegExp(`^(?:subtract|take away|minus|remove|take off|take)(?: off)? ${TERM}${BOTH}$`)))) return op("sub", m[1]);
  if ((m = t.match(new RegExp(`^(?:add|plus|put)(?: on)? ${TERM}${BOTH}$`)))) return op("add", m[1]);
  // "minus 5 from both sides" (read as -5), "+5 on both sides"
  const BOTH_REQ = String.raw`(?: (?:from|to|on|with|for) (?:both|each) sides?| both sides?| on both sides| from each side)`;
  if ((m = t.match(new RegExp(`^- ?(\\d+(?:\\.\\d+)?(?:/\\d+)?x?|x)${BOTH_REQ}$`)))) return op("sub", m[1]);
  if ((m = t.match(new RegExp(`^\\+ ?(\\d+(?:\\.\\d+)?(?:/\\d+)?x?|x)${BOTH_REQ}$`)))) return op("add", m[1]);
  if (/^(?:halve|half)(?: both sides| each side| everything)?$/.test(t)) return op("div", "2");
  if (/^double(?: both sides| each side| everything)?$/.test(t)) return op("mul", "2");
  if ((m = t.match(new RegExp(`^(?:divide|divide both sides|divide each side|divide everything|share)(?: both sides| each side)? by ${TERM}$`)))) return op("div", m[1]);
  if ((m = t.match(new RegExp(`^(?:multiply|multiply both sides|multiply each side|multiply everything|times)(?: both sides| each side)?(?: by)? ${TERM}$`)))) return op("mul", m[1]);
  if ((m = t.match(new RegExp(`^(?:move|take|bring|shift|transpose|send|carry)(?: the)? (?:plus |\\+ ?)?${TERM}(?: (?:to|across|over|on)(?: to)?(?: the)?(?: other side| right(?: side)?| left(?: side)?| right hand side| left hand side| rhs| lhs)?| across| over)?$`)))) {
    const term = termPoly(m[1]);
    return term ? { kind: "move", term } : null;
  }
  // A new line of working: "2 x equals 8", "x = 4", "so x is 4".
  const line = readEquation(c.replace(/^(?:so|then|now|that gives|which gives|i get|i got|we get|answer is|the answer is|it is|it's)\s+/, ""));
  if (line && !("error" in line)) return { kind: "line", eq: line.eq };
  // "the answer is 4", or just "4" when asked for x
  if ((m = t.match(/^(?:(?:the answer is|answer|it is|x is|so x is) )?(-?\d+(?:\.\d+)?(?:\/\d+)?)$/))) {
    const p = termPoly(m[1]);
    if (p) return { kind: "line", eq: { left: [ZERO, ONE], right: p } };
  }
  return null;
}

function op(kind: "add" | "sub" | "mul" | "div", term: string): StepInput | null {
  const value = termPoly(term);
  return value ? { kind: "op", op: kind, value } : null;
}

// ---- saying things -------------------------------------------------------------------

const sayTerm = (p: Poly) => sayPoly(p);
const opWords = (o: "add" | "sub" | "mul" | "div", v: Poly) =>
  o === "add"
    ? `Add ${sayTerm(v)} to both sides`
    : o === "sub"
      ? `Subtract ${sayTerm(v)} from both sides`
      : o === "mul"
        ? `Multiply both sides by ${sayTerm(v)}`
        : `Divide both sides by ${sayTerm(v)}`;

export const sayLine = (e: Equation) => sayEquation(e).replace(/^1 x\b/, "x");
export const showLine = (e: Equation) => showEquation(e);

function applyOp(e: Equation, o: "add" | "sub" | "mul" | "div", v: Poly): Equation {
  if (o === "add") return { left: padd(e.left, v), right: padd(e.right, v) };
  if (o === "sub") return { left: psub(e.left, v), right: psub(e.right, v) };
  const k = coef(v, 0);
  return o === "mul" ? { left: pscale(e.left, k), right: pscale(e.right, k) } : { left: pscale(e.left, div(ONE, k)), right: pscale(e.right, div(ONE, k)) };
}

// ---- hints ---------------------------------------------------------------------------

const lcmDen = (e: Equation) => {
  const g = (a: number, b: number): number => (b ? g(b, a % b) : a);
  return [...e.left, ...e.right].reduce((l, c) => (l * c.d) / g(l, c.d), 1);
};

/** The next sensible step for this line, as [a guiding question, the step itself]. */
export function nextStep(s: SolveState): [string, string] {
  const e = current(s);
  if (s.hasBrackets && s.lines.length === 1)
    return ["What happens to the number in front of the bracket?", "Open the brackets first: multiply every term inside by the number outside. Say open the brackets."];
  const L = lcmDen(e);
  if (L > 1) {
    // Typed as decimals (1.2x = 3.6): clear them with 10 or 100, as in school.
    const ten = /\d\.\d/.test(s.startText) ? [10, 100, 1000].find((p) => p % L === 0) : undefined;
    if (ten) return ["There are decimals. What could you multiply by to get whole numbers?", `Multiply both sides by ${ten} to clear the decimals.`];
    return ["There are fractions. What number would clear all the bottoms?", `Multiply both sides by ${L} to clear the fractions.`];
  }
  const a = coef(e.left, 1);
  const b = coef(e.left, 0);
  const c = coef(e.right, 1);
  const d = coef(e.right, 0);
  if (!isZero(a) && !isZero(c)) {
    const t: Poly = [ZERO, c];
    return ["There are x terms on both sides. How can you get them all on one side?", `Get the x terms together: ${opWords(c.n > 0 ? "sub" : "add", [ZERO, c.n > 0 ? c : neg(c)]).toLowerCase()}. Or say move ${sayTerm(t)} to the left.`];
  }
  // x is on one side now
  const xSide = isZero(a) ? { k: c, n: d, other: b, where: "right" } : { k: a, n: b, other: d, where: "left" };
  if (!isZero(xSide.n)) {
    const plus = xSide.n.n > 0;
    const abs = plus ? xSide.n : neg(xSide.n);
    return [
      `Which number is ${plus ? "added to" : "taken away from"} the x term?`,
      `${plus ? "Subtract" : "Add"} ${sayRat(abs)} ${plus ? "from" : "to"} both sides.`,
    ];
  }
  if (!eq(xSide.k, ONE)) {
    if (xSide.k.d !== 1) return ["x is being divided. What undoes dividing?", `Multiply both sides by ${xSide.k.d}.`];
    return [`x is multiplied by ${sayRat(xSide.k)}. What undoes multiplying?`, `Divide both sides by ${sayRat(xSide.k)}.`];
  }
  return ["You have x on its own.", "You've solved it. Say check to put your answer back in."];
}

// ---- spotting the mistake -------------------------------------------------------------

interface Wrong {
  eq: Equation;
  mistake: MistakeId;
  say: string;
}

/** Common wrong next lines for this line, each with the mistake it shows. */
export function likelyMistakes(e: Equation): Wrong[] {
  const out: Wrong[] = [];
  const sides: ("left" | "right")[] = ["left", "right"];
  for (const side of sides) {
    const other = side === "left" ? "right" : "left";
    const p = e[side];
    for (const k of [0, 1]) {
      const c = coef(p, k);
      if (isZero(c)) continue;
      // only move the term that isn't the x term we're isolating
      if (k === 1 && (isZero(coef(e.left, 1)) || isZero(coef(e.right, 1)))) continue;
      const t: Poly = k === 0 ? [c] : [ZERO, c];
      const said = sayTerm(t);
      const kept = { [side]: psub(p, t), [other]: padd(e[other], t) } as unknown as Equation;
      out.push({
        eq: kept,
        mistake: "sign-not-changed",
        say: `You moved ${said} to the other side but kept its sign. When a term changes side, its sign changes too: plus becomes minus, minus becomes plus.`,
      });
      const oneSide = { [side]: psub(p, t), [other]: e[other] } as unknown as Equation;
      out.push({
        eq: oneSide,
        mistake: "one-side-only",
        say: `You took ${said} away from the ${side} side only. Whatever you do to one side, you must do to the other, or the scale tips.`,
      });
    }
  }
  // a x = d style: dividing mistakes
  const a = coef(e.left, 1);
  const b = coef(e.left, 0);
  const d = coef(e.right, 0);
  if (!isZero(a) && isZero(coef(e.right, 1)) && !eq(a, ONE)) {
    const x: Poly = [ZERO, ONE];
    if (isZero(b)) {
      if (a.d === 1) {
        out.push({ eq: { left: x, right: [mul(d, a)] }, mistake: "divide-wrong-way", say: `${sayRat(a)} x means ${sayRat(a)} times x. To undo times, divide both sides by ${sayRat(a)}; don't multiply.` });
        if (!isZero(d))
          out.push({ eq: { left: x, right: [div(a, d)] }, mistake: "divide-upside-down", say: `You divided ${sayRat(a)} by ${sayRat(d)}. Divide the other way round: ${sayRat(d)} divided by ${sayRat(a)}.` });
        out.push({ eq: { left: x, right: [sub(d, a)] }, mistake: "subtract-instead-of-divide", say: `${sayRat(a)} x means ${sayRat(a)} times x, not ${sayRat(a)} plus x. So divide by ${sayRat(a)} instead of taking it away.` });
        out.push({ eq: { left: x, right: [d] }, mistake: "one-side-only", say: `You divided the left side by ${sayRat(a)} but not the right. Divide both sides.` });
      } else {
        // x / k = d
        const k = rat(a.d, a.n);
        out.push({ eq: { left: x, right: [div(d, k)] }, mistake: "multiply-wrong-way", say: `x divided by ${sayRat(k)} is undone by multiplying by ${sayRat(k)}, not dividing.` });
      }
    } else {
      // a x + b = d: divided before taking b away, and forgot to divide b
      out.push({
        eq: { left: [b, ONE], right: [div(d, a)] },
        mistake: "divide-not-every-term",
        say: `When you divide by ${sayRat(a)}, every term must be divided, including the ${sayRat(b)}. It's easier to take the ${sayRat(b.n < 0 ? neg(b) : b)} away first.`,
      });
    }
  }
  return out.filter((w) => !sameSolution(solutionOf(w.eq), solutionOf(e)));
}

/** Correct single steps from this line (to spot "right step, wrong sum"). */
function correctSteps(e: Equation): { eq: Equation; how: string }[] {
  const out: { eq: Equation; how: string }[] = [];
  for (const side of ["left", "right"] as const) {
    for (const k of [0, 1]) {
      const c = coef(e[side], k);
      if (isZero(c)) continue;
      const t: Poly = k === 0 ? [c] : [ZERO, c];
      out.push({ eq: applyOp(e, "sub", t), how: `move ${sayTerm(t)}` });
    }
  }
  for (const side of ["left", "right"] as const) {
    const a = coef(e[side], 1);
    if (!isZero(a) && !eq(a, ONE)) out.push({ eq: applyOp(e, "div", [a]), how: `divide by ${sayRat(a)}` });
  }
  return out;
}

const coefsEqualExceptConst = (p: Poly, q: Poly) => eq(coef(p, 1), coef(q, 1)) && !eq(coef(p, 0), coef(q, 0));

/** Why a stated line isn't equal to the line before. */
export function diagnose(prev: Equation, said: Equation, solution: Solution): Feedback {
  for (const w of likelyMistakes(prev)) {
    if (sameShape(w.eq, said)) return { ok: false, mistake: w.mistake, speech: w.say };
  }
  // Right kind of step, but a sum went wrong on one side.
  for (const c of correctSteps(prev)) {
    for (const [side, other] of [["left", "right"], ["right", "left"]] as const) {
      if (peq(c.eq[side], said[side]) && coefsEqualExceptConst(c.eq[other], said[other])) {
        return {
          ok: false,
          mistake: "arithmetic",
          speech: `Good idea to ${c.how}, but check the sum on the ${other} side: it should be ${sayPoly(c.eq[other])}, not ${sayPoly(said[other])}.`,
        };
      }
    }
  }
  if (isSolved(said) && solution.kind === "one") {
    const v = degree(said.left) === 1 ? coef(said.right, 0) : coef(said.left, 0);
    const start = prev;
    const l = evalExact(start.left, v);
    const r = evalExact(start.right, v);
    return {
      ok: false,
      mistake: "wrong-answer",
      speech: `Let's test it. If x were ${sayRat(v)}, the left side, ${sayPoly(start.left)}, would be ${sayRat(l)}, and the right side would be ${sayRat(r)}. They aren't equal, so x isn't ${sayRat(v)}. Go one step at a time: say hint if you need one.`,
    };
  }
  return {
    ok: false,
    mistake: "not-equal",
    speech: "That line isn't equal to the one before. Try saying what you do to both sides, like subtract 3 from both sides, or say hint.",
  };
}

/** Same line, allowing the sides to be swapped. */
const sameShape = (a: Equation, b: Equation) =>
  (peq(a.left, b.left) && peq(a.right, b.right)) || (peq(a.left, b.right) && peq(a.right, b.left));

// ---- applying a step ------------------------------------------------------------------

export interface StepResult {
  state: SolveState;
  speech: string;
  /** "correct" | "incorrect" | "notice" — for the transcript and sounds. */
  tone: "correct" | "incorrect" | "notice" | "neutral";
  mistake?: MistakeId;
}

function solvedWords(s: SolveState): string {
  const e = current(s);
  const v = degree(e.left) === 1 ? coef(e.right, 0) : coef(e.left, 0);
  const start = s.lines[0].eq;
  const steps = s.lines.length - 1;
  return (
    `x equals ${sayRat(v)}. Solved in ${steps} ${steps === 1 ? "step" : "steps"}${s.mistakes === 0 ? " with no slips" : ""}! ` +
    `Check: putting ${sayRat(v)} in for x, the left side is ${sayRat(evalExact(start.left, v))} and the right side is ${sayRat(evalExact(start.right, v))}. Equal, so it's right.`
  );
}

function push(s: SolveState, e: Equation, how: string, lead: string): StepResult {
  const before = current(s);
  const next: SolveState = { ...s, lines: [...s.lines, { eq: e, how }], hintLevel: 0, done: isSolved(e) };
  if (next.done) return { state: next, speech: `${lead}${solvedWords(next)}`, tone: "correct" };
  const longer = (size(e) > size(before) || awayFromX(before, e)) && !(s.hasBrackets && s.lines.length === 1);
  const warn = longer ? " Both sides are still equal, but that made it longer. Say undo to take it back, or hint." : "";
  return { state: next, speech: `${lead}${sayLine(e)}.${warn}`, tone: longer ? "notice" : "correct" };
}

export function applyStep(s: SolveState, input: StepInput): StepResult {
  const e = current(s);
  switch (input.kind) {
    case "read":
      return { state: s, speech: s.lines.length === 1 ? `Solve ${sayLine(e)}.` : `Line ${s.lines.length}: ${sayLine(e)}.`, tone: "neutral" };
    case "all":
      return {
        state: s,
        speech: s.lines.map((l, i) => (i === 0 ? `Start: ${sayLine(l.eq)}.` : `${l.how}: ${sayLine(l.eq)}.`)).join(" "),
        tone: "neutral",
      };
    case "undo":
      if (s.lines.length === 1) return { state: s, speech: `Nothing to undo. ${sayLine(e)}.`, tone: "neutral" };
      return { state: { ...s, lines: s.lines.slice(0, -1), done: false, hintLevel: 0 }, speech: `Taken back. ${sayLine(s.lines[s.lines.length - 2].eq)}.`, tone: "neutral" };
    case "restart":
      return { state: { ...s, lines: s.lines.slice(0, 1), done: false, hintLevel: 0 }, speech: `From the start: ${sayLine(s.lines[0].eq)}.`, tone: "neutral" };
    case "hint": {
      const [q, step] = nextStep(s);
      const lvl = s.hintLevel;
      return { state: { ...s, hints: s.hints + 1, hintLevel: lvl + 1 }, speech: lvl === 0 ? `${q} Say hint again for the step.` : step, tone: "notice" };
    }
    case "check": {
      if (!s.done) return { state: s, speech: `Not finished yet: ${sayLine(e)}. Keep going until x is on its own.`, tone: "notice" };
      return { state: s, speech: solvedWords(s), tone: "correct" };
    }
    case "answer": {
      if (s.solution.kind !== "one") return { state: s, speech: "This equation doesn't have a single answer.", tone: "notice" };
      const steps = workSteps(s.lines[0].eq);
      return {
        state: { ...s, done: true, lines: [...s.lines.slice(0, 1), ...steps] },
        speech: `Here is one way. ${steps.map((l) => `${l.how}: ${sayLine(l.eq)}.`).join(" ")} Try the next one yourself.`,
        tone: "notice",
      };
    }
    case "expand": {
      if (!s.hasBrackets || s.lines.length > 1) return { state: s, speech: `There are no brackets left. ${sayLine(e)}.`, tone: "notice" };
      return push(s, e, "Open the brackets", "Brackets opened: ");
    }
    case "op": {
      if (s.done) return { state: s, speech: "It's already solved. Say a new equation, or new problem.", tone: "neutral" };
      if ((input.op === "mul" || input.op === "div") && degree(input.value) > 0)
        return { state: s, speech: "Multiply or divide by a number, not by x. To move an x term, add or subtract it.", tone: "notice" };
      if ((input.op === "mul" || input.op === "div") && isZero(coef(input.value, 0)))
        return { state: s, speech: input.op === "div" ? "You can't divide by 0." : "Multiplying both sides by 0 makes everything 0 and loses the equation. Choose another number.", tone: "incorrect" };
      const next = applyOp(e, input.op, input.value);
      return push(s, next, opWords(input.op, input.value), `${opWords(input.op, input.value)}: `);
    }
    case "move": {
      if (s.done) return { state: s, speech: "It's already solved. Say a new equation, or new problem.", tone: "neutral" };
      const k = degree(input.term) === 1 ? 1 : 0;
      const val = coef(input.term, k);
      const abs = val.n < 0 ? neg(val) : val;
      // find the term on a side, either sign
      for (const side of ["left", "right"] as const) {
        const c = coef(e[side], k);
        if (!isZero(c) && (eq(c, abs) || eq(c, neg(abs)))) {
          const t: Poly = k === 0 ? [c] : [ZERO, c];
          const next = applyOp(e, "sub", t);
          const other = side === "left" ? "right" : "left";
          return push(s, next, `Move ${sayTerm(t)} to the ${other}`, `${sayTerm(t)} moves to the ${other} side and becomes ${sayTerm(t.map(neg))}: `);
        }
      }
      return { state: s, speech: `I can't find ${sayTerm(input.term)} on either side of ${sayLine(e)}.`, tone: "notice" };
    }
    case "line": {
      if (sameShape(input.eq, e)) return { state: s, speech: `That's the same as the line you have: ${sayLine(e)}. What will you do next?`, tone: "notice" };
      if (sameSolution(solutionOf(input.eq), s.solution) && degree(psub(input.eq.left, input.eq.right)) === 1)
        return push(s, input.eq, "Then", "Yes, that's still equal. ");
      const f =
        s.hasBrackets && s.lines.length === 1 && bracketSlip(e, input.eq)
          ? {
              ok: false,
              mistake: "bracket-not-every-term" as const,
              speech: "When you open a bracket, multiply every term inside by the number outside: the number as well as the x. Say open the brackets to see it.",
            }
          : diagnose(e, input.eq, s.solution);
      return { state: { ...s, mistakes: s.mistakes + 1 }, speech: f.speech, tone: "incorrect", mistake: f.mistake };
    }
  }
}

/** Opened a bracket but multiplied only the x: same x terms, a different number on one side. */
function bracketSlip(e: Equation, said: Equation): boolean {
  return (
    (peq(said.right, e.right) && coefsEqualExceptConst(said.left, e.left)) ||
    (peq(said.left, e.left) && coefsEqualExceptConst(said.right, e.right))
  );
}

/** A tidy worked solution (used for "show me the answer"). */
export function workSteps(start: Equation): Line[] {
  const out: Line[] = [];
  let e = start;
  const s0: SolveState = { startText: "", hasBrackets: false, lines: [{ eq: e, how: "start" }], solution: solutionOf(e), mistakes: 0, hints: 0, hintLevel: 0, done: false };
  let s = s0;
  for (let i = 0; i < 6 && !isSolved(e); i++) {
    const a = coef(e.left, 1);
    const b = coef(e.left, 0);
    const c = coef(e.right, 1);
    const d = coef(e.right, 0);
    const L = lcmDen(e);
    let step: StepInput;
    if (L > 1) step = { kind: "op", op: "mul", value: [rat(L)] };
    else if (!isZero(a) && !isZero(c)) step = c.n > 0 ? { kind: "op", op: "sub", value: [ZERO, c] } : { kind: "op", op: "add", value: [ZERO, neg(c)] };
    else if (isZero(a)) {
      // x on the right: swap sides for tidiness
      e = { left: e.right, right: e.left };
      s = { ...s, lines: [...s.lines, { eq: e, how: "Swap the sides" }] };
      out.push({ eq: e, how: "Swap the sides" });
      continue;
    } else if (!isZero(b)) step = b.n > 0 ? { kind: "op", op: "sub", value: [b] } : { kind: "op", op: "add", value: [neg(b)] };
    else step = { kind: "op", op: "div", value: [a] };
    void d;
    const r = applyStep(s, step);
    s = r.state;
    e = current(s);
    out.push(s.lines[s.lines.length - 1]);
  }
  return out;
}

// ---- problems -------------------------------------------------------------------------

export const SOLVE_PROBLEMS: { level: string; text: string }[] = [
  { level: "one step", text: "x + 7 = 15" },
  { level: "one step", text: "4x = 28" },
  { level: "two steps", text: "2x + 3 = 11" },
  { level: "two steps", text: "5x - 7 = 18" },
  { level: "two steps", text: "3x + 4 = -11" },
  { level: "x on both sides", text: "5x - 3 = 2x + 9" },
  { level: "x on both sides", text: "7x + 2 = 3x + 18" },
  { level: "brackets", text: "3(x - 2) = 12" },
  { level: "brackets", text: "2(x + 5) = x + 14" },
  { level: "fractions", text: "x/2 + 3 = 7" },
];

export function problemFor(n: number): string {
  return SOLVE_PROBLEMS[((n % SOLVE_PROBLEMS.length) + SOLVE_PROBLEMS.length) % SOLVE_PROBLEMS.length].text;
}

/** Said once at the start when the student's letter was renamed: "2y + 3 = 7". */
export const renameNote = (s: SolveState) =>
  s.renamed ? `You used ${s.renamed}. I'll call it x while we work, so the x we find is your ${s.renamed}. ` : "";

export const sayProblem = (s: SolveState) =>
  // In the student's own order ("5 minus 2 x equals 1", not "minus 2 x plus 5"),
  // keeping any brackets.
  (!/[a-wyz]/.test(s.startText) && sayMath(s.startText)) || sayLine(s.lines[0].eq);

export { SOLVE_HELP } from "./solveExamples";

export { SOLVE_EXAMPLES } from "./solveExamples";

export { showEquation, ZERO, toNum };
