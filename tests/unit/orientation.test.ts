import { describe, expect, it } from "vitest";
import { getLesson, listLessons } from "@/lib/lessons/loader";
import { contextHelp, orientationText, spellOut } from "@/lib/learning/orientation";
import { nextStep } from "@/lib/learning/flow";

const lesson = getLesson("math-percentages")!;
const catalog = listLessons().map((l) => ({ id: l.id, topic: l.topic, subject: l.subject }));

describe("orientationText", () => {
  it("says the lesson number, the section and what to do", () => {
    const t = orientationText({ kind: "section", index: 0 }, lesson, catalog);
    expect(t).toMatch(/^Understanding Percentages, Mathematics lesson 2 of 12\. Section 1 of 4: What is a percentage\?/);
    expect(t).toMatch(/Say next/);
  });

  it("reads the open question for checks, practice and quiz", () => {
    const check = nextStep({ kind: "section", index: 0 }, lesson);
    expect(orientationText(check, lesson, catalog)).toMatch(/Quick check on What percent means\. The question is: .*40 percent/);
    expect(orientationText({ kind: "quiz", index: 1 }, lesson)).toMatch(/^Understanding Percentages\. Quiz question 2 of 6:/);
  });
});

describe("contextHelp", () => {
  it("offers answering commands only while answering", () => {
    expect(contextHelp({ kind: "quiz", index: 0 })).toMatch(/Say your answer/);
    expect(contextHelp({ kind: "section", index: 1 })).not.toMatch(/answer/);
  });
});

describe("spellOut", () => {
  it.each([
    ["What is 25 percent of 250?", "What is 2, 5 percent of 2, 5, 0?"],
    ["2.5", "2, point, 5"],
    ["3/4", "3 over 4"],
    ["2:3", "2 to 3"],
    ["₹800 at 15%", "rupees 8, 0, 0 at 1, 5 percent"],
    ["1,50,000", "1, 5, 0, 0, 0, 0"],
  ])("%s", (input, want) => {
    expect(spellOut(input)).toBe(want);
  });
});
