import { describe, expect, it } from "vitest";
import { START_GRAPH, applyGraph, keyToGraph, meetPoints, parseGraph, roots, sweepSounds, type GraphState } from "@/lib/lab/graph";
import { parseExpr } from "@/lib/math/expr";
import { toNum } from "@/lib/math/rational";

const P = (s: string) => {
  const r = parseExpr(s);
  if (!r.ok) throw new Error(r.error);
  return r.value;
};

function run(lines: string[], s: GraphState = START_GRAPH) {
  const out: string[] = [];
  for (const t of lines) {
    const a = parseGraph(t, s);
    if (!a) {
      out.push(`NULL ${t}`);
      continue;
    }
    const r = applyGraph(s, a);
    s = r.state;
    out.push(r.speech);
  }
  return { s, out };
}

describe("audio graphs: understanding", () => {
  it("plots a spoken line and describes it", () => {
    const { s, out } = run(["plot y equals 2 x plus 1"]);
    expect(s.plots).toHaveLength(1);
    expect(out[0]).toMatch(/rising/);
    expect(out[0]).toMatch(/y axis at 1/);
    expect(out[0]).toMatch(/x axis at minus 1 half/);
  });
  it("finds both intercepts by ear (the done-when test)", () => {
    const { out } = run(["y = 2x - 4", "where does it cross the x axis", "where does it cross the y axis"]);
    expect(out[1]).toMatch(/x axis at x 2\b/);
    expect(out[2]).toMatch(/y minus 4/);
  });
  it("walks along a line and reads points", () => {
    const { s, out } = run(["y = 2x + 1", "walk", "right", "right", "what is y when x is minus 3"]);
    expect(out[2]).toBe("x 1, y 3.");
    expect(out[3]).toBe("x 2, y 5.");
    expect(out[4]).toBe("x -3, y minus 5.".replace("x -3", "x minus 3"));
    expect(s.cursor).toBe(-3);
  });
  it("compares two lines and finds where they meet (pair of linear equations)", () => {
    const { out } = run(["y = 2x + 1", "compare with y equals minus x plus 4", "where do they meet"]);
    expect(out[2]).toMatch(/x 1, y 3/);
    const par = run(["y = 2x + 1", "and y = 2x + 5", "meet"]);
    expect(par.out[2]).toMatch(/parallel/);
    const same = run(["y = 2x + 2", "and y = 2(x + 1)", "meet"]);
    expect(same.out[2]).toMatch(/same line/);
  });
  it("handles parabolas: shape, turning point and roots", () => {
    const { out } = run(["y = x squared minus 4", "turning point", "x axis"]);
    expect(out[0]).toMatch(/U, opening upwards/);
    expect(out[1]).toMatch(/lowest point is at x 0, y minus 4/);
    expect(out[2]).toMatch(/minus 2 and at x 2/);
    expect(run(["y = x^2 + 1", "x axis"]).out[1]).toMatch(/never meets/);
    expect(run(["y = -x^2 + 4"]).out[0]).toMatch(/hill/);
    expect(run(["y = x^2 - 2", "x axis"]).out[1]).toMatch(/about 1.41/);
  });
  it("reads a table of values and bar charts", () => {
    expect(run(["y = 3x", "table"]).out[1]).toMatch(/when x is 2, y is 6/);
    expect(run(["bar chart 4, 7, 2 and 9"]).out[0]).toMatch(/4 bars, from left to right: 4, 7, 2, 9\. The tallest is bar 4, at 9\. The shortest is bar 3, at 2\..*mean, median, mode or range/);
  });
  it("doesn't claim other phrases", () => {
    expect(parseGraph("hello there", START_GRAPH)).toBeNull();
    expect(parseGraph("move 3 right", START_GRAPH)?.kind).toBe("step");
    expect(parseGraph("2 + 3", START_GRAPH)).toBeNull();
  });
  it("gives a friendly answer before anything is plotted", () => {
    expect(run(["x axis"]).out[0]).toMatch(/no graph yet/);
  });
});

describe("audio graphs: maths and sound", () => {
  it("roots are exact when they can be", () => {
    expect(roots(P("x^2 - 5x + 6")).exact.map(toNum)).toEqual([2, 3]);
    expect(roots(P("x^3 - x")).exact.map(toNum)).toEqual([-1, 0, 1]);
    expect(meetPoints(P("x"), P("4 - x")).xs).toEqual([2]);
  });
  it("a rising line rises in pitch, chimes at the x axis and knocks at the y axis", () => {
    const s = { ...START_GRAPH };
    const snd = sweepSounds(P("x"), s);
    const sweeps = snd.filter((x) => x.kind === "sweep");
    expect(sweeps[0].freq).toBeLessThan(sweeps[sweeps.length - 1].freq);
    expect(sweeps[0].pan).toBeLessThan(0);
    expect(sweeps[sweeps.length - 1].pan).toBeGreaterThan(0);
    expect(snd.some((x) => x.kind === "chime")).toBe(true);
    expect(snd.some((x) => x.kind === "click")).toBe(true);
    expect(sweeps[0].wave).toBe("sawtooth"); // below the x axis
  });
  it("arrow keys walk", () => {
    expect(keyToGraph("ArrowRight", false, START_GRAPH)).toEqual({ kind: "step", by: 1 });
    expect(keyToGraph("ArrowLeft", true, START_GRAPH)).toEqual({ kind: "step", by: -5 });
    expect(keyToGraph("q", false, START_GRAPH)).toBeNull();
  });
});

describe("decimals in a graph", () => {
  const speak = (t: string) => {
    const a = parseGraph(t, START_GRAPH);
    return a ? applyGraph(START_GRAPH, a).speech : "";
  };
  it("keeps the decimal point: 0.5x is a half, not 0 then 5x", () => {
    expect(speak("plot y = 0.5x + 1")).toMatch(/^y equals x over 2 plus 1\. A straight line rising/);
    expect(speak("plot y = 1.5x - 3")).toMatch(/^y equals 3 x over 2 minus 3/);
    expect(speak("plot y equals 0.5 x plus 1")).toMatch(/x axis at minus 2/);
  });
  it("still ignores a full stop at the end", () => {
    expect(speak("plot y = 2x + 1.")).toMatch(/^y equals 2 x plus 1\./);
  });
});

// ---- what judges type into Audio Graphs (Phase 13) --------------------------------------
describe("graph inputs people really type", () => {
  const say = (t: string, s: GraphState = START_GRAPH) => {
    const a = parseGraph(t, s);
    if (!a) return "NULL";
    return applyGraph(s, a).speech;
  };
  it.each([
    ["plot y = -x + 3", /falling.*y axis at 3 and the x axis at 3/],
    ["plot y = x² - 4", /parabola.*opening upwards/],
    ["plot y equals minus x plus 3", /y equals minus x plus 3/],
    ["plot y = x by 2", /y equals x over 2/],
    ["plot y = twice x", /y equals 2 x\./],
    ["plot y = 2x + 1 please", /y equals 2 x plus 1/],
    ["Plot Y = 2X + 1", /y axis at 1 and the x axis at minus 1 half/],
    ["plot y = (x+1)(x-2)", /x squared minus x minus 2/],
  ])("%s", (t, re) => expect(say(t)).toMatch(re));
  it("NCERT's ax + by = c form is plotted as the same line", () => {
    expect(say("plot 2x + 3y = 6")).toMatch(/^2 x plus 3 y equals 6\. That is the same line as y equals minus 2 x over 3 plus 2\./);
    expect(say("x + y = 5")).toMatch(/same line as y equals minus x plus 5/);
    expect(say("plot 2y = 4x + 2")).toMatch(/same line as y equals 2 x plus 1/);
    expect(say("plot y - 1 = 2x")).toMatch(/same line as y equals 2 x plus 1/);
  });
  it("two lines at once, and where they meet", () => {
    expect(say("plot y = 2x + 1 and y = x")).toMatch(/^Two lines\..*meet at x minus 1, y minus 1/);
    expect(say("x + y = 5 and x - y = 1")).toMatch(/meet at x 3, y 2/);
    const a = parseGraph("plot x + y = 5 and x - y = 1", START_GRAPH)!;
    expect(applyGraph(START_GRAPH, a).state.plots).toHaveLength(2);
  });
  it("things it can't play get a clear reason, never silence", () => {
    expect(say("plot x = 3")).toMatch(/vertical line.*x 3/);
    expect(say("plot y = 1/x")).toMatch(/Dividing by x isn't supported/);
    expect(say("plot y = sin x")).toMatch(/Trigonometry/);
    expect(say("plot y = |x|")).toMatch(/absolute values/);
    expect(say("plot xy = 4")).toMatch(/multiplied together/);
  });
  it("x when y is …, and asking what is plotted", () => {
    const s = applyGraph(START_GRAPH, parseGraph("plot y = 2x + 1", START_GRAPH)!).state;
    expect(say("what is x when y is 5", s)).toBe("y is 5 when x is 2. That point is x 2, y 5.");
    expect(say("x when y = 0", s)).toMatch(/x is minus 1 half/);
    expect(say("what is the equation", s)).toMatch(/^y equals 2 x plus 1/);
    const q = applyGraph(START_GRAPH, parseGraph("plot y = x^2", START_GRAPH)!).state;
    expect(say("x when y is 4", q)).toMatch(/x is minus 2 and when x is 2/);
    expect(say("x when y is -1", q)).toMatch(/never reaches y minus 1/);
  });
});

describe("bar charts by ear: mean, median, mode and range", () => {
  const chart = (extra: string[]) => run(["bar chart 4, 7, 2, 9, 7", ...extra]);
  it("answers statistics questions with the working", () => {
    const { out } = chart(["what is the mean", "median", "what is the mode", "range", "tallest bar", "shortest", "put them in order", "total"]);
    expect(out[1]).toMatch(/total is 29\. There are 5 bars\. 29 divided by 5 gives a mean of about 5\.8\./);
    expect(out[2]).toMatch(/In order: 2, 4, 7, 7, 9\. The middle one, number 3 of 5, is 7\. So the median is 7\./);
    expect(out[3]).toMatch(/The mode is 7\. It comes 2 times/);
    expect(out[4]).toMatch(/9 minus 2 gives a range of 7/);
    expect(out[5]).toMatch(/tallest is bar 4, at 9/);
    expect(out[6]).toMatch(/shortest is bar 3, at 2/);
    expect(out[7]).toMatch(/smallest to largest: 2, 4, 7, 7, 9/);
    expect(out[8]).toMatch(/total is 29/);
  });
  it("handles an even count, no mode and two modes", () => {
    expect(run(["bars 3, 9, 5, 11", "median"]).out[1]).toMatch(/two in the middle, 5 and 9\. Halfway between them is 7/);
    expect(run(["bars 1, 2, 4", "mode"]).out[1]).toMatch(/no mode/);
    expect(run(["bars 2, 2, 5, 5, 8", "mode"]).out[1]).toMatch(/2 modes: 2 and 5/);
    expect(run(["bars 10, 20, 30, 40", "average"]).out[1]).toMatch(/mean of 25\./);
  });
  it("understands Hindi and Gujarati words for the statistics", () => {
    expect(run(["bars 2, 4, 6", "औसत"]).out[1]).toMatch(/mean of 4/);
    expect(run(["bars 2, 4, 6", "મધ્યસ્થ"]).out[1]).toMatch(/median is 4/);
    expect(run(["bars 2, 2, 6", "બહુલક"]).out[1]).toMatch(/mode is 2/);
  });
  it("steps bar by bar, with a sound for each", () => {
    const r = chart(["walk", "right", "right", "bar 5", "right"]);
    expect(r.out.slice(1)).toEqual(["bar 1: 4. Say right or left, or use the arrow keys, to go from bar to bar.", "bar 2: 7.", "bar 3: 2.", "bar 5: 7.", "bar 5: 7. That's the last bar."]);
    const s = chart(["walk"]).s;
    expect(applyGraph(s, { kind: "step", by: 1 }).sounds).toHaveLength(1);
    expect(run(["bars 1, 2", "bar 7"]).out[1]).toMatch(/only 2 bars/);
  });
  it("plays the tallest bar again when asked, and keeps line commands for lines", () => {
    expect(applyGraph(chart([]).s, { kind: "barStat", stat: "max" }).sounds).toHaveLength(1);
    expect(applyGraph(START_GRAPH, { kind: "barStat", stat: "mean" }).speech).toMatch(/no bar chart yet/);
    // after plotting a line, "mean" is not a bar question
    expect(parseGraph("mean", run(["y = 2x"]).s)).toBeNull();
    // a new bar chart replaces the lines
    expect(run(["y = 2x", "bar graph of 1, 2, 3"]).s.plots).toHaveLength(0);
  });
});
