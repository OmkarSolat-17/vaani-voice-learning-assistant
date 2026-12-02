import { describe, expect, it } from "vitest";
import { labGraphHref, labSolveHref, lessonGraph, workedExampleSpeech } from "@/lib/lab/lessonGraph";
import { listLessons } from "@/lib/lessons/loader";

describe("lessonGraph", () => {
  it("plays a line, then says where it crosses both axes", () => {
    const g = lessonGraph(["y = 2x - 4"])!;
    expect(g.sounds.length).toBeGreaterThan(10);
    expect(g.ms).toBeGreaterThan(1000);
    expect(g.speech).toMatch(/y axis at minus 4/);
    expect(g.speech).toMatch(/x axis at 2/);
    expect(g.sounds.some((s) => s.kind === "chime")).toBe(true);
  });
  it("describes two lines and where they meet", () => {
    const g = lessonGraph(["y = 2x + 1", "y = -x + 4"])!;
    expect(g.state.plots).toHaveLength(2);
    expect(g.speech).toMatch(/meet at x 1, y 3/);
  });
  it("hears a curve that never meets the x axis", () => {
    expect(lessonGraph(["y = x^2 + 1"])!.speech).toMatch(/never touches the x axis/);
  });
  it("refuses what it can't plot", () => {
    expect(lessonGraph(["banana"])).toBeNull();
    expect(lessonGraph([])).toBeNull();
  });
  it("builds Maths Lab links", () => {
    expect(labGraphHref(["y = 2x + 1"])).toBe("/lab?graph=y%20%3D%202x%20%2B%201");
    expect(labGraphHref(["y = x", "y = 3x"])).toContain("&graph2=");
    expect(labSolveHref("2x + 6 = 0")).toBe("/lab?solve=2x%20%2B%206%20%3D%200");
  });
  it("reads worked examples with numbered steps", () => {
    const s = workedExampleSpeech({ problem: "Find x.", steps: ["Add 3.", "Divide by 2."], answer: "x is 4." });
    expect(s).toBe("Worked example. Find x. Step 1. Add 3. Step 2. Divide by 2. Answer: x is 4.");
  });
  it("every lesson graph can be heard", () => {
    const graphs = listLessons().flatMap((l) => l.sections.flatMap((s) => (s.graph ? [s.graph.plots] : [])));
    expect(graphs.length).toBeGreaterThanOrEqual(4);
    for (const p of graphs) expect(lessonGraph(p), p.join(" & ")).not.toBeNull();
  });
});
