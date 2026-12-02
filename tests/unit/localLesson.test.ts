import { describe, expect, it } from "vitest";
import { getLesson } from "@/lib/lessons/loader";
import { getTranslation, translationProblems } from "@/lib/lessons/translations";
import { LOCAL_UI, coverage, localQuestion, localRemediation, localWelcome } from "@/lib/learning/localLesson";
import { evaluateAnswer } from "@/lib/quiz/evaluate";
import { indicToLatin } from "@/lib/i18n/indic";

const lesson = getLesson("math-linear-two-variables")!;
const gu = getTranslation(lesson.id, "gu-IN")!;
const allQ = [...lesson.checks, ...lesson.practice, ...lesson.quiz];

describe("whole lesson in Gujarati (Asha's lesson)", () => {
  it("covers every section, objective, question and mistake", () => {
    const c = coverage(lesson, gu);
    expect(c).toMatchObject({ sections: true, objectives: true, complete: true });
    expect(c.questions).toBe(c.totalQuestions);
    expect(c.mistakes).toBe(c.totalMistakes);
    expect(translationProblems(lesson, gu)).toEqual([]);
  });

  it("has a Gujarati worked example in every section", () => {
    for (const s of lesson.sections) expect(gu.sections[s.id].workedExample?.problem, s.id).toMatch(/[\u0A80-\u0AFF]/);
  });

  it("asks, hints and explains in Gujarati, keeping every number", () => {
    for (const q of allQ) {
      const lq = localQuestion(q, gu);
      expect(lq.prompt, q.id).toMatch(/[\u0A80-\u0AFF]/);
      expect(lq.hints.length).toBe(q.hints.length);
      expect(lq.explanation).toMatch(/[\u0A80-\u0AFF]/);
      // Grading fields never change.
      expect(lq.expected).toBe(q.expected);
      expect(lq.accept).toEqual(q.accept);
    }
  });

  it("welcomes the student in Gujarati with the lesson's objectives", () => {
    const w = localWelcome(lesson, gu)!;
    expect(w).toContain(gu.topic);
    expect(w).toContain("સ્વાગત");
    expect(w).toContain(gu.objectives![0].replace(/[.।]$/, ""));
  });

  it("gives the fix for a known mistake in Gujarati, English when not translated", () => {
    expect(localRemediation(lesson, "m-intercept-swap", gu)).toMatch(/અક્ષ/);
    expect(localRemediation(lesson, "m-intercept-swap")).toMatch(/On the y axis/);
    expect(localRemediation(lesson, undefined, gu)).toBeUndefined();
  });

  it("marks spoken Gujarati answers against the English key", () => {
    const say = (id: string, a: string) => evaluateAnswer(allQ.find((q) => q.id === id)!, a, lesson.misconceptions).correct;
    expect(say("lt-c-many", "ઘણા")).toBe(true);
    expect(say("lt-c-check", "હા")).toBe(true);
    expect(say("lt-c-parallel", "ના")).toBe(true);
    expect(say("lt-c-falling", "નીચે જાય છે")).toBe(true);
    expect(say("lt-c-falling", "ઉપર")).toBe(false);
    expect(say("lt-c-yaxis", "ઋણ 6")).toBe(true);
    expect(say("lt-c-yaxis", "માઈનસ 6")).toBe(true);
    expect(say("lt-c-yaxis", "6")).toBe(false);
    expect(say("lt-c-pair", "છ")).toBe(true);
  });

  it("has short, matching feedback words in both languages", () => {
    for (const ui of Object.values(LOCAL_UI)) {
      expect(ui.correct.length).toBeLessThan(12);
      expect(ui.practice(1, 5)).toMatch(/1.*5/);
      expect(ui.end("x", 4, 6)).toMatch(/6.*4/);
    }
  });
});

describe("a lesson that is only partly translated", () => {
  it("is not called whole, and untranslated parts stay in English", () => {
    const t = structuredClone(gu);
    delete t.questions!["lt-q-count"];
    delete t.misconceptions!["m-stop-at-x"];
    expect(coverage(lesson, t).complete).toBe(false);
    const q = allQ.find((x) => x.id === "lt-q-count")!;
    expect(localQuestion(q, t).prompt).toBe(q.prompt);
    expect(localRemediation(lesson, "m-stop-at-x", t)).toMatch(/meeting point/);
  });
});

describe("translation checks for questions and mistakes", () => {
  it("catch changed numbers, unknown ids, wrong hint counts and objectives", () => {
    const t = structuredClone(gu);
    t.questions!["lt-c-pair"].prompt = t.questions!["lt-c-pair"].prompt.replace("10", "12");
    t.questions!["lt-c-pair"].explanation = "6";
    t.questions!["lt-q-meet"].hints = ["એક"];
    t.questions!["no-such"] = { prompt: "?" };
    t.misconceptions!["m-swap-order"] = { remediation: "જોડ 2 અલ્પવિરામ 9" };
    t.misconceptions!["m-nope"] = { remediation: "?" };
    t.objectives = ["એક"];
    t.sections["meeting-the-axes"].workedExample = { problem: "રેખા x અક્ષને ક્યાં મળે છે?", steps: ["y શૂન્ય કરો."], answer: "બિંદુ પર." };
    const p = translationProblems(lesson, t);
    expect(p).toContain('question "lt-c-pair" prompt: number 10 is missing');
    expect(p).toContain('question "lt-c-pair" explanation: number 4 is missing');
    expect(p).toContain('question "lt-q-meet" has 1 hints, English has 2');
    expect(p).toContain('unknown question "no-such"');
    expect(p).toContain('mistake "m-swap-order": number 5 is missing');
    expect(p).toContain('unknown misconception "m-nope"');
    expect(p).toContain("1 objectives, English has 4");
    expect(p).toContain('section "meeting-the-axes" worked example: number 0 is missing');
  });
});

describe("Hindi and Gujarati answer words", () => {
  it("turn many, down, up and minus into English the grader knows", () => {
    expect(indicToLatin("ઘણા")).toBe("many");
    expect(indicToLatin("बहुत सारे")).toBe("many");
    expect(indicToLatin("नीचे")).toBe("down");
    expect(indicToLatin("ઉપર")).toBe("up");
    expect(indicToLatin("माइनस 3")).toBe("minus 3");
  });
});

describe("whole lesson in Hindi", () => {
  const hi = getTranslation(lesson.id, "hi-IN")!;
  it("covers the whole lesson path and marks Hindi answers", () => {
    expect(coverage(lesson, hi).complete).toBe(true);
    expect(translationProblems(lesson, hi)).toEqual([]);
    expect(localQuestion(lesson.checks[0], hi).prompt).toMatch(/[\u0900-\u097F]/);
    const say = (id: string, a: string) => evaluateAnswer(allQ.find((q) => q.id === id)!, a, lesson.misconceptions).correct;
    expect(say("lt-c-many", "बहुत सारे")).toBe(true);
    expect(say("lt-c-check", "हाँ")).toBe(true);
    expect(say("lt-c-parallel", "नहीं")).toBe(true);
    expect(say("lt-c-falling", "नीचे")).toBe(true);
    expect(say("lt-c-yaxis", "ऋण 6")).toBe(true);
  });
});
