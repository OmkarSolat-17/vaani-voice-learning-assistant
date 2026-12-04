// Audio Graphs: a coordinate plane you can hear (pure, testable).
//
// x is time and stereo position (left to right), y is pitch (higher is
// higher). A line sounds like a sweep; crossing the y axis knocks; touching
// or crossing the x axis rings a chime; below the x axis the tone turns
// buzzy. Students plot "y equals 2 x plus 1", find where it crosses the axes
// by ear, walk along it one step at a time, and compare two lines to find
// where they meet (a pair of linear equations). Bar charts play as tones.

import { barName, barStatWords, describeBars, type BarStat } from "./bars";
import { panFor, pitchFor, type Sound } from "./sonify";
import { labText } from "./text";
import {
  coef,
  degree,
  evalExact,
  evalPoly,
  parseEquation,
  parseExpr,
  pscale,
  psub,
  sayMath,
  sayPoly,
  showPoly,
  speechToMath,
  trim,
  type Poly,
} from "@/lib/math/expr";
import { ZERO, div, isInt, mul, neg, rat, sayNum, sayRat, sub, toNum, type Rat } from "@/lib/math/rational";

export interface Plot {
  /** As the student said it, tidied: "y = 2x + 1". */
  label: string;
  poly: Poly;
}

export interface GraphState {
  plots: Plot[];
  xMin: number;
  xMax: number;
  /** Where "walk along the line" stands. */
  cursor: number;
  /** Which plot the cursor walks on. */
  on: number;
  /** A bar chart, when the student asked for one. */
  bars: number[] | null;
}

export const START_GRAPH: GraphState = { plots: [], xMin: -10, xMax: 10, cursor: 0, on: 0, bars: null };
export const MAX_PLOTS = 2;
const SWEEP_MS = 3000;

/** A line or curve to plot; `from` is the equation as the student said it, when it wasn't "y = …". */
export interface PlotInput {
  poly: Poly;
  label: string;
  from?: string;
}

export type GraphAction =
  | { kind: "plot"; poly: Poly; label: string; add: boolean; from?: string; second?: PlotInput }
  | { kind: "atY"; y: number }
  | { kind: "play" }
  | { kind: "describe" }
  | { kind: "xint" }
  | { kind: "yint" }
  | { kind: "slope" }
  | { kind: "turn" }
  | { kind: "meet" }
  | { kind: "at"; x: number }
  | { kind: "step"; by: number }
  | { kind: "walk" }
  | { kind: "table" }
  | { kind: "range"; min: number; max: number }
  | { kind: "clear" }
  | { kind: "switch" }
  | { kind: "bars"; values: number[] }
  | { kind: "barStat"; stat: BarStat }
  | { kind: "bar"; i: number }
  | { kind: "error"; message: string };

const clamp = (v: number, lo: number, hi: number) => Math.min(hi, Math.max(lo, v));

// ---- understanding -----------------------------------------------------------

const lowerTidy = (s: string) =>
  s
    .toLowerCase()
    // A full stop ends a sentence, but a decimal point ("0.5x") must stay.
    .replace(/[?!,]|\.(?!\d)|(?<!\d)\./g, " ")
    .replace(/[−–—]/g, "-")
    .replace(/\s+/g, " ")
    .trim()
    .replace(/\s+(?:please|for me|thanks|thank you)$/, "");

const UNSUPPORTED =
  "Audio graphs can play lines and curves made from powers of x, like y equals 2 x plus 1 or y equals x squared minus 4.";

/**
 * Any linear equation in x and y, as NCERT writes it ("2x + 3y = 6",
 * "x + y = 5", "2y = 4x + 2"), turned into y = … . Puts 0, 1 and 2 in for y
 * to find how y appears; y must appear once, as a number times y.
 */
function readImplicit(m: string): PlotInput | { error: string } | null {
  if ((m.match(/=/g) ?? []).length !== 1 || /[a-wz]/.test(m)) return null;
  const at = (v: number) => {
    const r = parseEquation(m.replace(/y/g, `(${v})`));
    return r.ok ? psub(r.value.left, r.value.right) : null;
  };
  const [d0, d1, d2] = [at(0), at(1), at(2)];
  if (!d0 || !d1 || !d2) return null;
  const k = trim(psub(d1, d0));
  const said = sayMath(m) ?? m;
  if (!/y/.test(m) || (degree(k) === 0 && k[0].n === 0)) {
    // no y: "x = 3" is a vertical line
    if (degree(d0) === 1) {
      const x = div(neg(coef(d0, 0)), coef(d0, 1));
      return {
        error: `${said} is a vertical line: every point on it has x ${sayRat(x)}. Audio graphs play y as x moves from left to right, so a vertical line has no sound to play. It crosses the x axis at x ${sayRat(x)}.`,
      };
    }
    return null;
  }
  if (degree(k) !== 0) return { error: `In ${said}, x and y are multiplied together. Audio graphs need y on its own, like y equals 2 x plus 1.` };
  if (!trim(psub(d2, d0)).every((c, i) => (i === 0 ? c.n * k[0].d === 2 * k[0].n * c.d : c.n === 0))) return { error: `${said} has y squared or a higher power. Audio graphs need y on its own, like y equals x squared.` };
  const poly = pscale(d0, neg(div(rat(1), k[0])));
  return { poly, label: `y = ${showPoly(poly)}`, from: said };
}

/** Reads "y = 2x + 1" (symbols, with or without "y ="), or any linear equation in x and y. */
export function readFunction(text: string): PlotInput | { error: string } | null {
  const m = speechToMath(text);
  if (/\b(?:sin|cos|tan|log|ln|sqrt|root|mod)\b|\||√/.test(m)) return { error: `${UNSUPPORTED} Trigonometry, roots and absolute values aren't supported yet.` };
  if (/\/\s*(?:x|\([^)]*x)/.test(m)) return { error: `${UNSUPPORTED} Dividing by x isn't supported yet.` };
  if (!/^y ?=/.test(m) || /=.*=/.test(m) || /y/.test(m.replace(/^y ?=/, ""))) {
    const imp = readImplicit(m);
    if (imp) return imp;
  }
  const body = m.replace(/^y ?= ?/, "");
  if (!/x|\d/.test(body)) return null;
  if (/=/.test(body) || /[a-wz]/i.test(body.replace(/x/g, ""))) return null;
  const r = parseExpr(body);
  if (!r.ok) return r.error === "not maths" ? null : { error: r.error };
  return { poly: r.value, label: `y = ${showPoly(r.value)}` };
}

/** "what is the mean", "average", "middle value", "most common", "tallest bar", "in order". */
function barQuestion(t: string): BarStat | null {
  if (/^walk/.test(t)) return null;
  if (/\b(?:mean|average|avg|औसत|माध्य|સરેરાશ|મધ્યક)\b|(?:औसत|माध्य|સરેરાશ|મધ્યક)/.test(t)) return "mean";
  if (/\b(?:median|middle value|middle number|the middle)\b|(?:माध्यिका|મધ્યસ્થ)/.test(t)) return "median";
  if (/\b(?:mode|modes|most common|most often|most frequent|comes most|appears most)\b|(?:बहुलक|બહુલક)/.test(t)) return "mode";
  if (/^(?:what is the |find the |the )?(?:range|spread)(?: of (?:the )?(?:data|bars|values|chart))?$/.test(t)) return "range";
  if (/\b(?:tallest|highest|biggest|largest|maximum|max|most)\b/.test(t)) return "max";
  if (/\b(?:shortest|lowest|smallest|minimum|min|least|fewest)\b/.test(t)) return "min";
  if (/\b(?:in order|sort|sorted|order them|put them in order|ascending)\b/.test(t)) return "order";
  if (/\b(?:total|sum|add them(?: up)?|altogether)\b/.test(t)) return "total";
  if (/^how many (?:bars|values|numbers)/.test(t)) return "count";
  return null;
}

/** Understands graph phrases. Returns null when it isn't about the graph. */
export function parseGraph(raw: string, s: GraphState): GraphAction | null {
  const t = lowerTidy(raw);
  let m: RegExpMatchArray | null;

  if (/^(?:play|play it|play again|again|hear it|listen|sweep|play the graph|play the line|play both|play the bars|play the chart)$/.test(t)) return { kind: "play" };
  // Questions about a bar chart (only while one is playing).
  if (s.bars) {
    const stat = barQuestion(t);
    if (stat) return { kind: "barStat", stat };
    const b = labText(t).match(/^(?:what is |read |go to |hear )?bar (?:number )?(\d+)$/);
    if (b) return { kind: "bar", i: Number(b[1]) - 1 };
  }
  if (/^(?:describe|describe it|describe the graph|what is it|what does it look like|tell me about it|what shape|shape|what is the equation|which line|which graph|read it|read the equation|what is plotted|what did i plot)$/.test(t))
    return { kind: "describe" };
  if (/(?:x axis|x-axis|roots?|zeroe?s|x intercepts?|x-intercepts?)/.test(t) && !/^(?:plot|graph|draw)/.test(t)) return { kind: "xint" };
  if (/(?:y axis|y-axis|y intercepts?|y-intercepts?|starts? at)/.test(t) && !/^(?:plot|graph|draw)/.test(t)) return { kind: "yint" };
  if (/(?:slope|gradient|steep|going up|going down|rising|falling|increasing|decreasing)/.test(t)) return { kind: "slope" };
  if (/(?:turning point|vertex|lowest point|highest point|minimum|maximum|bottom of|top of)/.test(t)) return { kind: "turn" };
  if (/(?:meet|intersect|cross each other|solution|same point|where do they)/.test(t)) return { kind: "meet" };
  if (/^(?:table|table of values|read the table|values|points)$/.test(t)) return { kind: "table" };
  if (/^(?:walk|walk along|walk along it|walk along the line|walk along the curve|start walking|walk mode)$/.test(t)) return { kind: "walk" };
  if (/^(?:clear|clear all|start again|new graph|remove|remove it|reset|erase)$/.test(t)) return { kind: "clear" };
  if (/^(?:switch|other line|the other one|other graph|switch lines?|go to the other line)$/.test(t)) return { kind: "switch" };
  if (/^(?:right|next|step right|forward)$/.test(t)) return { kind: "step", by: 1 };
  if (/^(?:left|previous|step left|back)$/.test(t)) return { kind: "step", by: -1 };

  const lt = labText(t).replace(/\b(?:minus|negative) (\d)/g, "-$1");
  if ((m = lt.match(/^(?:move |step |go )?(\d+) (?:steps? )?(right|left)$/))) return { kind: "step", by: (m[2] === "right" ? 1 : -1) * Number(m[1]) };
  if (
    (m = lt.match(
      /^(?:(?:what is |what's |find )?y (?:when|at|if) x (?:is |equals |= ?)?|x (?:is |equals |= ?)|go to x (?:is |equals |= ?)?|at x (?:is |equals |= ?)?)(-?\d+(?:\.\d+)?)$/,
    ))
  )
    return { kind: "at", x: Number(m[1]) };
  if ((m = lt.match(/^(?:(?:what is |what's |find )?x (?:when|at|if) y (?:is |equals |= ?)?|when is y (?:equal to )?|where is y (?:equal to )?|y (?:is |equals |= ?))(-?\d+(?:\.\d+)?)$/)))
    return { kind: "atY", y: Number(m[1]) };
  if ((m = lt.match(/^(?:range|zoom|x from|from)(?: from)? (-?\d+) (?:to|-) (-?\d+)$/))) {
    const a = Number(m[1]);
    const b = Number(m[2]);
    return { kind: "range", min: Math.min(a, b), max: Math.max(a, b) };
  }
  if (/^zoom out$/.test(t)) return { kind: "range", min: s.xMin * 2, max: s.xMax * 2 };
  if (/^zoom in$/.test(t)) return { kind: "range", min: Math.round(s.xMin / 2), max: Math.round(s.xMax / 2) };

  if ((m = lt.match(/^(?:bar chart|bar graph|bars|chart|data|plot data|plot the data|marks)(?: of)? (.+)$/))) {
    const values = m[1]
      .split(/(?:\s|,|\band\b)+/)
      .filter(Boolean)
      .map(Number)
      .filter((v) => Number.isFinite(v));
    if (values.length < 2) return { kind: "error", message: "Say at least 2 numbers, like bar chart 4, 7, 2 and 9." };
    if (values.length > 12) return { kind: "error", message: "I can play up to 12 bars at a time." };
    return { kind: "bars", values };
  }

  // Two at once: "plot y = 2x + 1 and y = x", "x + y = 5 and x - y = 1".
  if ((m = t.match(/^(?:(?:plot|graph|draw|sketch|compare)(?: the)?(?: graphs? of| lines?)?\s+)?(.+?=.+?)\s+(?:and|with|vs|versus)\s+(.+?=.+)$/))) {
    const [f1, f2] = [readFunction(m[1]), readFunction(m[2])];
    if (f1 && f2) {
      if ("error" in f1) return { kind: "error", message: f1.error };
      if ("error" in f2) return { kind: "error", message: f2.error };
      return { kind: "plot", ...f1, add: false, second: f2 };
    }
  }

  // "plot y = 2x + 1", "compare with y = x", "add y = 3 - x", or just "y = 2x + 1".
  const add = /^(?:add|also|and|compare(?: it)? with|compare to|against|with|another|second(?: line)?)\b/.test(t);
  const body = t
    .replace(/^(?:add|also|and|compare(?: it)? with|compare to|against|with|another|second(?: line)?)\s*/, "")
    .replace(/^(?:plot|graph|draw|show|play|hear|sketch|make)(?: me)?(?: the)?(?: graph of| line| curve)?\s*/, "");
  const explicit =
    /^(?:y|why|f of x|f\(x\))\s*(?:=|equals|is)/.test(body) || /^(?:plot|graph|draw|sketch)/.test(t) || add ||
    // a linear equation in x and y, as NCERT writes it: "2x + 3y = 6"
    (/y/.test(speechToMath(body)) && /x/.test(speechToMath(body)) && /=/.test(speechToMath(body)));
  // In the graph activity a bare expression with x ("2x + 1") is plotted too.
  if (!explicit && !/^[\dx+\-*/^() .]+$/.test(speechToMath(body).replace(/\s+/g, " ")) ) return null;
  if (!explicit && !/x/.test(speechToMath(body))) return null;
  const f = readFunction(body);
  if (!f) return null;
  if ("error" in f) return { kind: "error", message: f.error };
  return { kind: "plot", poly: f.poly, label: f.label, add: add && s.plots.length > 0, ...(f.from ? { from: f.from } : {}) };
}

// ---- maths about the graph ------------------------------------------------------

/** Exact rational roots of a line or quadratic when they exist; decimals otherwise. */
export function roots(p: Poly): { exact: Rat[]; approx: number[]; all: boolean } {
  const t = trim(p);
  const d = degree(t);
  if (d === 0) return { exact: [], approx: [], all: t[0].n === 0 };
  if (d === 1) return { exact: [div(neg(coef(t, 0)), coef(t, 1))], approx: [], all: false };
  if (d === 2) {
    const a = coef(t, 2);
    const b = coef(t, 1);
    const c = coef(t, 0);
    const disc = sub(mul(b, b), mul(rat(4), mul(a, c)));
    if (disc.n < 0) return { exact: [], approx: [], all: false };
    const sq = (r: Rat) => {
      const n = Math.round(Math.sqrt(r.n));
      const dd = Math.round(Math.sqrt(r.d));
      return n * n === r.n && dd * dd === r.d ? rat(n, dd) : null;
    };
    const s = sq(disc);
    const two_a = mul(rat(2), a);
    if (s) {
      const r1 = div(sub(neg(b), s), two_a);
      const r2 = div(add2(neg(b), s), two_a);
      const list = toNum(r1) === toNum(r2) ? [r1] : [r1, r2].sort((x, y) => toNum(x) - toNum(y));
      return { exact: list, approx: [], all: false };
    }
    const root = Math.sqrt(toNum(disc));
    const xs = [(-toNum(b) - root) / toNum(two_a), (-toNum(b) + root) / toNum(two_a)].sort((x, y) => x - y);
    return { exact: [], approx: xs, all: false };
  }
  // cubic: numeric, by sign changes on a fine grid over a wide window
  const xs: number[] = [];
  const f = (x: number) => evalPoly(t, x);
  let prev = f(-100);
  for (let i = -1000; i <= 1000; i++) {
    const x = i / 10;
    const y = f(x);
    if (y === 0) xs.push(x);
    else if (prev !== 0 && Math.sign(y) !== Math.sign(prev)) {
      let lo = x - 0.1;
      let hi = x;
      for (let k = 0; k < 50; k++) {
        const mid = (lo + hi) / 2;
        if (Math.sign(f(mid)) === Math.sign(f(lo))) lo = mid;
        else hi = mid;
      }
      xs.push((lo + hi) / 2);
    }
    prev = y;
  }
  const exact: Rat[] = [];
  const approx: number[] = [];
  for (const x of xs) {
    const n = Math.round(x * 2) / 2;
    if (Math.abs(x - n) < 1e-6 && evalPoly(t, n) === 0) {
      if (!exact.some((e) => toNum(e) === n)) exact.push(rat(n * 2, 2));
    } else approx.push(x);
  }
  return { exact, approx, all: false };
}
const add2 = (a: Rat, b: Rat) => sub(a, neg(b));

/** "y equals 2 x plus 1". */
export const sayLabel = (p: Plot) => `y equals ${sayPoly(p.poly)}`;

const sayRoot = (r: Rat) => (isInt(r) || r.d <= 10 ? sayRat(r) : `about ${sayNum(toNum(r))}`);
const pt = (x: string, y: string) => `x ${x}, y ${y}`;

export function rootWords(p: Poly): { words: string[]; xs: number[] } {
  const r = roots(p);
  return {
    words: [...r.exact.map(sayRoot), ...r.approx.map((x) => `about ${sayNum(x)}`)],
    xs: [...r.exact.map(toNum), ...r.approx],
  };
}

/** y-range for the sound: covers the plots on screen, at least -10..10, at most -60..60. */
export function yRange(s: GraphState): { min: number; max: number } {
  let lo = -10;
  let hi = 10;
  for (const p of s.plots) {
    for (let i = 0; i <= 40; i++) {
      const y = evalPoly(p.poly, s.xMin + ((s.xMax - s.xMin) * i) / 40);
      lo = Math.min(lo, y);
      hi = Math.max(hi, y);
    }
  }
  return { min: Math.max(-60, Math.floor(lo)), max: Math.min(60, Math.ceil(hi)) };
}

export function describePlot(p: Plot): string {
  const poly = p.poly;
  const d = degree(poly);
  const yi = evalExact(poly, ZERO);
  const xr = rootWords(poly);
  const said = `y equals ${sayPoly(poly)}`;
  if (d === 0) {
    return `${said}. A flat line, ${coef(poly, 0).n === 0 ? "lying on the x axis" : `parallel to the x axis, ${sayRat(coef(poly, 0))} ${coef(poly, 0).n > 0 ? "above" : "below"} it`}.`;
  }
  if (d === 1) {
    const m = coef(poly, 1);
    const up = m.n > 0;
    const steep = Math.abs(toNum(m));
    const feel = steep > 2 ? "steeply " : steep < 0.5 ? "gently " : "";
    return (
      `${said}. A straight line ${feel}${up ? "rising" : "falling"} from left to right. ` +
      `It crosses the y axis at ${sayRat(yi)} and the x axis at ${xr.words[0]}. ` +
      `For every 1 step right, it goes ${up ? "up" : "down"} ${sayRat(up ? m : neg(m))}.`
    );
  }
  if (d === 2) {
    const a = coef(poly, 2);
    const h = div(neg(coef(poly, 1)), mul(rat(2), a));
    const k = evalExact(poly, h);
    const up = a.n > 0;
    const xs =
      xr.words.length === 0
        ? `It never touches the x axis.`
        : xr.words.length === 1
          ? `It just touches the x axis at ${xr.words[0]}.`
          : `It crosses the x axis at ${xr.words[0]} and ${xr.words[1]}.`;
    return (
      `${said}. A curve called a parabola, shaped like a ${up ? "U, opening upwards" : "hill, opening downwards"}. ` +
      `Its ${up ? "lowest" : "highest"} point is at ${pt(sayRoot(h), sayRoot(k))}. ${xs} It crosses the y axis at ${sayRat(yi)}.`
    );
  }
  return `${said}. A cubic curve with ${xr.words.length} ${xr.words.length === 1 ? "crossing" : "crossings"} of the x axis${xr.words.length ? `, at ${xr.words.join(", ")}` : ""}. It crosses the y axis at ${sayRat(yi)}.`;
}

/** Where two plots meet: exact for lines, numeric for curves. */
export function meetPoints(a: Poly, b: Poly): { words: string[]; xs: number[]; same: boolean; parallel: boolean } {
  const diff = psub(a, b);
  const r = roots(diff);
  if (degree(diff) === 0) return { words: [], xs: [], same: r.all, parallel: !r.all };
  const words = [
    ...r.exact.map((x) => pt(sayRoot(x), sayRoot(evalExact(a, x)))),
    ...r.approx.map((x) => pt(`about ${sayNum(x)}`, `about ${sayNum(evalPoly(a, x))}`)),
  ];
  return { words, xs: [...r.exact.map(toNum), ...r.approx], same: false, parallel: false };
}

// ---- sound ------------------------------------------------------------------------

/** One plot swept left to right over 3 seconds, starting at `at` ms. */
export function sweepSounds(p: Poly, s: GraphState, at = 0, panScale = 1): Sound[] {
  const { min: yMin, max: yMax } = yRange(s);
  const N = 60;
  const segMs = SWEEP_MS / N;
  const out: Sound[] = [];
  const xAt = (i: number) => s.xMin + ((s.xMax - s.xMin) * i) / N;
  for (let i = 0; i < N; i++) {
    const x0 = xAt(i);
    const x1 = xAt(i + 1);
    const y0 = evalPoly(p, x0);
    const y1 = evalPoly(p, x1);
    const off = (y0 < yMin && y1 < yMin) || (y0 > yMax && y1 > yMax);
    const below = (y0 + y1) / 2 < 0;
    out.push({
      kind: "sweep",
      at: at + i * segMs,
      dur: segMs + 4,
      freq: pitchFor(clamp(y0, yMin, yMax), yMin, yMax),
      freq2: pitchFor(clamp(y1, yMin, yMax), yMin, yMax),
      pan: panFor((x0 + x1) / 2, s.xMin, s.xMax) * panScale,
      gain: off ? 0.03 : below ? 0.07 : 0.14,
      wave: below ? "sawtooth" : "sine",
    });
    // y axis: a knock when x passes 0
    if (x0 < 0 && x1 >= 0) out.push({ kind: "click", at: at + (i + 1) * segMs, dur: 40, freq: 900, pan: 0, gain: 0.3 });
    // x axis: a chime when the curve reaches or crosses y = 0
    if ((y0 < 0 && y1 >= 0) || (y0 > 0 && y1 <= 0) || (y0 === 0 && i === 0))
      out.push({ kind: "chime", at: at + (i + 0.5) * segMs, dur: 260, freq: 1568, pan: panFor((x0 + x1) / 2, s.xMin, s.xMax), gain: 0.14 });
  }
  return out;
}

export function allSweeps(s: GraphState): Sound[] {
  return s.plots.flatMap((p, i) => sweepSounds(p.poly, s, i * (SWEEP_MS + 600)));
}

/** Standing on one point: its pitch and side, plus a knock on the y axis. */
export function pointSounds(p: Poly, x: number, s: GraphState): Sound[] {
  const { min, max } = yRange(s);
  const y = evalPoly(p, x);
  const out: Sound[] = [
    { kind: "tone", at: 0, dur: 380, freq: pitchFor(clamp(y, min, max), min, max), pan: panFor(x, s.xMin, s.xMax), gain: y < 0 ? 0.09 : 0.2, wave: y < 0 ? "sawtooth" : "sine" },
  ];
  if (x === 0) out.push({ kind: "click", at: 0, dur: 40, freq: 900, pan: 0, gain: 0.3 });
  if (Math.abs(y) < 1e-9) out.push({ kind: "chime", at: 0, dur: 260, freq: 1568, pan: panFor(x, s.xMin, s.xMax), gain: 0.14 });
  return out;
}

/** Chimes at chosen x positions, left to right. */
export function markSounds(xs: number[], s: GraphState): Sound[] {
  return xs
    .filter((x) => x >= s.xMin && x <= s.xMax)
    .map((x, i) => ({ kind: "chime" as const, at: i * 450, dur: 300, freq: 1568, pan: panFor(x, s.xMin, s.xMax), gain: 0.16 }));
}

export function barSounds(values: number[]): Sound[] {
  const lo = Math.min(0, ...values);
  const hi = Math.max(...values, lo + 1);
  return values.map((v, i) => ({
    kind: "tone" as const,
    at: i * 420,
    dur: 320,
    freq: pitchFor(v, lo, hi),
    pan: values.length === 1 ? 0 : (i / (values.length - 1)) * 1.6 - 0.8,
    gain: 0.2,
  }));
}

// ---- applying actions -------------------------------------------------------------

export interface GraphResult {
  state: GraphState;
  speech: string;
  sounds: Sound[];
}

const NO_PLOT = "There's no graph yet. Say a line, like plot y equals 2 x plus 1.";
const yAtWords = (p: Poly, x: number) => {
  const y = evalExact(p, rat(Math.round(x * 1e6), 1e6));
  return sayRoot(y);
};

export function applyGraph(s: GraphState, a: GraphAction): GraphResult {
  const cur = s.plots[s.on] ?? s.plots[0];
  const none = (): GraphResult => ({ state: s, speech: NO_PLOT, sounds: [] });
  switch (a.kind) {
    case "error":
      return { state: s, speech: a.message, sounds: [] };
    case "plot": {
      const plot = { label: a.label, poly: a.poly };
      const same = (p: PlotInput | undefined) => (p?.from ? `${p.from}. That is the same line as ` : "");
      const plots = a.second
        ? [plot, { label: a.second.label, poly: a.second.poly }]
        : a.add
          ? [...s.plots.slice(0, MAX_PLOTS - 1), plot]
          : [plot];
      const next: GraphState = { ...s, plots, on: plots.length - 1, cursor: 0, bars: null };
      let speech = `${same(a)}${describePlot(plot)}`;
      if (a.second) {
        const mp = meetPoints(plots[0].poly, plots[1].poly);
        speech = `Two lines. First ${same(a)}${sayLabel(plots[0])}. Then ${same(a.second)}${describePlot(plots[1])} ${meetWords(mp)}`;
      } else if (plots.length === 2) {
        const mp = meetPoints(plots[0].poly, plots[1].poly);
        speech = `First ${sayLabel(plots[0])}, then ${same(a)}${describePlot(plot)} ${meetWords(mp)}`;
      }
      return { state: next, speech: `${speech} Say walk to step along it, or play to hear it again.`, sounds: allSweeps(next) };
    }
    case "play":
      if (s.bars) return { state: s, speech: describeBars(s.bars), sounds: barSounds(s.bars) };
      if (!cur) return none();
      return { state: s, speech: s.plots.map((p) => sayLabel(p)).join(", then ") + ".", sounds: allSweeps(s) };
    case "describe":
      if (s.bars) return { state: s, speech: describeBars(s.bars), sounds: [] };
      if (!cur) return none();
      return { state: s, speech: s.plots.map(describePlot).join(" ") + (s.plots.length === 2 ? ` ${meetWords(meetPoints(s.plots[0].poly, s.plots[1].poly))}` : ""), sounds: [] };
    case "atY": {
      if (!cur) return none();
      const yv = rat(Math.round(a.y * 1e6), 1e6);
      const r = rootWords(psub(cur.poly, [yv]));
      if (roots(psub(cur.poly, [yv])).all) return { state: s, speech: `y is ${sayRat(yv)} everywhere on this line.`, sounds: [] };
      if (!r.words.length) return { state: s, speech: `${sayLabel(cur)} never reaches y ${sayRat(yv)}.`, sounds: [] };
      return {
        state: s,
        speech: `y is ${sayRat(yv)} when x is ${r.words.join(" and when x is ")}.${r.words.length === 1 ? ` That point is x ${r.words[0]}, y ${sayRat(yv)}.` : ""}`,
        sounds: markSounds(r.xs, s),
      };
    }
    case "xint": {
      if (!cur) return none();
      const r = rootWords(cur.poly);
      const allZero = roots(cur.poly).all;
      if (allZero) return { state: s, speech: "This line lies on the x axis.", sounds: [] };
      if (!r.words.length)
        return { state: s, speech: `${sayLabel(cur)} never meets the x axis.`, sounds: [] };
      const outside = r.xs.filter((x) => x < s.xMin || x > s.xMax).length;
      return {
        state: s,
        speech: `It meets the x axis at x ${r.words.join(" and at x ")}, where y is 0.${outside ? ` That is outside this view; say zoom out to hear it.` : " Listen for the chime."}`,
        sounds: markSounds(r.xs, s),
      };
    }
    case "yint": {
      if (!cur) return none();
      const y = evalExact(cur.poly, ZERO);
      return {
        state: { ...s, cursor: 0 },
        speech: `It crosses the y axis at y ${sayRat(y)}, where x is 0. That point is x 0, y ${sayRat(y)}.`,
        sounds: pointSounds(cur.poly, 0, s),
      };
    }
    case "slope": {
      if (!cur) return none();
      const d = degree(cur.poly);
      if (d === 0) return { state: s, speech: "It is flat: the slope is 0.", sounds: [] };
      if (d === 1) {
        const m = coef(cur.poly, 1);
        return {
          state: s,
          speech: `The slope is ${sayRat(m)}. For every 1 step right, the line goes ${m.n > 0 ? "up" : "down"} ${sayRat(m.n > 0 ? m : neg(m))}, so the pitch ${m.n > 0 ? "rises" : "falls"} as you move right.`,
          sounds: sweepSounds(cur.poly, s),
        };
      }
      return { state: s, speech: `${describePlot(cur)} A curve has no single slope: it changes as you walk along.`, sounds: [] };
    }
    case "turn": {
      if (!cur) return none();
      if (degree(cur.poly) !== 2) return { state: s, speech: "Only a parabola, like y equals x squared, has one turning point.", sounds: [] };
      const a2 = coef(cur.poly, 2);
      const h = div(neg(coef(cur.poly, 1)), mul(rat(2), a2));
      const k = evalExact(cur.poly, h);
      const hx = toNum(h);
      return {
        state: { ...s, cursor: Number.isInteger(hx) ? hx : s.cursor },
        speech: `The ${a2.n > 0 ? "lowest" : "highest"} point is at ${pt(sayRoot(h), sayRoot(k))}. The curve is the same on both sides of x ${sayRoot(h)}, like a mirror.`,
        sounds: pointSounds(cur.poly, hx, s),
      };
    }
    case "meet": {
      if (s.plots.length < 2) return { state: s, speech: "Add a second line first, like compare with y equals x.", sounds: [] };
      const mp = meetPoints(s.plots[0].poly, s.plots[1].poly);
      return { state: s, speech: meetWords(mp), sounds: markSounds(mp.xs, s) };
    }
    case "walk": {
      if (s.bars && !cur)
        return {
          state: { ...s, cursor: 0 },
          speech: `${barName(0)}: ${sayNum(s.bars[0])}. Say right or left, or use the arrow keys, to go from bar to bar.`,
          sounds: [{ ...barSounds(s.bars)[0], at: 0 }],
        };
      if (!cur) return none();
      const x = Math.round(clamp(0, s.xMin, s.xMax));
      return {
        state: { ...s, cursor: x },
        speech: `Walking along ${sayLabel(cur)}. You are at ${pt(sayNum(x), yAtWords(cur.poly, x))}. Say right or left, or use the arrow keys.`,
        sounds: pointSounds(cur.poly, x, s),
      };
    }
    case "step":
    case "at": {
      if (s.bars && !cur) {
        const i = a.kind === "step" ? s.cursor + a.by : Math.round(a.x) - 1;
        const at = clamp(i, 0, s.bars.length - 1);
        const edge = at !== i ? (i < 0 ? " That's the first bar." : " That's the last bar.") : "";
        return { state: { ...s, cursor: at }, speech: `${barName(at)}: ${sayNum(s.bars[at])}.${edge}`, sounds: [{ ...barSounds(s.bars)[at], at: 0 }] };
      }
      if (!cur) return none();
      const target = a.kind === "at" ? a.x : s.cursor + a.by;
      const x = clamp(target, s.xMin, s.xMax);
      const edge = x !== target ? " That's the edge of the graph." : "";
      const y = evalPoly(cur.poly, x);
      const note = Math.abs(y) < 1e-9 ? " On the x axis." : x === 0 ? " On the y axis." : "";
      return { state: { ...s, cursor: x }, speech: `${pt(sayNum(x), yAtWords(cur.poly, x))}.${note}${edge}`, sounds: pointSounds(cur.poly, x, s) };
    }
    case "table": {
      if (!cur) return none();
      const xs = [-2, -1, 0, 1, 2];
      return {
        state: s,
        speech: `Table of values for ${sayLabel(cur)}: ${xs.map((x) => `when x is ${sayNum(x)}, y is ${yAtWords(cur.poly, x)}`).join("; ")}.`,
        sounds: xs.flatMap((x, i) => pointSounds(cur.poly, x, s).map((snd) => ({ ...snd, at: snd.at + i * 500 }))),
      };
    }
    case "range": {
      if (a.max - a.min < 4 || a.max - a.min > 200) return { state: s, speech: "Choose an x range between 4 and 200 wide, like from minus 10 to 10.", sounds: [] };
      const next = { ...s, xMin: a.min, xMax: a.max, cursor: clamp(s.cursor, a.min, a.max) };
      return { state: next, speech: `x now goes from ${sayNum(a.min)} to ${sayNum(a.max)}.`, sounds: next.plots.length ? allSweeps(next) : [] };
    }
    case "clear":
      return { state: { ...START_GRAPH }, speech: "Graph cleared. Say a line, like plot y equals x.", sounds: [] };
    case "switch": {
      if (s.plots.length < 2) return { state: s, speech: "There is only one line.", sounds: [] };
      const on = s.on === 0 ? 1 : 0;
      const p = s.plots[on];
      return { state: { ...s, on }, speech: `Now on ${sayLabel(p)}. ${pt(sayNum(s.cursor), yAtWords(p.poly, s.cursor))}.`, sounds: pointSounds(p.poly, s.cursor, s) };
    }
    case "bars":
      return {
        state: { ...s, plots: [], on: 0, bars: a.values, cursor: 0 },
        speech: `${describeBars(a.values)} Ask for the mean, median, mode or range, or say right to step through the bars.`,
        sounds: barSounds(a.values),
      };
    case "barStat": {
      if (!s.bars) return { state: s, speech: "There's no bar chart yet. Say bar chart, then the numbers, like bar chart 4, 7, 2 and 9.", sounds: [] };
      const v = s.bars;
      const hi = Math.max(...v);
      const lo = Math.min(...v);
      // the bars the answer is about, played again
      const at = a.stat === "max" ? v.map((x, i) => (x === hi ? i : -1)) : a.stat === "min" ? v.map((x, i) => (x === lo ? i : -1)) : [];
      const sounds = barSounds(v).filter((_, i) => at.includes(i)).map((snd, k) => ({ ...snd, at: k * 420 }));
      return { state: s, speech: barStatWords(a.stat, v), sounds };
    }
    case "bar": {
      if (!s.bars) return { state: s, speech: "There's no bar chart yet.", sounds: [] };
      if (a.i < 0 || a.i >= s.bars.length) return { state: s, speech: `There are only ${s.bars.length} bars.`, sounds: [] };
      return { state: { ...s, cursor: a.i }, speech: `${barName(a.i)}: ${sayNum(s.bars[a.i])}.`, sounds: [{ ...barSounds(s.bars)[a.i], at: 0 }] };
    }
  }
}

function meetWords(mp: ReturnType<typeof meetPoints>): string {
  if (mp.same) return "They are the same line, so they meet everywhere: infinitely many solutions.";
  if (mp.parallel) return "They are parallel: they never meet, so there is no solution.";
  if (!mp.words.length) return "They never meet.";
  return `They meet at ${mp.words.join(", and at ")}. ${mp.words.length === 1 ? "That point is the solution of both equations together." : ""}`.trim();
}


/** Arrow keys on the graph: walk along the current plot. */
export function keyToGraph(key: string, shift: boolean, s: GraphState): GraphAction | null {
  switch (key) {
    case "ArrowRight":
      return { kind: "step", by: shift ? 5 : 1 };
    case "ArrowLeft":
      return { kind: "step", by: shift ? -5 : -1 };
    case "Home":
      return { kind: "at", x: s.xMin };
    case "End":
      return { kind: "at", x: s.xMax };
    case "0":
      return { kind: "at", x: 0 };
    case "ArrowUp":
    case "ArrowDown":
      return { kind: "switch" };
    case "Enter":
    case " ":
      return { kind: "play" };
    default:
      return null;
  }
}

export const GRAPH_HELP =
  "Audio graphs. Say plot y equals 2 x plus 1, then where does it cross the x axis, where does it cross the y axis, slope, walk, or table. " +
  "Compare with y equals x to hear where two lines meet. Try y equals x squared minus 4 for a curve, or bar chart 4, 7, 2, 9. " +
  "Left to right is time and stereo; higher y sounds higher. Crossing the y axis knocks, the x axis chimes, and below the x axis the tone turns buzzy.";

export const GRAPH_EXAMPLES = ["plot y equals 2 x plus 1", "where does it cross the x axis", "compare with y equals x", "y equals x squared minus 4", "bar chart 4, 7, 2, 9"];

export { showPoly };
