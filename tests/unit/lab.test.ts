import { describe, expect, it } from "vitest";
import { labText } from "@/lib/lab/text";
import { compareSounds, fractionSounds, moveSounds, panFor, percentSounds, pitchFor, soundsLength, HIGH_HZ, LOW_HZ } from "@/lib/lab/sonify";
import { applyLine, keyToLine, parseLine, START_LINE } from "@/lib/lab/numberLine";
import { applyPizza, fractionWords, parsePizza, START_PIZZA } from "@/lib/lab/fractions";
import { applyPercent, parsePercent } from "@/lib/lab/percentBar";
import { solve, CALC_EXAMPLES, type Working } from "@/lib/lab/calculator";
import { drillFor, gradeDrill, parseTrick, TRICKS } from "@/lib/lab/tricks";
import { ACTIVITIES, LAB_INTRO, parseActivity } from "@/lib/lab/activities";
import { setLabHandler, tryLab } from "@/lib/lab/bus";
import { pageOrientation, parsePageCommand } from "@/lib/voice/pageCommands";

const said = (s: string) => labText(s);
const SYMBOLS = /%|₹|\d\/\d|\d:\d/;

describe("lab text", () => {
  it("keeps words literal but turns spoken fractions into a/b", () => {
    expect(labText("from minus 50 to 50")).toBe("from minus 50 to 50");
    expect(labText("compare three over four and two over three")).toBe("compare 3/4 and 2/3");
    expect(labText("two thirds plus a quarter")).toBe("2/3 plus 1/4");
    expect(labText("Cut into four, take three")).toBe("cut into 4 take 3");
    expect(labText("fifteen percent of eight hundred")).toBe("15 percent of 800");
    expect(labText("read 1,50,000")).toBe("read 150000");
    expect(labText("two lakh fifty thousand")).toBe("250000");
  });
});

describe("sonify", () => {
  it("maps low numbers to low, left sounds and high numbers to high, right sounds", () => {
    expect(pitchFor(-20, -20, 20)).toBeCloseTo(LOW_HZ);
    expect(pitchFor(20, -20, 20)).toBeCloseTo(HIGH_HZ);
    expect(pitchFor(0, -20, 20)).toBeCloseTo(440);
    expect(panFor(-20, -20, 20)).toBe(-1);
    expect(panFor(20, -20, 20)).toBe(1);
    expect(pitchFor(5, 0, 10)).toBeLessThan(pitchFor(6, 0, 10));
  });
  it("clicks at zero and chimes on each ten", () => {
    const s = moveSounds(-2, 11, -20, 20);
    expect(s.filter((x) => x.kind === "click")).toHaveLength(1);
    expect(s.filter((x) => x.kind === "chime")).toHaveLength(1);
    expect(s.filter((x) => x.kind === "tone")).toHaveLength(12);
  });
  it("keeps long jumps to about two seconds", () => {
    expect(soundsLength(moveSounds(-500, 500, -500, 500))).toBeLessThan(2600);
    expect(soundsLength(moveSounds(0, 3, -20, 20))).toBeLessThan(1000);
  });
  it("plays taken pizza slices loudly", () => {
    const s = fractionSounds(3, 4);
    expect(s).toHaveLength(4);
    expect(s.filter((x) => x.gain > 0.1)).toHaveLength(3);
  });
  it("makes the bigger fraction the longer bar", () => {
    const [a, b] = compareSounds(3 / 4, 2 / 3);
    expect(a.dur).toBeGreaterThan(b.dur);
    expect(b.at).toBeGreaterThan(a.dur);
  });
  it("ticks at 25, 50 and 75 and chimes at 100", () => {
    expect(percentSounds(60).filter((x) => x.kind === "click")).toHaveLength(2);
    expect(percentSounds(10).filter((x) => x.kind === "click")).toHaveLength(0);
    expect(percentSounds(100).filter((x) => x.kind === "chime")).toHaveLength(1);
    expect(soundsLength(percentSounds(50))).toBeLessThan(soundsLength(percentSounds(90)));
  });
});

describe("number line", () => {
  it("understands spoken moves", () => {
    expect(parseLine(said("move three right"))).toEqual({ kind: "move", by: 3 });
    expect(parseLine(said("left two"))).toEqual({ kind: "move", by: -2 });
    expect(parseLine(said("move 4 steps left"))).toEqual({ kind: "move", by: -4 });
    expect(parseLine(said("right"))).toEqual({ kind: "move", by: 1 });
    expect(parseLine(said("plus five"))).toEqual({ kind: "move", by: 5 });
    expect(parseLine(said("take away 6"))).toEqual({ kind: "move", by: -6 });
    expect(parseLine(said("go to minus five"))).toEqual({ kind: "goto", to: -5 });
    expect(parseLine(said("seven"))).toEqual({ kind: "goto", to: 7 });
    expect(parseLine(said("where am I?"))).toEqual({ kind: "where" });
    expect(parseLine(said("from minus 50 to 50"))).toEqual({ kind: "range", min: -50, max: 50 });
    expect(parseLine(said("what is a fraction"))).toBeNull();
  });
  it("says where you are: 'At 7.'", () => {
    const r = applyLine({ ...START_LINE, pos: 7 }, { kind: "where" });
    expect(r.speech).toBe("At 7.");
  });
  it("moves, says the sum, and notices crossing zero", () => {
    const r = applyLine({ ...START_LINE, pos: -2 }, { kind: "move", by: 5 });
    expect(r.state.pos).toBe(3);
    expect(r.speech).toBe("5 steps right, to 3. minus 2 plus 5 is 3. You crossed zero.");
    expect(applyLine({ ...START_LINE, pos: 3 }, { kind: "move", by: -1 }).speech).toBe("1 step left, to 2. 3 minus 1 is 2.");
  });
  it("stops at the end of the line and says so", () => {
    const r = applyLine({ ...START_LINE, pos: 18 }, { kind: "move", by: 5 });
    expect(r.state.pos).toBe(20);
    expect(r.speech).toContain("end of the line");
    expect(applyLine({ ...START_LINE, pos: 20 }, { kind: "move", by: 1 }).speech).toMatch(/^Still at 20/);
  });
  it("changes the range and keeps you on it", () => {
    const r = applyLine({ ...START_LINE, pos: 15 }, { kind: "range", min: 0, max: 10 });
    expect(r.state).toEqual({ pos: 10, min: 0, max: 10 });
    expect(applyLine(START_LINE, { kind: "range", min: 0, max: 1 }).state).toBe(START_LINE);
  });
  it("maps keys", () => {
    expect(keyToLine("ArrowRight", false, START_LINE)).toEqual({ kind: "move", by: 1 });
    expect(keyToLine("ArrowLeft", true, START_LINE)).toEqual({ kind: "move", by: -10 });
    expect(keyToLine("Home", false, START_LINE)).toEqual({ kind: "goto", to: -20 });
    expect(keyToLine("Enter", false, START_LINE)).toEqual({ kind: "where" });
    expect(keyToLine("a", false, START_LINE)).toBeNull();
  });
});

describe("fraction pizza", () => {
  it("names fractions in words", () => {
    expect(fractionWords(3, 4)).toBe("3 quarters");
    expect(fractionWords(1, 2)).toBe("1 half");
    expect(fractionWords(5, 13)).toBe("5 over 13");
  });
  it("understands cut and take", () => {
    expect(parsePizza(said("cut into four, take three"))).toEqual({ kind: "set", num: 3, den: 4 });
    expect(parsePizza(said("cut it into 8 slices and eat 2"))).toEqual({ kind: "set", num: 2, den: 8 });
    expect(parsePizza(said("two over five"))).toEqual({ kind: "set", num: 2, den: 5 });
    expect(parsePizza(said("take 1"))).toEqual({ kind: "set", num: 1, den: -1 });
    expect(parsePizza(said("compare three over four and two over three"))).toEqual({
      kind: "compare",
      a: { num: 3, den: 4 },
      b: { num: 2, den: 3 },
    });
  });
  it("describes a pizza with simplest form, decimal and percent", () => {
    const r = applyPizza(START_PIZZA, { kind: "set", num: 2, den: 8 });
    expect(r.speech).toBe("2 of 8 slices: 2 eighths. In simplest form that's 1 quarter. As a decimal 0.25, or 25 percent.");
    expect(r.sounds).toHaveLength(8);
    expect(applyPizza(START_PIZZA, { kind: "set", num: 3, den: 8 }).speech).toContain("As a decimal 0.375, or 37.5 percent.");
    expect(applyPizza(START_PIZZA, { kind: "set", num: 1, den: 3 }).speech).toContain("As a decimal 0.33 roughly, or 33.33 percent roughly.");
    expect(r.speech).not.toMatch(SYMBOLS);
  });
  it("keeps slices taken when re-cutting, and refuses impossible pizzas", () => {
    expect(applyPizza({ num: 3, den: 4 }, { kind: "set", num: -1, den: 6 }).pizza).toEqual({ num: 3, den: 6 });
    expect(applyPizza({ num: 3, den: 4 }, { kind: "set", num: 5, den: -1 }).pizza).toEqual({ num: 3, den: 4 });
    expect(applyPizza({ num: 3, den: 4 }, { kind: "set", num: 1, den: 20 }).speech).toContain("1 to 12");
  });
  it("compares fractions with a common denominator", () => {
    const r = applyPizza(START_PIZZA, { kind: "compare", a: { num: 3, den: 4 }, b: { num: 2, den: 3 } });
    expect(r.speech).toMatch(/^3 quarters is bigger\./);
    expect(r.speech).toContain("same denominator, 12: 9 twelfths and 8 twelfths");
    expect(applyPizza(START_PIZZA, { kind: "compare", a: { num: 1, den: 2 }, b: { num: 2, den: 4 } }).speech).toMatch(/^They are equal/);
  });
});

describe("percentage bar", () => {
  it("parses percentages", () => {
    expect(parsePercent(said("twenty five percent"))).toBe(25);
    expect(parsePercent("60%")).toBe(60);
    expect(parsePercent("150 percent")).toBeNull();
    expect(parsePercent("hello")).toBeNull();
  });
  it("describes landmarks and ticks", () => {
    expect(applyPercent(50).speech).toBe("50 percent: exactly half way. You heard 2 ticks. 50 percent means 50 out of every 100.");
    expect(applyPercent(80).speech).toContain("more than three quarters");
    expect(applyPercent(10).speech).toContain("no ticks");
  });
});

describe("step-by-step calculator", () => {
  const w = (s: string) => solve(said(s)) as Working;
  it("works out percent of a number in steps with reasons", () => {
    const r = w("fifteen percent of eight hundred");
    expect(r.value).toBe(120);
    expect(r.steps).toHaveLength(3);
    expect(r.steps.every((s) => s.why.length > 10)).toBe(true);
    expect(r.answer).toBe("15 percent of 800 is 120.");
  });
  it("handles fractions of amounts and adding fractions", () => {
    expect(w("three quarters of twenty").value).toBe(15);
    const add = w("two thirds plus one quarter");
    expect(add.value).toBeCloseTo(11 / 12);
    expect(add.answer).toBe("The answer is 11 over 12.");
    expect(w("1/2 plus 1/6").answer).toBe("The answer is 2 over 3.");
    expect(w("3/4 minus 1/4").answer).toBe("The answer is 1 over 2.");
  });
  it("converts, simplifies and finds percentages", () => {
    expect(w("3/8 as a decimal").value).toBe(0.375);
    expect(w("1/4 as a percent").value).toBe(25);
    expect(w("45 out of 60 as a percent").value).toBe(75);
    expect(w("simplify 18/24").answer).toBe("18 over 24 simplifies to 3 over 4.");
    expect(w("simplify the ratio 12 to 16").answer).toBe("12 to 16 simplifies to 3 to 4.");
  });
  it("does increases, discounts and profit", () => {
    expect(w("500 increased by 12 percent").value).toBe(560);
    expect(w("20 percent discount on 1500").value).toBe(1200);
    const p = w("cost 400, sold for 500");
    expect(p.value).toBe(25);
    expect(p.answer).toBe("A profit of 100, which is 25 percent.");
    expect(w("cost price 500 selling price 450").answer).toBe("A loss of 50, which is 10 percent.");
  });
  it("splits big multiplications into tens and ones", () => {
    const r = w("45 times 12");
    expect(r.value).toBe(540);
    expect(r.steps.map((s) => s.say)).toEqual([
      "Split 12 into 10 and 2.",
      "45 times 10 is 450.",
      "45 times 2 is 90.",
      "Add them: 450 plus 90 is 540.",
    ]);
    expect(w("17 divided by 5").steps[0].say).toBe("5 goes into 17 3 times, with 2 left over.");
  });
  it("reads big numbers the Indian way and converts to million", () => {
    const r = w("read 1,50,000");
    expect(r.value).toBe(150000);
    expect(r.answer).toBe("1 50 000 is read as 1 lakh 50 thousand.");
    expect(r.steps[0].say).toContain("The groups are 1, then 50, then 0 0 0.");
    expect(r.steps[2].say).toContain("150 thousand");
    expect(w("12345678 in words").answer).toContain("1 crore 23 lakh 45 thousand 678");
    expect(w("five million in lakh").answer).toBe("5 million is 50 lakh.");
    expect(w("2 crore in million").answer).toBe("2 crore is 20 million.");
    expect(w("2 crore in million").value).toBe(20);
    expect(w("20 percent discount on 2 lakh").answer).toBe("The new amount is 1 lakh 60 thousand.");
  });
  it("explains impossible sums and ignores what it can't do", () => {
    expect(solve("5 divided by 0")).toBe("You can't divide by 0.");
    expect(solve("what is photosynthesis")).toBeNull();
  });
  it("solves every advertised example and never speaks symbols", () => {
    for (const ex of CALC_EXAMPLES) {
      const r = solve(said(ex));
      expect(typeof r, ex).toBe("object");
      const all = r as Working;
      for (const s of [all.answer, all.problem, ...all.steps.flatMap((x) => [x.say, x.why])]) expect(s, ex).not.toMatch(SYMBOLS);
    }
  });
});

describe("mental-maths tricks", () => {
  it("gives correct, symbol-free drills for every trick and many seeds", () => {
    for (const t of TRICKS) {
      for (let seed = 1; seed < 60; seed++) {
        const d = drillFor(t, seed);
        expect(Number.isFinite(d.answer)).toBe(true);
        expect(d.hint).toContain(String(d.answer));
        expect(d.ask + d.hint).not.toMatch(SYMBOLS);
        // The question's numbers produce the stated answer.
        const nums = (d.ask.match(/\d+/g) ?? []).map(Number);
        if (t.id.startsWith("times-")) expect(nums[0] * nums[1]).toBe(d.answer);
        if (t.id === "near-hundred") expect(nums[0] + nums[1]).toBe(d.answer);
        if (t.id === "ten-percent" || t.id === "quarter") expect((nums[0] * nums[1]) / 100).toBe(d.answer);
      }
    }
  });
  it("is deterministic per seed", () => {
    expect(drillFor(TRICKS[1], 7)).toEqual(drillFor(TRICKS[1], 7));
  });
  it("finds tricks by name or number", () => {
    expect(parseTrick("times eleven")?.id).toBe("times-11");
    expect(parseTrick("trick 4")?.id).toBe("square-5");
    expect(parseTrick("10 percent")?.id).toBe("ten-percent");
    expect(parseTrick("squares")?.id).toBe("square-5");
    expect(parseTrick("banana")).toBeNull();
  });
  it("counts a streak, celebrates a record and resets on a miss", () => {
    const d = { ask: "What is 32 times 11?", answer: 352, hint: "3 plus 2 is 5. Put 5 between 3 and 2: 352." };
    let s = { current: 2, best: 2 };
    const ok = gradeDrill(d, said("three hundred fifty two"), s);
    expect(ok.correct).toBe(true);
    expect(ok.streak).toEqual({ current: 3, best: 3 });
    expect(ok.speech).toBe("Great! 352. Streak: 3. That's your best streak!");
    s = ok.streak;
    const miss = gradeDrill(d, "342", s);
    expect(miss.correct).toBe(false);
    expect(miss.streak).toEqual({ current: 0, best: 3 });
    expect(miss.speech).toContain("The answer is 352");
  });
});


describe("lab activities and routing", () => {
  it("switches activity by name or number", () => {
    expect(parseActivity("open the calculator")).toBe("calc");
    expect(parseActivity("Fraction pizza")).toBe("pizza");
    expect(parseActivity("percentage bar")).toBe("percent");
    expect(parseActivity("mental maths")).toBe("tricks");
    expect(parseActivity("number line")).toBe("line");
    expect(parseActivity("activity 3")).toBe("percent");
    expect(parseActivity("move 3 right")).toBeNull();
    expect(parseActivity("50 percent")).toBeNull();
  });
  it("introduces every activity", () => {
    for (const a of ACTIVITIES) expect(LAB_INTRO).toContain(a.name);
    for (const a of ACTIVITIES) expect(a.help.length).toBeGreaterThan(40);
  });
  it("opens the lab from any page by voice", () => {
    for (const s of ["open lab", "maths lab", "math lab", "open the maths lab", "audio maths lab", "lab"])
      expect(parsePageCommand(s, []).kind, s).toBe("lab");
    expect(pageOrientation("/lab")).toMatch(/^Audio Maths Lab\./);
  });
  it("hands bar phrases to the lab only while it is open", () => {
    expect(tryLab("move 3 right")).toBe(false);
    setLabHandler((t) => t === "move 3 right");
    expect(tryLab("move 3 right")).toBe(true);
    expect(tryLab("progress")).toBe(false);
    setLabHandler(null);
    expect(tryLab("move 3 right")).toBe(false);
  });
});
