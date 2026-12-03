import { describe, expect, it } from "vitest";
import { SOLVE_PROBLEMS, applyStep, parseStep, sayProblem, startSolve, workSteps, type SolveState } from "@/lib/lab/stepSolve";

function begin(t: string): SolveState {
  const s = startSolve(t);
  if (!s || "error" in s) throw new Error(`could not start ${t}`);
  return s;
}
function steps(start: string, said: string[]) {
  let s = begin(start);
  const out: ReturnType<typeof applyStep>[] = [];
  for (const t of said) {
    const inp = parseStep(t);
    if (!inp) throw new Error(`not a step: ${t}`);
    const r = applyStep(s, inp);
    s = r.state;
    out.push(r);
  }
  return { s, out };
}
const lastMistake = (start: string, said: string[]) => steps(start, said).out.at(-1)?.mistake;

// The "done when" test from the plan: 20 typical mistakes caught at the right step.
describe("Solve with me: catches typical mistakes at the right step", () => {
  it.each([
    ["2x + 3 = 11", [], "2x = 14", "sign-not-changed"],
    ["2x + 3 = 11", [], "2x = 11", "one-side-only"],
    ["2x + 3 = 11", [], "2x = 7", "arithmetic"],
    ["2x + 3 = 11", ["2x = 8"], "x = 16", "divide-wrong-way"],
    ["2x + 3 = 11", ["2x = 8"], "x = 6", "subtract-instead-of-divide"],
    ["2x + 3 = 11", ["2x = 8"], "x = 1/4", "divide-upside-down"],
    ["2x + 3 = 11", ["2x = 8"], "x = 8", "one-side-only"],
    ["4x = 28", [], "x = 112", "divide-wrong-way"],
    ["x/3 = 6", [], "x = 2", "multiply-wrong-way"],
    ["2x + 4 = 10", [], "x + 4 = 5", "divide-not-every-term"],
    ["2x + 4 = 10", [], "x = 1", "wrong-answer"],
    ["x - 4 = -9", [], "x = -13", "sign-not-changed"],
    ["x - 6 = 10", [], "x = 4", "sign-not-changed"],
    ["5x - 3 = 2x + 9", [], "7x - 3 = 9", "sign-not-changed"],
    ["7x + 2 = 3x + 18", [], "10x + 2 = 18", "sign-not-changed"],
    ["5x - 3 = 2x + 9", ["3x - 3 = 9"], "3x = 6", "sign-not-changed"],
    ["5x - 3 = 2x + 9", ["3x - 3 = 9"], "3x = 9", "one-side-only"],
    ["5x - 3 = 2x + 9", ["3x - 3 = 9", "3x = 12"], "x = 36", "divide-wrong-way"],
    ["3(x - 2) = 12", [], "3x - 2 = 12", "bracket-not-every-term"],
    ["2(x + 5) = x + 14", [], "2x + 5 = x + 14", "bracket-not-every-term"],
    ["3x + 4 = -11", [], "3x = -7", "sign-not-changed"],
    ["3x + 4 = -11", ["3x = -15"], "x = -45", "divide-wrong-way"],
  ] as [string, string[], string, string][])("%s then %j, says %s: %s", (start, before, said, mistake) => {
    expect(lastMistake(start, [...before, said])).toBe(mistake);
  });

  it("never counts a correct line as a mistake", () => {
    const { s, out } = steps("5x - 3 = 2x + 9", ["3x - 3 = 9", "3x = 12", "x = 4"]);
    expect(out.every((r) => r.tone === "correct")).toBe(true);
    expect(s.done).toBe(true);
    expect(s.mistakes).toBe(0);
  });
});

describe("Solve with me: steps said in words", () => {
  it("applies operations to both sides and reads the new line", () => {
    const { out, s } = steps("solve 2 x plus 3 equals 11", ["subtract 3 from both sides", "divide both sides by 2"]);
    expect(out[0].speech).toMatch(/2 x equals 8/);
    expect(out[1].speech).toMatch(/x equals 4. Solved in 2 steps with no slips/);
    expect(out[1].speech).toMatch(/left side is 11 and the right side is 11/);
    expect(s.done).toBe(true);
  });
  it("moves a term across and changes its sign", () => {
    const { out } = steps("2x + 4 = 10", ["take 4 to the other side"]);
    expect(out[0].speech).toMatch(/becomes minus 4: 2 x equals 6/);
    expect(steps("5x - 3 = 2x + 9", ["move 2x to the left"]).out[0].speech).toMatch(/3 x minus 3 equals 9/);
  });
  it("warns, without blocking, when a step makes things harder", () => {
    const r = steps("2x + 3 = 11", ["add 3 to both sides"]).out[0];
    expect(r.tone).toBe("notice");
    expect(r.speech).toMatch(/undo/);
  });
  it("gives a question first, then the step", () => {
    const { out } = steps("2x + 3 = 11", ["hint", "hint"]);
    expect(out[0].speech).toMatch(/Which number is added/);
    expect(out[1].speech).toMatch(/Subtract 3 from both sides/);
  });
  it("handles brackets and fractions", () => {
    expect(steps("3(x - 2) = 12", ["open the brackets"]).out[0].speech).toMatch(/3 x minus 6 equals 12/);
    expect(steps("x/2 + 3 = 7", ["multiply both sides by 2"]).out[0].speech).toMatch(/x plus 6 equals 14/);
    expect(sayProblem(begin("3(x - 2) = 12"))).toBe("3 bracket x minus 2 close bracket equals 12");
  });
  it("undo, read all and check", () => {
    const { out } = steps("2x + 3 = 11", ["2x = 8", "undo", "2x = 8", "x = 4", "read all", "check"]);
    expect(out[1].speech).toMatch(/Taken back/);
    expect(out[4].speech).toMatch(/^Start: 2 x plus 3 equals 11/);
    expect(out[5].tone).toBe("correct");
  });
  it("refuses division by zero and dividing by x", () => {
    expect(steps("2x = 8", ["divide by 0"]).out[0].tone).toBe("incorrect");
    expect(steps("2x = 8", ["divide by x"]).out[0].tone).toBe("notice");
  });
  it("shows a worked solution for every built-in problem", () => {
    for (const p of SOLVE_PROBLEMS) {
      const s = begin(p.text);
      const w = workSteps(s.lines[0].eq);
      expect(w.length).toBeGreaterThan(0);
      expect(w.at(-1)!.eq.left.length + w.at(-1)!.eq.right.length).toBeLessThanOrEqual(3);
    }
  });
  it("is honest about what it can't do", () => {
    expect(startSolve("x^2 = 9")).toMatchObject({ error: expect.stringMatching(/linear/) });
    expect(startSolve("hello")).toBeNull();
    expect(parseStep("what is the capital of france")).toBeNull();
  });
});

describe("decimals in a spoken or typed step", () => {
  const s = startSolve("2x+5=13") as SolveState;
  it("keeps the decimal point: 6.5 is not 6 times 5", () => {
    const st = parseStep("x = 6.5");
    expect(st).toMatchObject({ kind: "line", eq: { right: [{ n: 13, d: 2 }] } });
    expect(applyStep(s, st!).speech).toMatch(/divide by 2/);
  });
  it("still ignores a full stop at the end", () => {
    expect(parseStep("x = 4.")).toMatchObject({ kind: "line", eq: { right: [{ n: 4, d: 1 }] } });
    expect(parseStep("x = 0.5.")).toMatchObject({ kind: "line", eq: { right: [{ n: 1, d: 2 }] } });
  });
  it("reads a decimal in an operation", () => {
    expect(parseStep("subtract 2.5 from both sides")).toMatchObject({ kind: "op", op: "sub", value: [{ n: 5, d: 2 }] });
  });
});
