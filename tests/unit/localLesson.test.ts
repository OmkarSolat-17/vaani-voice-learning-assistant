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

// ---- two more lessons fully in Gujarati (Phase 13) ---------------------------------------
describe("Class 8 linear equations and percentages, fully in Gujarati", () => {
  const ids = ["math-linear-equations", "math-percentages"];
  it.each(ids)("%s covers every section, objective, question, mistake and worked example", (id) => {
    const l = getLesson(id)!;
    const t = getTranslation(id, "gu-IN")!;
    expect(coverage(l, t).complete).toBe(true);
    expect(translationProblems(l, t)).toEqual([]);
    for (const s of l.sections) expect(t.sections[s.id].workedExample?.problem, s.id).toMatch(/[\u0A80-\u0AFF]/);
    for (const q of [...l.checks, ...l.practice, ...l.quiz]) {
      const lq = localQuestion(q, t);
      expect(lq.prompt, q.id).toMatch(/[\u0A80-\u0AFF]/);
      expect(lq.expected).toBe(q.expected);
    }
    expect(t.status).toBe("draft");
    expect(t.note).toMatch(/native Gujarati speaker/);
    expect(t.note).toMatch(/whole lesson can be followed in Gujarati/);
  });
  it("three lessons are now complete in Gujarati", () => {
    const done = ["math-linear-two-variables", ...ids].filter((id) => coverage(getLesson(id)!, getTranslation(id, "gu-IN")!).complete);
    expect(done).toHaveLength(3);
  });
  it.each([
    ["math-percentages", "c-fraction-2", "પોણું"],
    ["math-percentages", "c-fraction-2", "3 બટા 4"],
    ["math-percentages", "c-fraction-2", "ત્રણ ચતુર્થાંશ"],
    ["math-percentages", "q2", "પા"],
    ["math-percentages", "q2", "એક ચતુર્થાંશ"],
    ["math-percentages", "c-fraction", "1 બટા 2"],
    ["math-percentages", "c-meaning", "સોમાંથી ચાલીસ"],
    ["math-percentages", "c-meaning", "દર સો માંથી 40"],
    ["math-percentages", "q1", "સોમાંથી"],
    ["math-percentages", "q1", "દર સોએ"],
    ["math-percentages", "p-discount", "150 રૂપિયા"],
    ["math-linear-equations", "le-c-check", "હા"],
    ["math-linear-equations", "le-q4", "ઓછા ત્રણ"],
    ["math-linear-equations", "le-p-negative", "ઋણ 5"],
    ["math-linear-equations", "le-c-consecutive", "બાર"],
  ])("%s %s: the Gujarati answer %s is marked right", (id, qid, said) => {
    const l = getLesson(id)!;
    const q = [...l.checks, ...l.practice, ...l.quiz].find((x) => x.id === qid)!;
    expect(evaluateAnswer(q, said, l.misconceptions).correct).toBe(true);
  });
  it("Hindi fraction words too, and a wrong answer stays wrong", () => {
    expect(indicToLatin("एक चौथाई")).toBe("1/4");
    expect(indicToLatin("पौना")).toBe("3/4");
    expect(indicToLatin("सौ में से चालीस")).toBe("40 out of 100");
    const l = getLesson("math-percentages")!;
    const q = l.quiz.find((x) => x.id === "q2")!;
    expect(evaluateAnswer(q, "પોણું", l.misconceptions).correct).toBe(false);
    expect(evaluateAnswer(l.quiz.find((x) => x.id === "q6")!, "પચાસ", l.misconceptions).correct).toBe(false);
  });
});
