import { describe, expect, it } from "vitest";
import { parseLesson } from "@/lib/lessons/schema";

const minimal = () => ({
  schemaVersion: 2,
  id: "demo",
  subject: "Mathematics",
  topic: "Demo",
  classLevel: "8",
  language: "en",
  verified: false,
  status: "draft",
  estimatedMinutes: 5,
  curriculum: { board: "NCERT", source: "test", topics: ["t"], mappingVerified: false },
  objectives: ["learn"],
  concepts: [{ id: "c1", title: "C1", description: "d" }],
  sections: [{ id: "s1", conceptId: "c1", title: "S1", narration: "n" }],
  misconceptions: [{ id: "m1", conceptId: "c1", description: "d", remediation: "r" }],
  quiz: [
    {
      id: "q1",
      conceptId: "c1",
      prompt: "p",
      expected: "1",
      type: "numeric",
      explanation: "e",
      misconceptionAnswers: [{ answer: "2", misconceptionId: "m1" }],
    },
  ],
});

describe("lesson schema", () => {
  it("accepts a minimal valid lesson and fills defaults", () => {
    const l = parseLesson(minimal());
    expect(l.practice).toEqual([]);
    expect(l.quiz[0].accept).toEqual([]);
    expect(l.sections[0].examples).toEqual([]);
  });

  it("rejects unknown concept references", () => {
    const raw = minimal();
    raw.quiz[0].conceptId = "nope";
    expect(() => parseLesson(raw)).toThrow(/unknown conceptId "nope"/);
  });

  it("defaults buildsOn and only allows references into prerequisite lessons", () => {
    expect(parseLesson(minimal()).concepts[0].buildsOn).toEqual([]);
    const raw = { ...minimal(), concepts: [{ id: "c1", title: "C1", description: "d", buildsOn: ["other/x"] }] };
    expect(() => parseLesson(raw)).toThrow(/must point into a prerequisite lesson/);
    expect(parseLesson({ ...raw, prerequisites: ["other"] }).concepts[0].buildsOn).toEqual(["other/x"]);
    const bad = { ...minimal(), concepts: [{ id: "c1", title: "C1", description: "d", buildsOn: ["no-slash"] }] };
    expect(() => parseLesson(bad)).toThrow(/lessonId\/conceptId/);
  });

  it("rejects unknown misconception references", () => {
    const raw = minimal();
    raw.quiz[0].misconceptionAnswers[0].misconceptionId = "ghost";
    expect(() => parseLesson(raw)).toThrow(/unknown misconceptionId/);
  });

  it("rejects duplicate question ids across groups", () => {
    const raw = { ...minimal(), practice: [{ ...minimal().quiz[0] }] };
    expect(() => parseLesson(raw)).toThrow(/duplicate id "q1"/);
  });

  it("rejects concepts that are never taught", () => {
    const raw = minimal();
    raw.concepts.push({ id: "c2", title: "C2", description: "d" });
    expect(() => parseLesson(raw)).toThrow(/no section teaching it/);
  });

  it("rejects empty narration and bad ids", () => {
    const raw = minimal();
    raw.sections[0].narration = "  ";
    raw.id = "Bad Id";
    expect(() => parseLesson(raw, "x.json")).toThrow(/x.json/);
  });
});
