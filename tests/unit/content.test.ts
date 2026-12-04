import { evaluateAnswer } from "@/lib/quiz/evaluate";
import { describe, expect, it } from "vitest";
import { checkConceptRefs, getLesson, listLessons, orderByPrerequisites } from "@/lib/lessons/loader";
import type { Lesson } from "@/lib/lessons/types";

describe("lesson registry", () => {
  const lessons = listLessons();

  it("ships twelve mathematics, four science and four AI lessons", () => {
    const of = (s: string) => lessons.filter((l) => l.subject === s).map((l) => l.id);
    expect(lessons).toHaveLength(21);
    expect(of("Science")).toEqual(["sci-forces", "sci-pressure", "sci-matter", "sci-electricity"]);
    expect(of("Artificial Intelligence")).toEqual(["ai-what-is-ai", "ai-project-cycle", "ai-evaluation", "ai-nlp"]);
    expect(of("Mathematics").sort()).toEqual([
      "math-coordinate-geometry",
      "math-fractions-decimals",
      "math-linear-equations",
      "math-linear-two-variables",
      "math-mensuration",
      "math-percentages",
      "math-polynomials",
      "math-profit-loss-discount",
      "math-quadratic-equations",
      "math-ratio-proportion",
      "math-rational-numbers",
      "math-statistics",
      "math-trigonometry",
    ]);
  });

  it("orders the learning path: fractions first, equations after rational numbers", () => {
    const ids = lessons.map((l) => l.id);
    expect(ids[0]).toBe("math-fractions-decimals");
    expect(ids.indexOf("math-rational-numbers")).toBeLessThan(ids.indexOf("math-linear-equations"));
  });

  it("orders lessons so prerequisites come first", () => {
    const pos = (id: string) => lessons.findIndex((l) => l.id === id);
    for (const l of lessons) for (const p of l.prerequisites) expect(pos(p)).toBeLessThan(pos(l.id));
  });

  it("rejects unknown prerequisites and cycles", () => {
    const a = { ...getLesson("math-percentages")!, id: "a", prerequisites: ["b"] } as Lesson;
    const b = { ...a, id: "b", prerequisites: ["a"] } as Lesson;
    expect(() => orderByPrerequisites({ a, b })).toThrow(/cycle/);
    expect(() => orderByPrerequisites({ a })).toThrow(/unknown prerequisite "b"/);
  });

  it("every buildsOn names a real concept (and bad ones fail)", () => {
    expect(() => checkConceptRefs(Object.fromEntries(lessons.map((l) => [l.id, l])))).not.toThrow();
    const pct = getLesson("math-percentages")!;
    const broken = { ...pct, concepts: [{ ...pct.concepts[0], buildsOn: ["math-fractions-decimals/nope"] }] } as Lesson;
    expect(() => checkConceptRefs({ [pct.id]: broken, "math-fractions-decimals": getLesson("math-fractions-decimals")! })).toThrow(
      /builds on unknown concept "math-fractions-decimals\/nope"/,
    );
  });

  it.each(lessons.map((l) => [l.id, l] as const))("%s has checks for every concept", (_id, l) => {
    for (const c of l.concepts) {
      expect(l.checks.some((q) => q.conceptId === c.id), `${l.id}/${c.id}`).toBe(true);
    }
  });

  it.each(lessons.map((l) => [l.id, l] as const))("%s is honest about verification status", (_id, l) => {
    // Never claim teacher verification that hasn't happened.
    expect(l.verified).toBe(false);
    expect(l.curriculum.mappingVerified).toBe(false);
  });
});

describe("lesson answers are consistent with the real evaluator", () => {
  const lessons = listLessons();
  const all = lessons.flatMap((l) =>
    [...l.checks, ...l.practice, ...l.quiz].map((q) => [`${l.id}/${q.id}`, l, q] as const),
  );

  it.each(all)("%s accepts its expected answer and alternatives", (_id, l, q) => {
    for (const a of [q.expected, ...q.accept]) {
      const r = evaluateAnswer(q, a, l.misconceptions);
      expect(r.correct, `"${a}"`).toBe(true);
    }
  });

  it.each(all)("%s detects every mapped misconception", (_id, l, q) => {
    for (const m of q.misconceptionAnswers) {
      const r = evaluateAnswer(q, m.answer, l.misconceptions);
      expect(r.correct, `"${m.answer}" should be wrong`).toBe(false);
      expect(r.misconceptionId).toBe(m.misconceptionId);
      expect(l.misconceptions.some((x) => x.id === m.misconceptionId)).toBe(true);
    }
  });

  it.each(all)("%s has a hint and an explanation", (_id, _l, q) => {
    expect(q.hints.length).toBeGreaterThan(0);
    expect(q.explanation.trim()).not.toBe("");
  });

  it.each(lessons.map((l) => [l.id, l] as const))("%s links every section and question to a real concept", (_id, l) => {
    const ids = new Set(l.concepts.map((c) => c.id));
    for (const s of l.sections) expect(ids.has(s.conceptId), s.id).toBe(true);
    for (const q of [...l.checks, ...l.practice, ...l.quiz]) expect(ids.has(q.conceptId), q.id).toBe(true);
    for (const c of l.concepts) expect(l.sections.some((s) => s.conceptId === c.id), c.id).toBe(true);
  });
});

describe("subjects", () => {
  it("every lesson names a known subject, with the matching id prefix and folder", async () => {
    const { SUBJECTS, subjectInfo } = await import("@/lib/lessons/subjects");
    for (const l of listLessons()) {
      const s = subjectInfo(l.subject);
      expect(s, `${l.id}: ${l.subject}`).toBeDefined();
      expect(l.id.startsWith(s!.idPrefix), l.id).toBe(true);
    }
    expect(SUBJECTS.map((s) => s.name)).toEqual(["Mathematics", "Science", "Artificial Intelligence"]);
  });

  it("speaks positions per subject, not across the whole catalog", async () => {
    const { lessonPosition, groupBySubject } = await import("@/lib/lessons/subjects");
    const all = listLessons();
    expect(lessonPosition("sci-forces", all)).toBe("Science lesson 1 of 4");
    expect(lessonPosition("ai-evaluation", all)).toBe("Artificial Intelligence lesson 3 of 4");
    expect(lessonPosition("math-percentages", all)).toBe("Mathematics lesson 2 of 13");
    expect(lessonPosition("nope", all)).toBeNull();
    expect(lessonPosition("b", [{ id: "a" }, { id: "b" }])).toBe("lesson 2 of 2");
    expect(groupBySubject(all).map(([s, ls]) => [s, ls.length])).toEqual([
      ["Mathematics", 13],
      ["Science", 4],
      ["Artificial Intelligence", 4],
    ]);
  });

  it("science and AI lessons are honest drafts with an unverified curriculum mapping", () => {
    for (const l of listLessons().filter((x) => x.subject !== "Mathematics")) {
      expect(l.status, l.id).toBe("draft");
      expect(l.verified, l.id).toBe(false);
      expect(l.curriculum?.mappingVerified, l.id).toBe(false);
      expect(l.review, l.id).toBeUndefined();
    }
  });
});

import { START_GRAPH, applyGraph, parseGraph } from "@/lib/lab/graph";
import { startSolve, workSteps } from "@/lib/lab/stepSolve";

describe("lesson graphs and step-by-step solving", () => {
  const sections = listLessons().flatMap((l) => l.sections.map((s) => ({ lesson: l.id, s })));

  it("at least four sections across the maths lessons can be heard as a graph", () => {
    expect(sections.filter(({ s }) => s.graph).length).toBeGreaterThanOrEqual(4);
  });

  for (const { lesson, s } of sections.filter(({ s }) => s.graph)) {
    it(`${lesson}/${s.id}: every plot parses and plays`, () => {
      let state = START_GRAPH;
      s.graph!.plots.forEach((p, i) => {
        const a = parseGraph(i === 0 ? p : `add ${p}`, state);
        expect(a?.kind, p).toBe("plot");
        state = applyGraph(state, a!).state;
      });
      expect(state.plots).toHaveLength(s.graph!.plots.length);
      const played = applyGraph(state, { kind: "play" });
      expect(played.sounds.length).toBeGreaterThan(0);
    });
  }

  for (const { lesson, s } of sections.filter(({ s }) => s.solve)) {
    it(`${lesson}/${s.id}: "${s.solve}" can be solved step by step`, () => {
      const st = startSolve(s.solve!);
      expect(st && !("error" in st), String(s.solve)).toBe(true);
      expect(workSteps((st as { lines: { eq: Parameters<typeof workSteps>[0] }[] }).lines[0].eq).length).toBeGreaterThan(0);
    });
  }
});
