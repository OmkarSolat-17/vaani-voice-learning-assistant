import { describe, expect, it } from "vitest";
import { getLesson, listLessons } from "@/lib/lessons/loader";
import {
  buildPaper,
  compensatoryMinutes,
  examTick,
  examTurn,
  introText,
  loadExamHistory,
  markExam,
  MAX_HISTORY,
  paperMinutes,
  parseExamCommand,
  resultText,
  saveExamResult,
  clearExamHistory,
  startExam,
  type ExamState,
} from "@/lib/exam/exam";

const lessons = [getLesson("math-percentages")!, getLesson("math-linear-equations")!];
const mis = Object.fromEntries(listLessons().map((l) => [l.id, l.misconceptions]));
const paper = (count = 5, timeMode: "standard" | "extra" | "untimed" = "standard") => buildPaper(lessons, { count, seed: 42, timeMode, now: "2026-11-30T10:00:00.000Z" });
const T0 = 1_000_000;

/** Run a script of turns. */
function play(st: ExamState, lines: [string, "voice" | "typed"][]) {
  const said: string[] = [];
  for (const [t, src] of lines) {
    const r = examTurn(st, t, src);
    st = r.state;
    said.push(r.say);
  }
  return { st, said };
}

describe("compensatory time", () => {
  it("is 20 minutes per hour, pro rata, at least 5, in steps of 5", () => {
    expect(compensatoryMinutes(180)).toBe(60);
    expect(compensatoryMinutes(60)).toBe(20);
    expect(compensatoryMinutes(45)).toBe(15);
    expect(compensatoryMinutes(8)).toBe(5);
    expect(compensatoryMinutes(20)).toBe(10); // 6.67 rounds up to 10
  });
  it("sets the paper's minutes by mode", () => {
    expect(paperMinutes(10, "standard")).toBe(15);
    expect(paperMinutes(10, "extra")).toBe(20);
    expect(paperMinutes(10, "untimed")).toBeNull();
  });
});

describe("buildPaper", () => {
  it("spreads questions over the chosen lessons' concepts, with no repeats", () => {
    const p = paper(10);
    expect(p.questions).toHaveLength(10);
    expect(new Set(p.questions.map((q) => q.question.prompt)).size).toBe(10);
    expect(new Set(p.questions.map((q) => q.lessonId))).toEqual(new Set(["math-percentages", "math-linear-equations"]));
    expect(new Set(p.questions.map((q) => q.question.conceptId)).size).toBe(8); // all 8 concepts in 10 questions
  });
  it("is reproducible from its seed and different for another seed", () => {
    expect(paper(5).questions.map((q) => q.question.prompt)).toEqual(paper(5).questions.map((q) => q.question.prompt));
    const other = buildPaper(lessons, { count: 5, seed: 43, timeMode: "standard" });
    expect(other.questions.map((q) => q.question.prompt)).not.toEqual(paper(5).questions.map((q) => q.question.prompt));
  });
  it("introduces the rules, the marks and the extra time", () => {
    const t = introText(paper(10, "extra"));
    expect(t).toMatch(/10 questions, 1 mark each/);
    expect(t).toMatch(/You have 20 minutes, including 5 minutes of extra time/);
    expect(t).toMatch(/no hints/);
    expect(introText(paper(5, "untimed"))).toMatch(/no time limit/);
  });
});

describe("the spoken paper", () => {
  it("reads a spoken answer back and saves it only after yes", () => {
    const s0 = startExam(paper(), T0);
    const a = examTurn(s0, "twenty five", "voice");
    expect(a.say).toMatch(/^I will write: twenty five\. Is that right\?/);
    expect(a.state.answers[0]).toBeNull();
    const b = examTurn(a.state, "yes", "voice");
    expect(b.state.answers[0]).toBe("twenty five");
    expect(b.state.index).toBe(1);
    expect(b.say).toMatch(/Saved for question 1\. Question 2 of 5\./);
  });

  it("lets the student say the answer again instead of yes", () => {
    const { st, said } = play(startExam(paper(), T0), [
      ["2.5", "voice"],
      ["no", "voice"],
      ["25", "voice"],
      ["yes", "voice"],
    ]);
    expect(said[1]).toMatch(/not saved/);
    expect(st.answers[0]).toBe("25");
  });

  it("a new answer while one is waiting replaces it (and is read back)", () => {
    const { st, said } = play(startExam(paper(), T0), [
      ["2.5", "voice"],
      ["25", "voice"],
    ]);
    expect(said[1]).toMatch(/I will write: 25/);
    expect(st.pending).toBe("25");
  });

  it("saves typed answers at once and reads them back", () => {
    const r = examTurn(startExam(paper(), T0), "0.25", "typed");
    expect(r.say).toMatch(/^You wrote 0\.25\. Saved for question 1\./);
    expect(r.state.answers[0]).toBe("0.25");
  });

  it("counts every 'read again'", () => {
    const { st, said } = play(startExam(paper(), T0), [
      ["read again", "voice"],
      ["repeat the question", "voice"],
      ["next", "voice"],
      ["say that again", "voice"],
    ]);
    expect(st.repeats.slice(0, 2)).toEqual([2, 1]);
    expect(said[0]).toMatch(/^Question 1 of 5, again\./);
  });

  it("moves with next, previous and go to question N, and reads a saved answer", () => {
    const { st, said } = play(startExam(paper(), T0), [
      ["40", "typed"],
      ["previous", "voice"],
      ["go to question four", "voice"],
      ["question 9", "voice"],
    ]);
    expect(said[1]).toMatch(/^Question 1 of 5\..*Your saved answer is 40\./);
    expect(st.index).toBe(3);
    expect(said[3]).toMatch(/There are 5 questions/);
  });

  it("has no hints, like a board exam", () => {
    expect(examTurn(startExam(paper(), T0), "hint", "voice").say).toMatch(/no hints/);
  });

  it("skip leaves the question for later and goes to the next unanswered", () => {
    const { st, said } = play(startExam(paper(), T0), [
      ["skip", "voice"],
      ["1", "typed"],
    ]);
    expect(said[0]).toMatch(/Left question 1 for later\. Question 2/);
    expect(st.answers).toEqual([null, "1", null, null, null]);
    expect(st.index).toBe(2);
  });

  it("asks before handing in with unanswered questions", () => {
    const s0 = startExam(paper(), T0);
    const a = examTurn(s0, "finish exam", "voice");
    expect(a.say).toMatch(/Questions 1, 2, 3, 4 and 5 are not answered\. Say finish exam again/);
    expect(a.finish).toBeUndefined();
    const b = examTurn(a.state, "finish exam", "voice");
    expect(b.finish).toBe(true);
    expect(b.state.finished).toBe(true);
    // anything else in between cancels the confirmation
    const c = examTurn(examTurn(a.state, "read again", "voice").state, "finish", "voice");
    expect(c.finish).toBeUndefined();
  });

  it("says when everything is answered", () => {
    const s = play(startExam(paper(3), T0), [
      ["1", "typed"],
      ["2", "typed"],
      ["3", "typed"],
    ]);
    expect(s.said[2]).toMatch(/All questions are answered\. Say finish exam/);
    expect(examTurn(s.st, "finish", "voice").finish).toBe(true);
  });
});

describe("time", () => {
  it("warns at half time, 5 minutes and 1 minute, once each, then hands in", () => {
    let st = startExam(paper(10, "standard"), T0); // 15 minutes
    const at = (min: number) => T0 + min * 60_000;
    const said: string[] = [];
    for (let m = 0; m <= 15; m += 0.5) {
      const r = examTick(st, at(m));
      if (r) {
        st = r.state;
        said.push(r.say);
      }
    }
    expect(said).toEqual(["8 minutes left.", "5 minutes left.", "1 minute left.", "Time is up. The paper is handed in."]);
    expect(st.finished).toBe(true);
  });
  it("reminds about an answer that is not confirmed yet", () => {
    const st = examTurn(startExam(paper(4), T0), "7", "voice").state; // 6 minutes
    expect(examTick(st, T0 + 5 * 60_000 + 1)!.say).toMatch(/1 minute left\. Your last answer is not saved yet/);
  });
  it("untimed papers never tick", () => {
    expect(examTick(startExam(paper(5, "untimed"), T0), T0 + 10 * 3_600_000)).toBeNull();
  });
});

describe("marking", () => {
  it("marks with the real grader, names misconceptions and counts repeats", () => {
    const p = paper(4);
    let st = startExam(p, T0);
    const right = p.questions[0].question.expected;
    const wrong = p.questions[1].question.misconceptionAnswers[0]?.answer ?? "999";
    st = play(st, [
      ["read again", "voice"],
      [right, "typed"],
      [wrong, "typed"],
    ]).st;
    const r = markExam(st, mis, T0 + 3 * 60_000);
    expect(r.score).toBe(1);
    expect(r.total).toBe(4);
    expect(r.repeats).toBe(1);
    expect(r.minutesUsed).toBe(3);
    expect(r.questions[0]).toMatchObject({ n: 1, correct: true, repeats: 1 });
    expect(r.questions[1].correct).toBe(false);
    if (p.questions[1].question.misconceptionAnswers[0]) expect(r.questions[1].remediation).toBeTruthy();
    expect(r.questions[2]).toMatchObject({ given: null, correct: false });
    expect(resultText(r)).toMatch(/^You scored 1 out of 4, in 3 minutes\. You asked for 1 repeat\. 2 not answered\. Look again at question 2, 3 and 4\./);
  });
});

describe("parseExamCommand", () => {
  it.each([
    ["read it again", "again"],
    ["phir se", "again"],
    ["next question", "next"],
    ["go back", "previous"],
    ["how much time is left", "time"],
    ["which questions are left", "status"],
    ["hand in", "finish"],
    ["I don't know", "skip"],
  ])("%s -> %s", (said, kind) => {
    expect(parseExamCommand(said).kind).toBe(kind);
  });
  it("treats anything else as an answer, including numbers and yes/no", () => {
    expect(parseExamCommand("minus 3")).toEqual({ kind: "answer", text: "minus 3" });
    expect(parseExamCommand("question 3")).toEqual({ kind: "goto", n: 3 });
    expect(parseExamCommand("the answer is 3")).toEqual({ kind: "answer", text: "the answer is 3" });
  });
});

describe("history", () => {
  const mem = () => {
    const m = new Map<string, string>();
    return { getItem: (k: string) => m.get(k) ?? null, setItem: (k: string, v: string) => void m.set(k, v), removeItem: (k: string) => void m.delete(k) };
  };
  it("keeps the newest results on this device only, and can be cleared", () => {
    const s = mem();
    const st = startExam(paper(2), T0);
    for (let i = 0; i < MAX_HISTORY + 3; i++) saveExamResult({ ...markExam(st, mis, T0), paperId: `p${i}` }, s);
    const h = loadExamHistory(s);
    expect(h).toHaveLength(MAX_HISTORY);
    expect(h[0].paperId).toBe(`p${MAX_HISTORY + 2}`);
    clearExamHistory(s);
    expect(loadExamHistory(s)).toEqual([]);
  });
  it("ignores damaged storage", () => {
    expect(loadExamHistory({ getItem: () => "{oops" })).toEqual([]);
  });
});
