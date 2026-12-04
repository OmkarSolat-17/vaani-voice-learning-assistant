import type { Rng, Template } from "./generators";

// Question generators for the Class 9 and 10 mathematics lessons: linear
// equations in two variables, coordinate geometry, polynomials, quadratic
// equations, trigonometry and statistics. Each template computes the right answer AND
// the wrong answers that reveal the lesson's known misconceptions, so the
// remediation fires on generated questions too. Prompts are written to be
// spoken: "over" instead of /, "the point 3 comma 2" instead of (3, 2).
// The property tests in tests/unit/generators.test.ts cover every template.

const LTV = "math-linear-two-variables";
const CG = "math-coordinate-geometry";
const POLY = "math-polynomials";
const QE = "math-quadratic-equations";
const TRIG = "math-trigonometry";
const STAT = "math-statistics";

const gcd = (a: number, b: number): number => (b === 0 ? Math.abs(a) : gcd(b, a % b));
/** Spoken signed number: -3 -> "minus 3". */
const say = (n: number) => (n < 0 ? `minus ${-n}` : `${n}`);
/** Simplest-form fraction: (6, 8) -> "3/4"; (4, 2) -> "2". */
const frac = (n: number, d: number) => {
  const g = gcd(n, d) || 1;
  let [a, b] = [n / g, d / g];
  if (b < 0) [a, b] = [-a, -b];
  return b === 1 ? `${a}` : `${a}/${b}`;
};
const sayFrac = (f: string) => f.replace(/^-/, "minus ").replace("/", " over ");
const nonZero = (r: Rng, min: number, max: number) => {
  for (;;) {
    const v = r.int(min, max);
    if (v !== 0) return v;
  }
};
/** Spoken list: [4, 7, 2] -> "4, 7 and 2". */
const listOf = (v: number[]) => `${v.slice(0, -1).join(", ")} and ${v[v.length - 1]}`;
/** n whole numbers from min to max. */
const values = (r: Rng, n: number, min: number, max: number) => Array.from({ length: n }, () => r.int(min, max));
const sorted = (v: number[]) => [...v].sort((a, b) => a - b);
const point = (x: number, y: number) => `the point ${say(x)} comma ${say(y)}`;

/** A spoken polynomial from coefficients, highest power first: [1, -5, 6] -> "x squared minus 5 x plus 6". */
export function sayPoly(coeffs: number[]): string {
  const deg = coeffs.length - 1;
  const power = (p: number) => (p === 0 ? "" : p === 1 ? "x" : p === 2 ? "x squared" : p === 3 ? "x cubed" : `x to the power ${p}`);
  const parts: string[] = [];
  coeffs.forEach((c, i) => {
    if (c === 0) return;
    const p = deg - i;
    const size = Math.abs(c);
    const body = p === 0 ? `${size}` : size === 1 ? power(p) : `${size} ${power(p)}`;
    if (parts.length === 0) parts.push(c < 0 ? `minus ${body}` : body);
    else parts.push(`${c < 0 ? "minus" : "plus"} ${body}`);
  });
  return parts.length ? parts.join(" ") : "0";
}
/** "y equals 2 x plus 3" from slope and intercept. */
const line = (m: number, c: number) => `y equals ${sayPoly([m, c])}`;

const TRIPLES: [number, number, number][] = [
  [3, 4, 5],
  [5, 12, 13],
  [8, 15, 17],
  [7, 24, 25],
];

export const SENIOR_MATH_TEMPLATES: Template[] = [
  // ---------- Linear equations in two variables ----------
  {
    id: "lt-is-solution",
    lessonId: LTV,
    conceptId: "two-unknowns",
    make(r) {
      const a = r.int(1, 5);
      const b = r.int(1, 5);
      const x = r.int(0, 8);
      const y = r.int(0, 8);
      const c = a * x + b * y;
      const tryY = r.next() < 0.5 ? y : y + r.pick([-1, 1, 2]);
      const yes = tryY === y;
      const lhs = `${sayPoly([a, 0])} plus ${b === 1 ? "" : `${b} `}y`;
      return {
        prompt: `Is x equals ${x}, y equals ${say(tryY)} a solution of ${lhs} equals ${c}? Say yes or no.`,
        expected: yes ? "yes" : "no",
        type: "short-answer",
        hints: [`Put x as ${x} and y as ${say(tryY)}, then work out the left side.`],
        explanation: `${a} times ${x} plus ${b} times ${say(tryY)} is ${say(a * x + b * tryY)}. ${yes ? `That equals ${c}, so yes.` : `That is not ${c}, so no.`}`,
      };
    },
  },
  {
    id: "lt-missing-y",
    lessonId: LTV,
    conceptId: "two-unknowns",
    make(r) {
      const s = r.int(6, 20);
      const x = r.int(1, s - 1);
      return {
        prompt: `x plus y equals ${s}. One solution has x equals ${x}. What is y in that solution?`,
        expected: s - x,
        type: "numeric",
        hints: [`Take ${x} from ${s}.`],
        explanation: `${x} plus ${s - x} is ${s}, so y is ${s - x}. Every other value of x gives another solution.`,
      };
    },
  },
  {
    id: "lt-find-y",
    lessonId: LTV,
    conceptId: "finding-pairs",
    make(r) {
      const m = nonZero(r, -4, 5);
      const c = r.int(-6, 8);
      const x = r.int(-4, 6);
      const y = m * x + c;
      return {
        prompt: `For ${line(m, c)}, what is y when x is ${say(x)}?`,
        expected: y,
        type: "numeric",
        signed: true,
        hints: [`Put ${say(x)} in place of x: ${say(m)} times ${say(x)}${c ? `, then ${c > 0 ? "add" : "take away"} ${Math.abs(c)}` : ""}.`],
        explanation: `${say(m)} times ${say(x)} is ${say(m * x)}${c ? `, and ${c > 0 ? "adding" : "taking away"} ${Math.abs(c)} gives ${say(y)}` : ""}. So y is ${say(y)}.`,
      };
    },
  },
  {
    id: "lt-slope",
    lessonId: LTV,
    conceptId: "line-graph",
    make(r) {
      const m = nonZero(r, -6, 6);
      let c = nonZero(r, -9, 9);
      if (c === m) c = m + 3;
      return {
        prompt: `What is the slope of the line ${line(m, c)}?`,
        expected: m,
        type: "numeric",
        signed: true,
        hints: ["The slope is the number in front of x."],
        explanation: `The number in front of x is ${say(m)}, so the slope is ${say(m)}. The ${say(c)} on its own is where the line meets the y axis.`,
        mis: [[c, "m-slope-constant"]],
      };
    },
  },
  {
    id: "lt-up-down",
    lessonId: LTV,
    conceptId: "line-graph",
    make(r) {
      const m = nonZero(r, -6, 6);
      const c = r.int(-8, 8);
      const up = m > 0;
      return {
        prompt: `As x grows, does the line ${line(m, c)} go up or go down?`,
        expected: up ? "up" : "down",
        accept: up ? ["goes up", "go up", "rises", "rising"] : ["goes down", "go down", "falls", "falling"],
        type: "short-answer",
        hints: ["Check the sign of the number in front of x."],
        explanation: `The slope is ${say(m)}. ${up ? "A plus slope means the line rises." : "A minus slope means the line falls as x grows."}`,
        mis: up ? [] : [["up", "m-every-line-rises"]],
      };
    },
  },
  {
    id: "lt-y-intercept",
    lessonId: LTV,
    conceptId: "intercepts",
    make(r) {
      const m = nonZero(r, -5, 5);
      const root = nonZero(r, -6, 6);
      const c = -m * root;
      return {
        prompt: `Where does the y axis meet the line ${line(m, c)}? Say the value of y.`,
        expected: c,
        type: "numeric",
        signed: true,
        hints: ["On the y axis, x is 0. Put x equals 0."],
        explanation: `With x equals 0, y is ${say(c)}. So it crosses the y axis at ${point(0, c)}.`,
        mis: [[root, "m-intercept-swap"]],
      };
    },
  },
  {
    id: "lt-x-intercept",
    lessonId: LTV,
    conceptId: "intercepts",
    make(r) {
      const m = nonZero(r, -5, 5);
      const root = nonZero(r, -6, 6);
      const c = -m * root;
      return {
        prompt: `Where does the x axis meet the line ${line(m, c)}? Say the value of x.`,
        expected: root,
        type: "numeric",
        signed: true,
        hints: ["On the x axis, y is 0. Put y equals 0 and solve for x."],
        explanation: `${sayPoly([m, c])} equals 0 gives x equals ${say(root)}. So it crosses the x axis at ${point(root, 0)}.`,
        mis: [[c, "m-intercept-swap"]],
      };
    },
  },
  {
    id: "lt-meet",
    lessonId: LTV,
    conceptId: "pair-of-lines",
    make(r) {
      const x0 = nonZero(r, -4, 5);
      let y0 = r.int(-6, 8);
      if (y0 === x0) y0 = x0 + 2;
      const m1 = nonZero(r, -3, 4);
      let m2 = nonZero(r, -3, 4);
      if (m2 === m1) m2 = m1 === 4 ? -2 : m1 + 1;
      if (m2 === 0) m2 = -1;
      const c1 = y0 - m1 * x0;
      const c2 = y0 - m2 * x0;
      return {
        prompt: `The lines ${line(m1, c1)} and ${line(m2, c2)} meet at one point. What is y at that point?`,
        expected: y0,
        type: "numeric",
        signed: true,
        hints: ["Set the two right sides equal and find x first.", "Then put that x into either line to find y."],
        explanation: `The lines meet where x is ${say(x0)}. Then y is ${say(y0)} on both lines, so they meet at ${point(x0, y0)}.`,
        mis: [[x0, "m-stop-at-x"]],
      };
    },
  },

  // ---------- Coordinate geometry ----------
  {
    id: "cg-which-axis",
    lessonId: CG,
    conceptId: "plane-axes",
    make(r) {
      const a = nonZero(r, -9, 9);
      const onX = r.next() < 0.5;
      const right = onX ? "x axis" : "y axis";
      const wrong = onX ? "y axis" : "x axis";
      return {
        prompt: `Which axis is ${onX ? point(a, 0) : point(0, a)} on? Say x axis or y axis.`,
        expected: right,
        accept: [right.replace(" ", "-"), `the ${right}`],
        reject: [wrong, wrong.replace(" ", "-")],
        type: "short-answer",
        hints: ["If the zero is second, you never climbed. If the zero is first, you never walked across."],
        explanation: onX ? `y is 0, so the point is on the x axis, ${say(a)} across.` : `x is 0, so the point is on the y axis, ${say(a)} up or down.`,
        mis: [[wrong, "m-axes-swap"]],
      };
    },
  },
  {
    id: "cg-read-point",
    lessonId: CG,
    conceptId: "reading-points",
    make(r) {
      const a = r.int(1, 9);
      let b = r.int(1, 9);
      if (b === a) b = a === 9 ? 2 : a + 1;
      const left = r.next() < 0.5;
      const down = r.next() < 0.5;
      const x = left ? -a : a;
      const y = down ? -b : b;
      const askX = r.next() < 0.5;
      const ans = askX ? x : y;
      const mis: [number, string][] = [[askX ? y : x, "m-xy-order"]];
      if (ans < 0) mis.push([-ans, "m-minus-direction"]);
      return {
        prompt: `From the origin, walk ${a} ${left ? "left" : "right"}, then go ${b} ${down ? "down" : "up"}. What is the ${askX ? "x" : "y"} coordinate of the point you reach?`,
        expected: ans,
        type: "numeric",
        signed: true,
        hints: [askX ? "x is the walk across. Left means minus." : "y is the climb. Down means minus."],
        explanation: `You reach ${point(x, y)}. Its ${askX ? "x" : "y"} coordinate is ${say(ans)}.`,
        mis,
      };
    },
  },
  {
    id: "cg-quadrant",
    lessonId: CG,
    conceptId: "quadrants",
    make(r) {
      const x = nonZero(r, -9, 9);
      const y = nonZero(r, -9, 9);
      const q = x > 0 ? (y > 0 ? 1 : 4) : y > 0 ? 2 : 3;
      const swapped = { 1: 1, 2: 4, 3: 3, 4: 2 }[q]!;
      return {
        prompt: `Which quadrant is ${point(x, y)} in? Say 1, 2, 3 or 4.`,
        expected: q,
        type: "numeric",
        hints: ["Quadrant 1 has both plus. Go anticlockwise: quadrant 2 has x minus, quadrant 3 both minus, quadrant 4 has y minus."],
        explanation: `x is ${x > 0 ? "plus" : "minus"} and y is ${y > 0 ? "plus" : "minus"}, so it is quadrant ${q}.`,
        mis: [[swapped, "m-quadrant-signs"]],
      };
    },
  },
  {
    id: "cg-row-distance",
    lessonId: CG,
    conceptId: "distance",
    make(r) {
      const y = r.int(-5, 5);
      const across = r.next() < 0.5;
      let a: number;
      let b: number;
      if (across) {
        a = r.int(-9, -1);
        b = r.int(1, 9);
        if (b === -a) b = b === 9 ? 8 : b + 1;
      } else {
        const sign = r.pick([1, -1]);
        a = sign * r.int(1, 4);
        b = sign * r.int(5, 9);
      }
      const [x1, x2] = r.next() < 0.5 ? [a, b] : [b, a];
      const d = Math.abs(b - a);
      return {
        prompt: `How far is it from ${point(x1, y)} to ${point(x2, y)}?`,
        expected: d,
        type: "numeric",
        hints: ["Both points have the same y, so count across from one x to the other."],
        explanation: across
          ? `From ${say(a)} to 0 is ${-a}, and from 0 to ${b} is ${b}. Together that is ${d}.`
          : `The bigger size minus the smaller size: ${Math.max(Math.abs(a), Math.abs(b))} minus ${Math.min(Math.abs(a), Math.abs(b))} is ${d}.`,
        mis: across ? [[Math.abs(Math.abs(b) - Math.abs(a)), "m-minus-distance"]] : [[Math.abs(a + b), "m-add-coordinates"]],
      };
    },
  },
  {
    id: "cg-pythagoras",
    lessonId: CG,
    conceptId: "distance",
    make(r) {
      const [p, q, h] = r.pick(TRIPLES.slice(0, 3));
      const k = r.pick([1, 1, 2]);
      const [dx, dy] = r.next() < 0.5 ? [p * k, q * k] : [q * k, p * k];
      const x1 = r.int(-5, 5);
      const y1 = r.int(-5, 5);
      return {
        prompt: `How far is it in a straight line from ${point(x1, y1)} to ${point(x1 + dx, y1 + dy)}?`,
        expected: h * k,
        type: "numeric",
        hints: [`Across is ${dx} and up is ${dy}.`, `Square both, add them, then take the square root.`],
        explanation: `${dx} squared plus ${dy} squared is ${dx * dx + dy * dy}. Its square root is ${h * k}.`,
        mis: [[dx + dy, "m-add-not-pythagoras"]],
      };
    },
  },
  {
    id: "cg-midpoint",
    lessonId: CG,
    conceptId: "midpoint",
    make(r) {
      const x1 = r.int(-8, 4);
      const x2 = x1 + 2 * r.int(2, 7);
      const y1 = r.int(-6, 6);
      const y2 = r.int(-6, 6);
      const askX = r.next() < 0.6;
      const [a, b] = askX ? [x1, x2] : [y1, y2];
      const mid = (a + b) / 2;
      return {
        prompt: `What is the ${askX ? "x" : "y"} coordinate of the midpoint of ${point(x1, y1)} and ${point(x2, y2)}?`,
        expected: mid,
        type: "numeric",
        signed: true,
        hints: [`Add the two ${askX ? "x" : "y"} values, then halve.`],
        explanation: `${say(a)} plus ${say(b)} is ${say(a + b)}, and half of that is ${say(mid)}.`,
        mis: [
          [a + b, "m-midpoint-sum"],
          [Math.abs(b - a) / 2, "m-midpoint-difference"],
        ],
      };
    },
  },

  // ---------- Polynomials ----------
  {
    id: "pl-degree",
    lessonId: POLY,
    conceptId: "terms-degree",
    make(r) {
      const deg = r.int(1, 4);
      const coeffs = Array.from({ length: deg + 1 }, (_, i) => (i === 0 ? r.int(1, 3) : r.int(-9, 9)));
      // a big number in front of a lower power, to tempt "biggest number"
      const bigAt = r.int(1, deg);
      coeffs[bigAt] = r.int(deg + 3, 12) * r.pick([1, -1]);
      if (bigAt === deg) coeffs[bigAt] = Math.abs(coeffs[bigAt]);
      return {
        prompt: `What is the degree of ${sayPoly(coeffs)}?`,
        expected: deg,
        type: "numeric",
        hints: ["Find the highest power of x. Ignore the numbers in front."],
        explanation: `The highest power of x is ${deg}, so the degree is ${deg}.`,
        mis: [[Math.max(...coeffs.map(Math.abs)), "m-degree-coefficient"]],
      };
    },
  },
  {
    id: "pl-terms",
    lessonId: POLY,
    conceptId: "terms-degree",
    make(r) {
      const deg = r.int(2, 4);
      const coeffs = Array.from({ length: deg + 1 }, (_, i) => (i === 0 ? r.int(1, 6) : r.next() < 0.3 ? 0 : nonZero(r, -9, 9)));
      if (!coeffs.slice(1).some((c) => c < 0)) coeffs[deg] = -r.int(1, 9);
      const n = coeffs.filter((c) => c !== 0).length;
      const minus = coeffs.filter((c) => c < 0).length;
      return {
        prompt: `How many terms does ${sayPoly(coeffs)} have?`,
        expected: n,
        type: "numeric",
        hints: ["Count every piece, including the ones taken away."],
        explanation: `${sayPoly(coeffs)} has ${n} terms. A term with minus in front still counts.`,
        mis: [[n - minus, "m-minus-not-term"]],
      };
    },
  },
  {
    id: "pl-value",
    lessonId: POLY,
    conceptId: "value",
    make(r) {
      const b = r.int(-6, 6);
      const c = r.int(-9, 9);
      const k = nonZero(r, -5, 5);
      const v = k * k + b * k + c;
      const mis: [number, string][] = [[2 * k + b * k + c, "m-square-as-double"]];
      if (k < 0) mis.push([-k * k + b * k + c, "m-minus-square"]);
      return {
        prompt: `What is the value of ${sayPoly([1, b, c])} when x is ${say(k)}?`,
        expected: v,
        type: "numeric",
        signed: true,
        hints: [`${say(k)} squared means ${say(k)} times ${say(k)}, which is ${k * k}.`],
        explanation: `${k * k}${b ? ` ${b * k < 0 ? "minus" : "plus"} ${Math.abs(b * k)}` : ""}${c ? ` ${c < 0 ? "minus" : "plus"} ${Math.abs(c)}` : ""} is ${say(v)}.`,
        mis,
      };
    },
  },
  {
    id: "pl-zero-linear",
    lessonId: POLY,
    conceptId: "zeroes",
    make(r) {
      const a = r.int(1, 6);
      const root = nonZero(r, -8, 8);
      const b = -a * root;
      return {
        prompt: `Find the zero of ${sayPoly([a, b])}.`,
        expected: root,
        type: "numeric",
        signed: true,
        hints: ["Set it equal to 0 and solve for x."],
        explanation: `${sayPoly([a, b])} equals 0 gives ${a === 1 ? "x" : `${a} x`} equals ${say(-b)}, so x is ${say(root)}.`,
        mis: [[-root, "m-zero-sign"]],
      };
    },
  },
  {
    id: "pl-how-many-zeroes",
    lessonId: POLY,
    conceptId: "zeroes-graph",
    make(r) {
      const kind = r.pick([2, 1, 0] as const);
      let coeffs: number[];
      let why: string;
      if (kind === 2) {
        const p = r.int(-6, 6);
        let q = r.int(-6, 6);
        if (q === p) q = p + 2;
        coeffs = [1, -(p + q), p * q];
        why = `It factorises with two different zeroes, ${say(Math.min(p, q))} and ${say(Math.max(p, q))}, so the curve crosses the x axis twice.`;
      } else if (kind === 1) {
        const p = nonZero(r, -7, 7);
        coeffs = [1, -2 * p, p * p];
        why = `It is x minus ${say(p)}, squared. The curve just touches the x axis at x equals ${say(p)}.`;
      } else {
        const k = r.int(1, 9);
        const s = r.int(-3, 3);
        coeffs = [1, -2 * s, s * s + k];
        why = "The curve stays above the x axis, so it never meets it.";
      }
      return {
        prompt: `How many zeroes does ${sayPoly(coeffs)} have? Say 0, 1 or 2.`,
        expected: kind,
        type: "numeric",
        hints: ["Try to factorise. Or think about whether the U shaped curve dips below the x axis."],
        explanation: why,
        mis: kind === 2 ? [] : [[2, "m-always-two"]],
      };
    },
  },
  {
    id: "pl-sum-product",
    lessonId: POLY,
    conceptId: "sum-product",
    make(r) {
      const p = r.int(-6, 7);
      let q = r.int(-6, 7);
      if (p + q === 0) q += 1;
      const b = -(p + q);
      const c = p * q;
      const askSum = r.next() < 0.6;
      return {
        prompt: `What is the ${askSum ? "sum" : "product"} of the zeroes of ${sayPoly([1, b, c])}?`,
        expected: askSum ? p + q : c,
        type: "numeric",
        signed: true,
        hints: [askSum ? "The sum of the zeroes is minus b over a." : "The product of the zeroes is c over a."],
        explanation: askSum
          ? `b is ${say(b)}, so the sum is minus b over 1, which is ${say(p + q)}.`
          : `c is ${say(c)} and a is 1, so the product is ${say(c)}.`,
        mis: askSum ? [[b, "m-sum-product-sign"]] : [],
      };
    },
  },

  // ---------- Quadratic equations ----------
  {
    id: "qe-coefficient",
    lessonId: QE,
    conceptId: "standard-form",
    make(r) {
      const a = r.int(1, 6);
      const b = nonZero(r, -9, 9);
      let c = nonZero(r, -9, 9);
      if (Math.abs(c) === Math.abs(b)) c = c > 0 ? c + 1 : c - 1;
      const which = r.pick(["b", "c"] as const);
      const ans = which === "b" ? b : c;
      return {
        prompt: `In ${sayPoly([a, b, c])} equals 0, what is ${which}?`,
        expected: ans,
        type: "numeric",
        signed: true,
        hints: [`Compare with a x squared plus b x plus c. Keep the sign that comes before the number.`],
        explanation: `a is ${a}, b is ${say(b)} and c is ${say(c)}. So ${which} is ${say(ans)}.`,
        mis: [[-ans, "m-abc-mixup"], [which === "b" ? c : b, "m-abc-mixup"]],
      };
    },
  },
  {
    id: "qe-is-root",
    lessonId: QE,
    conceptId: "standard-form",
    make(r) {
      const p = r.int(-5, 6);
      let q = r.int(-5, 6);
      if (q === p) q = p + 1;
      const tryX = r.next() < 0.5 ? r.pick([p, q]) : r.int(-5, 6);
      const v = tryX * tryX - (p + q) * tryX + p * q;
      const yes = v === 0;
      return {
        prompt: `Is x equals ${say(tryX)} a root of ${sayPoly([1, -(p + q), p * q])} equals 0? Say yes or no.`,
        expected: yes ? "yes" : "no",
        type: "short-answer",
        hints: [`Put ${say(tryX)} in place of x and see if you get 0.`],
        explanation: `Putting in ${say(tryX)} gives ${say(v)}. ${yes ? "That is 0, so yes." : "That is not 0, so no."}`,
      };
    },
  },
  {
    id: "qe-factor-bracket",
    lessonId: QE,
    conceptId: "factorisation",
    make(r) {
      const p = r.int(1, 9);
      let q = r.int(1, 9);
      if (q === p) q = p + 1;
      return {
        prompt: `Solve x plus ${p}, times x minus ${q}, equals 0. What is the positive root?`,
        expected: q,
        type: "numeric",
        signed: true,
        hints: ["Either bracket can be 0. Set x minus " + q + " equal to 0."],
        explanation: `x minus ${q} equals 0 gives x equals ${q}. The other root, from x plus ${p}, is minus ${p}.`,
        mis: [[-q, "m-root-sign"]],
      };
    },
  },
  {
    id: "qe-factor-larger",
    lessonId: QE,
    conceptId: "factorisation",
    make(r) {
      const p = r.int(1, 8);
      const q = p + r.int(1, 6);
      return {
        prompt: `Solve ${sayPoly([1, -(p + q), p * q])} equals 0 by factorising. What is the larger root?`,
        expected: q,
        type: "numeric",
        signed: true,
        hints: [`Find two numbers that multiply to ${p * q} and add to ${p + q}.`],
        explanation: `${p} and ${q} multiply to ${p * q} and add to ${p + q}. So it is x minus ${p}, times x minus ${q}, and the roots are ${p} and ${q}.`,
        mis: [[-q, "m-root-sign"]],
      };
    },
  },
  {
    id: "qe-formula",
    lessonId: QE,
    conceptId: "formula",
    make(r) {
      const a = r.pick([1, 2]);
      const p = r.int(-4, 3);
      const q = p + r.int(1, 6);
      const b = -a * (p + q);
      const c = a * p * q;
      const root = Math.sqrt(b * b - 4 * a * c);
      return {
        prompt: `Use the quadratic formula on ${sayPoly([a, b, c])} equals 0. What is the larger root?`,
        expected: q,
        type: "numeric",
        signed: true,
        hints: [`b squared minus 4 a c is ${b * b - 4 * a * c}, and its square root is ${root}.`, `Then work out minus b plus ${root}, all over ${2 * a}.`],
        explanation: `Minus b plus ${root} is ${say(-b + root)}. Divided by ${2 * a}, that is ${say(q)}.`,
        mis: [[-b + root / (2 * a), "m-formula-no-divide"]],
      };
    },
  },
  {
    id: "qe-discriminant",
    lessonId: QE,
    conceptId: "discriminant",
    make(r) {
      const a = r.int(1, 4);
      const b = r.int(-9, 9);
      const c = nonZero(r, -6, 6);
      const d = b * b - 4 * a * c;
      return {
        prompt: `What is the discriminant of ${sayPoly([a, b, c])} equals 0?`,
        expected: d,
        type: "numeric",
        signed: true,
        hints: ["The discriminant is b squared minus 4 a c.", `b squared is ${b * b}, and 4 a c is ${say(4 * a * c)}.`],
        explanation: `${b * b} minus ${4 * a * c < 0 ? `minus ${-4 * a * c}` : 4 * a * c} is ${say(d)}.`,
        mis: [[b * b + 4 * a * c, "m-disc-sign"]],
      };
    },
  },
  {
    id: "qe-nature",
    lessonId: QE,
    conceptId: "discriminant",
    make(r) {
      const kind = r.pick([2, 1, 0] as const);
      let coeffs: number[];
      if (kind === 1) {
        const p = nonZero(r, -6, 6);
        coeffs = [1, -2 * p, p * p];
      } else if (kind === 2) {
        const b = r.int(-8, 8);
        coeffs = [1, b, -r.int(1, 9)];
      } else {
        const b = r.int(-4, 4);
        coeffs = [1, b, Math.floor((b * b) / 4) + r.int(1, 8)];
      }
      const d = coeffs[1] * coeffs[1] - 4 * coeffs[2];
      return {
        prompt: `How many real roots does ${sayPoly(coeffs)} equals 0 have? Say 0, 1 or 2.`,
        expected: kind,
        type: "numeric",
        hints: ["Work out b squared minus 4 a c. Plus means 2 roots, 0 means one repeated root, minus means none."],
        explanation: `b squared minus 4 a c is ${say(d)}. ${kind === 2 ? "It is plus, so there are 2 real roots." : kind === 1 ? "It is 0, so there is one repeated root." : "It is minus, so there are no real roots."}`,
        mis: kind === 2 ? [] : [[kind === 1 ? 2 : 1, "m-disc-nature"]],
      };
    },
  },
  {
    id: "qe-rectangle",
    lessonId: QE,
    conceptId: "word-problems",
    make(r) {
      const b = r.int(3, 15);
      const k = r.int(2, 9);
      const area = b * (b + k);
      return {
        prompt: `A rectangle is ${k} metres longer than it is wide. Its area is ${area} square metres. How wide is it, in metres?`,
        expected: b,
        type: "numeric",
        signed: true,
        hints: [`Call the width x. Then x times x plus ${k} equals ${area}.`, "Solve the quadratic and keep the answer that makes sense for a length."],
        explanation: `x squared plus ${k} x minus ${area} equals 0 has roots ${b} and minus ${b + k}. A width cannot be minus, so it is ${b} metres.`,
        mis: [[-(b + k), "m-keep-negative"]],
      };
    },
  },
  {
    id: "qe-consecutive",
    lessonId: QE,
    conceptId: "word-problems",
    make(r) {
      const n = r.int(4, 25);
      return {
        prompt: `The product of two consecutive positive whole numbers is ${n * (n + 1)}. What is the smaller number?`,
        expected: n,
        type: "numeric",
        signed: true,
        hints: [`Call them x and x plus 1. Then x squared plus x equals ${n * (n + 1)}.`],
        explanation: `x squared plus x minus ${n * (n + 1)} equals 0 has roots ${n} and minus ${n + 1}. The numbers are positive, so the smaller is ${n}.`,
        mis: [[-(n + 1), "m-keep-negative"]],
      };
    },
  },

  // ---------- Trigonometry ----------
  {
    id: "tr-hypotenuse",
    lessonId: TRIG,
    conceptId: "right-triangle",
    make(r) {
      const [p, q, h] = r.pick(TRIPLES);
      const k = r.int(1, 3);
      const sides = [p * k, q * k, h * k];
      for (let i = sides.length - 1; i > 0; i--) {
        const j = r.int(0, i);
        [sides[i], sides[j]] = [sides[j], sides[i]];
      }
      return {
        prompt: `A right-angled triangle has sides ${sides[0]}, ${sides[1]} and ${sides[2]}. Which number is the hypotenuse?`,
        expected: h * k,
        type: "numeric",
        hints: ["The hypotenuse is across from the right angle, and it is the longest side."],
        explanation: `${h * k} is the longest side, so it is the hypotenuse.`,
        mis: [[q * k, "m-hyp-confusion"]],
      };
    },
  },
  {
    id: "tr-ratio",
    lessonId: TRIG,
    conceptId: "ratios",
    make(r) {
      const [p0, q0, h0] = r.pick(TRIPLES);
      const k = r.int(1, 3);
      const [opp, adj] = r.next() < 0.5 ? [p0 * k, q0 * k] : [q0 * k, p0 * k];
      const hyp = h0 * k;
      const which = r.pick(["sine", "cosine", "tangent"] as const);
      const [top, bottom] = which === "sine" ? [opp, hyp] : which === "cosine" ? [adj, hyp] : [opp, adj];
      const ans = frac(top, bottom);
      // tangent has no clean "wrong pair" that can't be confused with upside-down
      const mixup = which === "sine" ? frac(adj, hyp) : which === "cosine" ? frac(opp, hyp) : null;
      return {
        prompt: `In a right-angled triangle, the side opposite angle A is ${opp}, the side next to it is ${adj}, and the hypotenuse is ${hyp}. What is ${which} A? Say it as a fraction.`,
        expected: ans,
        type: "numeric",
        hints: [
          which === "sine" ? "Sine is opposite over hypotenuse." : which === "cosine" ? "Cosine is adjacent over hypotenuse." : "Tangent is opposite over adjacent.",
        ],
        explanation: `${which === "sine" ? "Opposite over hypotenuse" : which === "cosine" ? "Adjacent over hypotenuse" : "Opposite over adjacent"} is ${top} over ${bottom}, which is ${sayFrac(ans)}.`,
        mis: mixup === null ? [[frac(bottom, top), "m-ratio-upside-down"]] : [
          [frac(bottom, top), "m-ratio-upside-down"],
          [mixup, "m-ratio-mixup"],
        ],
      };
    },
  },
  {
    id: "tr-special",
    lessonId: TRIG,
    conceptId: "special-angles",
    make(r) {
      const facts: [fn: "sine" | "cosine" | "tangent", angle: number, value: number, swapped: number | null][] = [
        ["sine", 0, 0, 1],
        ["sine", 30, 0.5, null],
        ["sine", 90, 1, 0],
        ["cosine", 0, 1, 0],
        ["cosine", 60, 0.5, null],
        ["cosine", 90, 0, 1],
        ["tangent", 0, 0, null],
        ["tangent", 45, 1, null],
      ];
      const [fn, angle, value, swapped] = r.pick(facts);
      const k = r.int(1, 8);
      const what = `${fn} of ${angle} degrees`;
      return {
        prompt: k === 1 ? `What is ${what}?` : `What is ${k} times ${what}?`,
        expected: k * value,
        type: "numeric",
        hints: [`${what.charAt(0).toUpperCase() + what.slice(1)} is ${value === 0.5 ? "a half" : value}.`],
        explanation: `${what.charAt(0).toUpperCase() + what.slice(1)} is ${value === 0.5 ? "a half" : value}${k === 1 ? "" : `, and ${k} times that is ${k * value}`}.`,
        mis: swapped === null ? [] : [[k * swapped, "m-sin-cos-swap"]],
      };
    },
  },
  {
    id: "tr-identity",
    lessonId: TRIG,
    conceptId: "identity",
    make(r) {
      const [p0, q0, h] = r.pick(TRIPLES);
      const [s, c] = r.next() < 0.5 ? [p0, q0] : [q0, p0];
      const givenSine = r.next() < 0.5;
      const [given, want] = givenSine ? [s, c] : [c, s];
      const ans = frac(want, h);
      return {
        prompt: `Angle A is less than 90 degrees, and ${givenSine ? "sine" : "cosine"} A is ${given} over ${h}. What is ${givenSine ? "cosine" : "sine"} A? Say it as a fraction.`,
        expected: ans,
        type: "numeric",
        hints: [`Use sine squared plus cosine squared equals 1. ${given} squared is ${given * given}, and ${h} squared is ${h * h}.`],
        explanation: `1 minus ${given * given} over ${h * h} is ${want * want} over ${h * h}. Its square root is ${sayFrac(ans)}.`,
        mis: [[frac(h - given, h), "m-identity-no-square"]],
      };
    },
  },
  {
    id: "tr-height-tan",
    lessonId: TRIG,
    conceptId: "heights",
    make(r) {
      const d = r.int(4, 60);
      const thing = r.pick(["tower", "tree", "pole", "building", "temple spire"]);
      return {
        prompt: `You stand ${d} metres from a ${thing}. The angle of elevation of its top is 45 degrees. How tall is the ${thing}, in metres?`,
        expected: d,
        type: "numeric",
        hints: ["Tangent of the angle is height over distance, and tangent of 45 degrees is 1."],
        explanation: `Height over ${d} equals 1, so the ${thing} is ${d} metres tall.`,
      };
    },
  },
  {
    id: "tr-height-sin",
    lessonId: TRIG,
    conceptId: "heights",
    make(r) {
      const len = 2 * r.int(2, 30);
      const thing = r.pick(["ladder", "kite string", "slide", "ramp"]);
      return {
        prompt: `A ${thing} ${len} metres long makes an angle of 30 degrees with the ground. How high does its top end reach, in metres?`,
        expected: len / 2,
        type: "numeric",
        hints: ["Height over length is sine of 30 degrees, which is a half.", "So height is length times a half."],
        explanation: `${len} times a half is ${len / 2} metres.`,
        mis: [[len * 2, "m-sine-divide"]],
      };
    },
  },
  // ---------- Statistics ----------
  {
    id: "st-range",
    lessonId: STAT,
    conceptId: "data-range",
    make(r) {
      const n = r.int(4, 6);
      let v = values(r, n, 3, 40);
      while (Math.max(...v) === Math.min(...v)) v = values(r, n, 3, 40);
      const what = r.pick(["marks in a test", "runs in some matches", "temperatures in degrees", "heights of plants in centimetres", "books read by friends"]);
      const hi = Math.max(...v);
      const lo = Math.min(...v);
      return {
        prompt: `The ${what} were ${listOf(v)}. What is the range?`,
        expected: hi - lo,
        type: "numeric",
        hints: ["The range is the highest value minus the lowest.", `The highest is ${hi}.`],
        explanation: `The highest is ${hi} and the lowest is ${lo}. ${hi} minus ${lo} is ${hi - lo}.`,
        mis: [[hi, "m-range-highest"]],
      };
    },
  },
  {
    id: "st-bar-tallest",
    lessonId: STAT,
    conceptId: "bar-charts",
    make(r) {
      const n = r.int(4, 6);
      let v = values(r, n, 2, 30);
      // the tallest bar is never the last one played, so "the last note" is always wrong
      while (new Set(v).size !== n || v[n - 1] === Math.max(...v)) v = values(r, n, 2, 30);
      const top = Math.max(...v);
      const what = r.pick(["books borrowed each day", "rainfall in millimetres each month", "students in each club", "goals scored by each team"]);
      return {
        prompt: `A bar chart of ${what} plays ${n} notes, one for each of ${listOf(v)}. What is the value of the highest note?`,
        expected: top,
        type: "numeric",
        hints: ["A taller bar gives a higher note.", "So find the biggest value."],
        explanation: `${top} is the biggest value, so its bar is the tallest and its note is the highest.`,
        mis: [[v[n - 1], "m-tallest-last"]],
      };
    },
  },
  {
    id: "st-bar-difference",
    lessonId: STAT,
    conceptId: "bar-charts",
    make(r) {
      const days = ["Monday", "Tuesday", "Wednesday", "Thursday", "Friday"];
      const v = values(r, 5, 3, 25);
      let i = r.int(0, 4);
      let j = r.int(0, 4);
      while (j === i || v[i] === v[j]) {
        j = r.int(0, 4);
        if (j !== i && v[i] === v[j]) v[j] += 1;
      }
      if (v[i] < v[j]) [i, j] = [j, i];
      return {
        prompt: `A bar chart shows books borrowed: ${days.map((d, k) => `${d} ${v[k]}`).join(", ")}. How many more books were borrowed on ${days[i]} than on ${days[j]}?`,
        expected: v[i] - v[j],
        type: "numeric",
        hints: [`${days[i]} has ${v[i]} and ${days[j]} has ${v[j]}.`, "Subtract the smaller from the bigger."],
        explanation: `${v[i]} minus ${v[j]} is ${v[i] - v[j]}.`,
      };
    },
  },
  {
    id: "st-mean",
    lessonId: STAT,
    conceptId: "mean",
    make(r) {
      const n = r.int(3, 6);
      const m = r.int(4, 30);
      // n values around the mean whose differences from it add up to 0, so the mean is a whole number
      const v = Array.from({ length: n }, () => m);
      for (let k = 0; k < n; k++) {
        const a = r.int(0, n - 1);
        const b = r.int(0, n - 1);
        const d = r.int(1, Math.min(4, m - 1));
        if (a !== b && v[b] - d >= 1) {
          v[a] += d;
          v[b] -= d;
        }
      }
      const total = m * n;
      const what = r.pick(["marks", "runs", "pencils", "minutes of reading", "kilometres cycled"]);
      return {
        prompt: `Find the mean of these ${what}: ${listOf(v)}.`,
        expected: m,
        type: "numeric",
        hints: ["Add them all up first.", `The total is ${total}. Now divide by ${n}.`],
        explanation: `The total is ${total}. There are ${n} values, and ${total} divided by ${n} is ${m}.`,
        mis: [[total, "m-mean-total"]],
      };
    },
  },
  {
    id: "st-median-odd",
    lessonId: STAT,
    conceptId: "median-mode",
    make(r) {
      const n = r.pick([3, 5, 7]);
      let v = values(r, n, 1, 30);
      const mid = Math.floor(n / 2);
      // the middle of the list as given is NOT the median, so forgetting to sort is caught
      while (new Set(v).size !== n || v[mid] === sorted(v)[mid]) v = values(r, n, 1, 30);
      const s = sorted(v);
      return {
        prompt: `Find the median of ${listOf(v)}.`,
        expected: s[mid],
        type: "numeric",
        hints: ["Put the numbers in order first.", `In order: ${listOf(s)}.`],
        explanation: `In order: ${listOf(s)}. The middle one, number ${mid + 1} of ${n}, is ${s[mid]}.`,
        mis: [[v[mid], "m-median-unsorted"]],
      };
    },
  },
  {
    id: "st-median-even",
    lessonId: STAT,
    conceptId: "median-mode",
    make(r) {
      const n = r.pick([4, 6]);
      let v = values(r, n, 1, 30);
      const s0 = () => sorted(v);
      // two different middle values, an even sum so the median is a whole number
      while (new Set(v).size !== n || (s0()[n / 2 - 1] + s0()[n / 2]) % 2 !== 0) v = values(r, n, 1, 30);
      const s = sorted(v);
      const a = s[n / 2 - 1];
      const b = s[n / 2];
      return {
        prompt: `Find the median of ${listOf(v)}.`,
        expected: (a + b) / 2,
        type: "numeric",
        hints: ["Put the numbers in order first.", `With ${n} values, two are in the middle: ${a} and ${b}. Find halfway between them.`],
        explanation: `In order: ${listOf(s)}. The two middle values are ${a} and ${b}. Halfway between them is ${(a + b) / 2}.`,
        mis: [
          [a, "m-median-even"],
          [b, "m-median-even"],
        ],
      };
    },
  },
  {
    id: "st-mode",
    lessonId: STAT,
    conceptId: "median-mode",
    make(r) {
      // one value three times, a bigger value once, a few others once
      const mode = r.int(1, 15);
      const big = mode + r.int(3, 10);
      const others = [r.int(1, 25), r.int(1, 25)].filter((x) => x !== mode && x !== big && x < big);
      const v = [mode, mode, mode, big, ...new Set(others)];
      for (let k = v.length - 1; k > 0; k--) {
        const j = r.int(0, k);
        [v[k], v[j]] = [v[j], v[k]];
      }
      return {
        prompt: `Find the mode of ${listOf(v)}.`,
        expected: mode,
        type: "numeric",
        hints: ["The mode is the value that comes most often.", "Count how many times each value comes."],
        explanation: `${mode} comes three times, more than any other value, so the mode is ${mode}.`,
        mis: [[big, "m-mode-largest"]],
      };
    },
  },
];
