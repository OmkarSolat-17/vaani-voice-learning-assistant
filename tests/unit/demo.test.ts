import { describe, expect, it } from "vitest";
import { buildDemo, demoMs, estimateMs } from "@/lib/demo/script";
import { demoGujarati } from "@/lib/demo/gujarati";
import { SAMPLE } from "@/components/Home/HearVaaNi";
import { parsePageCommand } from "@/lib/voice/pageCommands";

const moments = buildDemo(demoGujarati());
const said = (id: string) =>
  moments
    .find((m) => m.id === id)!
    .steps.filter((s) => s.who === "vaani")
    .map((s) => s.text)
    .join(" ");

describe("demo mode: Asha's three moments", () => {
  it("has the three moments in story order, each with a try-it-yourself link", () => {
    expect(moments.map((m) => m.id)).toEqual(["graph", "solve", "gujarati"]);
    expect(moments.map((m) => m.tryHref)).toEqual(["/lab?graph=2x%2B1", "/lab?solve=2x%2B5%3D13", "/learn/math-linear-two-variables"]);
  });

  it("moment 1: the real Audio Graph plays y = 2x + 1 and finds both crossings", () => {
    const g = moments[0];
    const plot = g.steps.find((s) => s.who === "vaani")!;
    expect(plot.sounds?.length).toBeGreaterThan(0);
    expect(said("graph")).toContain("crosses the y axis at 1 and the x axis at minus 1 half");
    expect(said("graph")).toContain("where x is 0");
    expect(said("graph")).toContain("x axis at x minus 1 half");
    // Keyboard instructions for a student at the keys are trimmed for the demo.
    expect(said("graph")).not.toContain("Say walk");
  });

  it("moment 2: the real step checker catches the sign slip, then confirms x = 4", () => {
    const text = said("solve");
    expect(text).toContain("kept its sign");
    expect(text).toContain("2 x equals 8");
    expect(text).toContain("x equals 4");
    expect(text.indexOf("kept its sign")).toBeLessThan(text.indexOf("x equals 4"));
  });

  it("moment 3: VaaNi's Gujarati lines come from the Gujarati lesson, in Gujarati script", () => {
    const g = moments[2];
    const v = g.steps.filter((s) => s.who === "vaani");
    expect(v).toHaveLength(3);
    for (const s of v) {
      expect(s.lang).toBe("gu-IN");
      expect(s.text).toMatch(/[\u0A80-\u0AFF]/);
    }
    expect(v[0].text).toContain(demoGujarati().narration);
  });

  it("fits in under 3 minutes at normal speed (the plan's 'done when')", () => {
    expect(demoMs(moments)).toBeLessThan(180_000);
    expect(demoMs(moments)).toBeGreaterThan(60_000);
  });

  it("every line has a language and speakable text", () => {
    for (const m of moments)
      for (const s of m.steps) {
        expect(s.text.trim().length).toBeGreaterThan(3);
        expect(["en-IN", "gu-IN"]).toContain(s.lang);
        expect(estimateMs(s)).toBeGreaterThan(400);
      }
  });
});

describe("Hear VaaNi sample", () => {
  it("is about 15 seconds and uses all three languages", () => {
    const ms = SAMPLE.reduce((t, l) => t + estimateMs({ who: "vaani", ...l }), 0);
    expect(ms).toBeGreaterThan(9_000);
    expect(ms).toBeLessThan(20_000);
    expect(new Set(SAMPLE.map((l) => l.lang))).toEqual(new Set(["en-IN", "hi-IN", "gu-IN"]));
  });
});

describe("voice: open the demo", () => {
  it.each(["demo", "play the demo", "judges demo", "open demo mode", "asha's story"])("%s", (t) => {
    expect(parsePageCommand(t, []).kind).toBe("demo");
  });
  it("does not steal other commands", () => {
    expect(parsePageCommand("maths lab", []).kind).toBe("lab");
    expect(parsePageCommand("exam practice", []).kind).toBe("exam");
  });
});
