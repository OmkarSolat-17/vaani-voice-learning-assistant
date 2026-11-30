import { describe, expect, it } from "vitest";
import { getLesson, listLessons } from "@/lib/lessons/loader";
import { evaluateAnswer } from "@/lib/quiz/evaluate";
import { conceptCheck, currentQuestion, nextStep } from "@/lib/learning/flow";
import {
  REFRESHER_QUESTIONS,
  closingText,
  introText,
  offerText,
  pickRefresher,
  refresherKey,
  refresherQuestions,
  refreshersFor,
} from "@/lib/learning/repair";

const all = listLessons();
const pct = getLesson("math-percentages")!;

describe("refreshers", () => {
  it("are built from buildsOn, with the earlier lesson's simple explanation", () => {
    const map = refreshersFor(pct, all);
    const [r] = map["percent-of"];
    expect(r).toMatchObject({
      forConcept: "percent-of",
      lessonId: "math-fractions-decimals",
      conceptId: "fraction-meaning",
      title: "What a fraction means",
      topic: "Fractions and Decimals",
    });
    const fr = getLesson("math-fractions-decimals")!;
    expect(r.explanation).toBe(fr.sections.find((s) => s.conceptId === "fraction-meaning")!.simpler);
    expect(r.misconceptions.every((m) => m.conceptId === "fraction-meaning")).toBe(true);
    expect(map["to-fraction-decimal"].map(refresherKey)).toEqual([
      "math-fractions-decimals/to-decimal",
      "math-fractions-decimals/equivalent",
    ]);
  });

  it("the first lesson has none; every other concept with buildsOn gets one", () => {
    expect(refreshersFor(getLesson("math-fractions-decimals")!, all)).toEqual({});
    for (const l of all) {
      const map = refreshersFor(l, all);
      for (const c of l.concepts) expect(map[c.id]?.length ?? 0).toBe(c.buildsOn.length);
    }
  });

  it("are offered once per visit, in order", () => {
    const map = refreshersFor(pct, all);
    const done = new Set<string>();
    const a = pickRefresher(map, "to-fraction-decimal", done)!;
    done.add(refresherKey(a));
    const b = pickRefresher(map, "to-fraction-decimal", done)!;
    expect(b.conceptId).toBe("equivalent");
    done.add(refresherKey(b));
    expect(pickRefresher(map, "to-fraction-decimal", done)).toBeNull();
    expect(pickRefresher(map, undefined, done)).toBeNull();
    expect(pickRefresher(map, "no-such", done)).toBeNull();
  });

  it("ask distinct fresh questions that grade correctly", () => {
    for (const l of all) {
      for (const list of Object.values(refreshersFor(l, all))) {
        for (const r of list) {
          for (const seed of [1, 99, 12345]) {
            const qs = refresherQuestions(r, seed);
            expect(qs).toHaveLength(REFRESHER_QUESTIONS);
            expect(new Set(qs.map((q) => q.prompt)).size).toBe(qs.length);
            for (const q of qs) {
              expect(q.conceptId).toBe(r.conceptId);
              expect(evaluateAnswer(q, String(q.expected), r.misconceptions).correct).toBe(true);
            }
          }
        }
      }
    }
  });

  it("speak clearly", () => {
    const [r] = refreshersFor(pct, all)["percent-of"];
    expect(offerText(r, "Finding a percentage of a number")).toBe(
      "Finding a percentage of a number builds on What a fraction means, from Fractions and Decimals. " +
        "Shall we do a quick refresher on that first? About 3 minutes, then we come straight back. Say yes or no.",
    );
    const [q] = refresherQuestions(r, 7);
    expect(introText(r, q, 2)).toMatch(/^Refresher: What a fraction means, from Fractions and Decimals\. .* Now 2 quick questions\. Question 1: /);
    expect(closingText(2, 2, "Finding a percentage")).toBe(
      "Refresher done: 2 of 2 right. Well done, that idea is solid. Back to Finding a percentage, with a new question.",
    );
    expect(closingText(0, 2, "X", false)).toBe("Refresher done: 0 of 2 right. That's okay, we'll revise it again soon. Back to X.");
  });
});

describe("conceptCheck", () => {
  it("asks a fresh question on the original idea, then continues where the lesson was going", () => {
    const then = { kind: "section" as const, index: 3 };
    const step = conceptCheck(pct, "percent-of", then, 5)!;
    expect(step).toMatchObject({ kind: "check", adhoc: false, attempt: 0 });
    expect(currentQuestion(step, pct)?.conceptId).toBe("percent-of");
    expect(nextStep(step, pct, new Set())).toEqual(then);
    expect(conceptCheck(pct, "no-such", then, 5)).toBeNull();
  });
});
