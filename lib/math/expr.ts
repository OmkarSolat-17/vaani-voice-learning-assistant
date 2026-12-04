// Spoken and typed maths -> polynomials in x, exactly (pure, testable).
// "y equals 2 x plus 1", "3 bracket x minus 2 close bracket = 12", "x squared - 4"
// all become coefficient lists that the graph and step-checker engines share.

import { labText } from "@/lib/lab/text";
import { ONE, ZERO, add, div, eq, isZero, mul, neg, rat, sayRat, showRat, sub, toNum, type Rat } from "./rational";

/** Coefficients by power of x: [c0, c1, c2, ...]. Trailing zeros trimmed. */
export type Poly = Rat[];

export const MAX_DEGREE = 3;

export function trim(p: Poly): Poly {
  const out = p.slice();
  while (out.length > 1 && isZero(out[out.length - 1])) out.pop();
  return out.length ? out : [ZERO];
}

export const degree = (p: Poly) => {
  const t = trim(p);
  return t.length === 1 && isZero(t[0]) ? 0 : t.length - 1;
};
export const coef = (p: Poly, k: number): Rat => p[k] ?? ZERO;
export const constPoly = (r: Rat): Poly => [r];
export const isConst = (p: Poly) => trim(p).length === 1;

export function padd(a: Poly, b: Poly): Poly {
  const n = Math.max(a.length, b.length);
  return trim(Array.from({ length: n }, (_, k) => add(coef(a, k), coef(b, k))));
}
export const pneg = (a: Poly): Poly => a.map(neg);
export const psub = (a: Poly, b: Poly) => padd(a, pneg(b));
export const pscale = (a: Poly, r: Rat): Poly => trim(a.map((c) => mul(c, r)));
export function pmul(a: Poly, b: Poly): Poly {
  const out: Rat[] = Array.from({ length: a.length + b.length - 1 }, () => ZERO);
  a.forEach((x, i) => b.forEach((y, j) => (out[i + j] = add(out[i + j], mul(x, y)))));
  return trim(out);
}
export const peq = (a: Poly, b: Poly) => {
  const x = trim(a);
  const y = trim(b);
  return x.length === y.length && x.every((c, i) => eq(c, y[i]));
};
export const evalPoly = (p: Poly, x: number) => p.reduce((s, c, k) => s + toNum(c) * x ** k, 0);
export function evalExact(p: Poly, x: Rat): Rat {
  let s = ZERO;
  let pow = ONE;
  for (const c of p) {
    s = add(s, mul(c, pow));
    pow = mul(pow, x);
  }
  return s;
}

// ---- speech -> symbols ------------------------------------------------------

/**
 * "y equals 2 x plus 1" -> "y = 2x + 1". Works on typed input too; never
 * guesses at words it doesn't know (they stay and make the parse fail).
 */
export function speechToMath(raw: string): string {
  let t = raw
    .replace(/[−–—]/g, "-")
    .replace(/[×·]/g, "*")
    .replace(/÷/g, "/")
    .replace(/²/g, "^2")
    .replace(/³/g, "^3")
    .replace(/\*\*/g, "^");
  t = labText(t)
    .replace(/[?!]/g, " ")
    .replace(/\.(?!\d)/g, " ")
    // letters as speech recognisers hear them
    .replace(/\b(?:ex|eks|axe)\b/g, "x")
    .replace(/\bwhy\b/g, "y")
    .replace(/\bf of x\b|\bf\(x\)/g, "y")
    // relations and operations
    .replace(/\b(?:is equal to|is equals to|equals to|equal to|equals|equal|is)\b/g, " = ")
    .replace(/\bplus\b|\band\b/g, " + ")
    .replace(/\b(?:minus|negative)\b/g, " - ")
    .replace(/\b(?:times|multiplied by|into)\b/g, " * ")
    .replace(/\b(?:divided by|over|upon)\b/g, " / ")
    // Indian English: "x by 2" is x divided by 2; "twice x" is 2x.
    .replace(/\b(x|\d+(?:\.\d+)?) by (\d+(?:\.\d+)?)\b/g, "$1 / $2")
    .replace(/\btwice\b/g, " 2 * ")
    .replace(/\bthrice\b/g, " 3 * ")
    .replace(/\b(?:to the power of|to the power|power|raised to)\s*(\d)\b/g, "^$1")
    .replace(/\b(?:squared|square)\b/g, "^2")
    .replace(/\b(?:cubed|cube)\b/g, "^3")
    .replace(/\b(?:open (?:the )?brackets?|brackets? open|open parenthesis|left bracket)\b/g, " ( ")
    .replace(/\b(?:close (?:the )?brackets?|brackets? close|close parenthesis|right bracket)\b/g, " ) ")
    .replace(/\bbrackets?\b/g, " ( ")
    .replace(/\bhalf\b/g, " 1/2 ")
    .replace(/\s+/g, " ")
    .trim();
  // "x 2" from a recogniser hearing "x squared" is ambiguous; "2 x" is 2x.
  return t.replace(/(\d) (?=x\b)/g, "$1").replace(/\s*\^\s*/g, "^");
}

// ---- parser ------------------------------------------------------------------

type Tok = { k: "num"; v: Rat } | { k: "x" } | { k: "op"; v: string };

function tokenize(s: string): Tok[] | null {
  const out: Tok[] = [];
  let i = 0;
  while (i < s.length) {
    const ch = s[i];
    if (/\s/.test(ch)) {
      i++;
      continue;
    }
    const m = s.slice(i).match(/^\d+(?:\.\d+)?/);
    if (m) {
      const v = m[0];
      const r = v.includes(".") ? rat(Math.round(Number(v) * 1e6), 1e6) : rat(Number(v));
      out.push({ k: "num", v: r });
      i += v.length;
      continue;
    }
    if (ch === "x" || ch === "X") {
      out.push({ k: "x" });
      i++;
      continue;
    }
    if ("+-*/^()".includes(ch)) {
      out.push({ k: "op", v: ch });
      i++;
      continue;
    }
    return null;
  }
  return out;
}

class Parser {
  i = 0;
  constructor(private t: Tok[]) {}
  peek() {
    return this.t[this.i];
  }
  isOp(v: string) {
    const p = this.peek();
    return !!p && p.k === "op" && p.v === v;
  }
  expr(): Poly {
    let p = this.term();
    while (this.isOp("+") || this.isOp("-")) {
      const op = (this.t[this.i++] as { v: string }).v;
      const q = this.term();
      p = op === "+" ? padd(p, q) : psub(p, q);
    }
    return p;
  }
  term(): Poly {
    let p = this.factor();
    for (;;) {
      if (this.isOp("*")) {
        this.i++;
        p = pmul(p, this.factor());
      } else if (this.isOp("/")) {
        this.i++;
        const q = this.factor();
        if (!isConst(q) || isZero(q[0])) throw new Error("I can only divide by a number that isn't zero.");
        p = pscale(p, div(ONE, q[0]));
      } else {
        const n = this.peek();
        // implicit multiplication: 2x, 3(x - 1), (x + 1)(x - 1), x(x + 2)
        if (n && (n.k === "x" || n.k === "num" || (n.k === "op" && n.v === "("))) p = pmul(p, this.factor());
        else return p;
      }
      if (degree(p) > MAX_DEGREE) throw new Error(`I can work with powers of x up to ${MAX_DEGREE}.`);
    }
  }
  factor(): Poly {
    if (this.isOp("-")) {
      this.i++;
      return pneg(this.factor());
    }
    if (this.isOp("+")) {
      this.i++;
      return this.factor();
    }
    let base = this.primary();
    if (this.isOp("^")) {
      this.i++;
      const e = this.peek();
      if (!e || e.k !== "num" || e.v.d !== 1 || e.v.n < 0 || e.v.n > MAX_DEGREE)
        throw new Error(`I can work with powers of x up to ${MAX_DEGREE}.`);
      this.i++;
      let r: Poly = [ONE];
      for (let k = 0; k < e.v.n; k++) r = pmul(r, base);
      base = r;
    }
    return base;
  }
  primary(): Poly {
    const p = this.t[this.i++];
    if (!p) throw new Error("incomplete");
    if (p.k === "num") return [p.v];
    if (p.k === "x") return [ZERO, ONE];
    if (p.v === "(") {
      const inner = this.expr();
      // a missing close bracket at the very end is forgiven (people forget to say it)
      if (this.isOp(")")) this.i++;
      else if (this.peek()) throw new Error("unbalanced");
      return inner;
    }
    throw new Error("unexpected");
  }
}

export type ParseResult<T> = { ok: true; value: T } | { ok: false; error: string };

/** An expression in x ("2x + 1", "(x - 1)(x + 3)"). */
export function parseExpr(s: string): ParseResult<Poly> {
  const toks = tokenize(s);
  if (!toks || !toks.length) return { ok: false, error: "not maths" };
  const p = new Parser(toks);
  try {
    const v = p.expr();
    if (p.peek()) return { ok: false, error: "not maths" };
    return { ok: true, value: v };
  } catch (e) {
    const msg = e instanceof Error ? e.message : "not maths";
    return { ok: false, error: /^(?:incomplete|unbalanced|unexpected)$/.test(msg) ? "not maths" : msg };
  }
}

export interface Equation {
  left: Poly;
  right: Poly;
}

/** "2x + 3 = 11" (already in symbols). */
export function parseEquation(s: string): ParseResult<Equation> {
  const parts = s.split("=");
  if (parts.length !== 2 || !parts[0].trim() || !parts[1].trim()) return { ok: false, error: "not an equation" };
  const l = parseExpr(parts[0]);
  if (!l.ok) return l;
  const r = parseExpr(parts[1]);
  if (!r.ok) return r;
  return { ok: true, value: { left: l.value, right: r.value } };
}

// ---- writing and saying polynomials -------------------------------------------

function termText(c: Rat, k: number, first: boolean, spoken: boolean): string {
  const negc = c.n < 0;
  const abs = negc ? neg(c) : c;
  const unit = eq(abs, ONE) && k > 0;
  const num = spoken ? sayRat(abs) : showRat(abs);
  const xs = k === 0 ? "" : k === 1 ? "x" : spoken ? (k === 2 ? "x squared" : "x cubed") : `x^${k}`;
  const body =
    k === 0
      ? num
      : unit
        ? xs
        : spoken
          ? abs.d === 1
            ? `${num} ${xs}`
            : `${abs.n === 1 ? "" : `${abs.n} `}${xs} over ${abs.d}`
          : abs.d === 1
            ? `${num}${xs}`
            : `(${num})${xs}`;
  if (first) return negc ? (spoken ? `minus ${body}` : `-${body}`) : body;
  return spoken ? `${negc ? "minus" : "plus"} ${body}` : `${negc ? "-" : "+"} ${body}`;
}

function polyText(p: Poly, spoken: boolean): string {
  const t = trim(p);
  const parts: string[] = [];
  for (let k = t.length - 1; k >= 0; k--) {
    if (isZero(t[k])) continue;
    parts.push(termText(t[k], k, parts.length === 0, spoken));
  }
  return parts.length ? parts.join(" ") : "0";
}

/** "2x - 1/2", highest power first. */
export const showPoly = (p: Poly) => polyText(p, false);
/** "2 x minus 1 half". */
export const sayPoly = (p: Poly) => polyText(p, true);
export const showEquation = (e: Equation) => `${showPoly(e.left)} = ${showPoly(e.right)}`;
export const sayEquation = (e: Equation) => `${sayPoly(e.left)} equals ${sayPoly(e.right)}`;

export const linear = (a: Rat, b: Rat): Poly => trim([b, a]);
export { sub as rsub };

const SAY_WORD: Record<string, string> = { "=": "equals", "+": "plus", "-": "minus", "*": "times", "/": "over", "(": "bracket", ")": "close bracket" };

/**
 * Says maths text in the order it was written: "5 - 2x = 1" -> "5 minus 2 x
 * equals 1", "2x + 3y = 6" -> "2 x plus 3 y equals 6". Null when the text has
 * anything else in it (then say the tidied polynomial instead).
 */
export function sayMath(t: string): string | null {
  if (/[^\dxy\s+\-*/=().^]/.test(t)) return null;
  const toks = t
    .replace(/\^\s*2/g, " squared ")
    .replace(/\^\s*3/g, " cubed ")
    .replace(/([+\-*/=()])/g, " $1 ")
    .replace(/(\d)\s*([xy])/g, "$1 $2")
    .replace(/([xy])([xy])/g, "$1 $2")
    .split(/\s+/)
    .filter(Boolean);
  if (toks.some((k) => k.includes("^"))) return null;
  const out: string[] = [];
  for (let i = 0; i < toks.length; i++) {
    const [a, op, b] = [toks[i], toks[i + 1], toks[i + 2]];
    // a plain fraction of two numbers is one number: "1/2 x" -> "1 half x"
    if (/^\d+$/.test(a) && op === "/" && /^\d+$/.test(b ?? "") && toks[i - 1] !== "/" && toks[i + 3] !== "(" && Number(b) !== 0) {
      out.push(sayRat(rat(Number(a), Number(b))));
      i += 2;
      continue;
    }
    out.push(SAY_WORD[a] ?? a);
  }
  return out.join(" ");
}
