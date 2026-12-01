import { describe, expect, it } from "vitest";
import {
  MAX_EVENTS,
  PILOT_KEY,
  buildPilotExport,
  deletePilot,
  loadPilot,
  logPilot,
  pilotCsv,
  pilotFileName,
  startPilot,
  stopPilot,
  summarisePilot,
  summaryLines,
  validCode,
  type PilotEventInput,
} from "@/lib/pilot/log";
import type { ExamResult } from "@/lib/exam/exam";

function mem() {
  const m = new Map<string, string>();
  return {
    getItem: (k: string) => m.get(k) ?? null,
    setItem: (k: string, v: string) => void m.set(k, v),
    removeItem: (k: string) => void m.delete(k),
    raw: m,
  };
}
const at = (s: number) => new Date(Date.UTC(2026, 11, 1, 10, 0, s));

describe("pilot study log", () => {
  it("accepts short participant codes only, never names", () => {
    expect(validCode("P03")).toBe(true);
    expect(validCode(" bpa07 ")).toBe(true);
    expect(validCode("Asha")).toBe(false);
    expect(validCode("Asha Kumari 1")).toBe(false);
    expect(validCode("")).toBe(false);
  });

  it("is off by default and logs nothing until started", () => {
    const s = mem();
    logPilot({ type: "open", lesson: "math-percentages" }, at(0), s);
    expect(s.raw.has(PILOT_KEY)).toBe(false);
    expect(loadPilot(s).enabled).toBe(false);
  });

  it("refuses a bad code without turning on", () => {
    const s = mem();
    expect(startPilot("Asha", s)).toBe(false);
    expect(loadPilot(s).enabled).toBe(false);
  });

  it("logs while on, stops when off, and deletes everything", () => {
    const s = mem();
    expect(startPilot("p03", s)).toBe(true);
    logPilot({ type: "open", lesson: "math-percentages" }, at(0), s);
    stopPilot(s);
    logPilot({ type: "open", lesson: "math-percentages" }, at(1), s);
    const st = loadPilot(s);
    expect(st).toMatchObject({ enabled: false, code: "P03" });
    expect(st.events).toEqual([{ type: "open", lesson: "math-percentages", at: at(0).toISOString() }]);
    deletePilot(s);
    expect(loadPilot(s).events).toEqual([]);
  });

  it("keeps the log for the same participant but starts clean for a new one", () => {
    const s = mem();
    startPilot("P03", s);
    logPilot({ type: "open", lesson: "a" }, at(0), s);
    startPilot("P03", s);
    expect(loadPilot(s).events).toHaveLength(1);
    startPilot("P04", s);
    expect(loadPilot(s).events).toHaveLength(0);
  });

  it("caps the number of events", () => {
    const s = mem();
    startPilot("P01", s);
    const events = Array.from({ length: MAX_EVENTS + 5 }, (_, i) => ({ type: "command", lesson: "a", command: "repeat", at: at(i % 60).toISOString() }));
    s.setItem(PILOT_KEY, JSON.stringify({ enabled: true, code: "P01", events }));
    logPilot({ type: "command", lesson: "a", command: "hint" }, at(0), s);
    expect(loadPilot(s).events).toHaveLength(MAX_EVENTS);
  });

  it("survives a corrupt store", () => {
    const s = mem();
    s.setItem(PILOT_KEY, "{not json");
    expect(loadPilot(s)).toEqual({ enabled: false, code: "", events: [] });
  });

  const session: PilotEventInput[] = [
    { type: "open", lesson: "math-percentages" },
    { type: "start", lesson: "math-percentages", mode: "warmup", msFromOpen: 4000 },
    { type: "warmup-done", lesson: "math-percentages", correct: 1, total: 4 },
    { type: "answer", lesson: "math-percentages", step: "check", correct: false, misconception: "divide-by-ten", source: "voice", hintUsed: false },
    { type: "command", lesson: "math-percentages", command: "simplify" },
    { type: "command", lesson: "math-percentages", command: "next" },
    { type: "confirm", lesson: "math-percentages", outcome: "no" },
    { type: "confirm", lesson: "math-percentages", outcome: "yes" },
    { type: "answer", lesson: "math-percentages", step: "check", correct: true, source: "voice", hintUsed: true },
    { type: "answer", lesson: "math-percentages", step: "quiz", correct: true, source: "typed", hintUsed: false },
    { type: "complete", lesson: "math-percentages", quizCorrect: 4, quizTotal: 5, mastered: 3, concepts: 4 },
    { type: "open", lesson: "math-ratio" },
    { type: "start", lesson: "math-ratio", mode: "resume", msFromOpen: 6000 },
    { type: "open", lesson: "math-ratio" },
    { type: "start", lesson: "math-ratio", mode: "resume", msFromOpen: 3000 },
  ];
  const logged = () => {
    const s = mem();
    startPilot("P03", s);
    session.forEach((e, i) => logPilot(e, at(i), s));
    return loadPilot(s);
  };

  it("summarises the measurable pilot metrics", () => {
    const sum = summarisePilot(logged());
    expect(sum).toMatchObject({
      code: "P03",
      lessonsStarted: 2,
      lessonsCompleted: 1,
      medianResumeSeconds: 4.5,
      resumes: 2,
      answers: { total: 3, voice: 2, typed: 1, correct: 2, hintUsed: 1, misconceptions: 1 },
      confirmations: { asked: 2, yes: 1, no: 1, other: 0 },
      commands: { simplify: 1, next: 1 },
      helpCommands: 1,
    });
    expect(sum.lessons[0]).toEqual({
      lesson: "math-percentages",
      starts: 1,
      completed: true,
      warmupPercent: 25,
      quizPercent: 80,
      answers: 3,
      correct: 2,
      helpCommands: 1,
    });
    expect(sum.lessons[1]).toMatchObject({ lesson: "math-ratio", completed: false, warmupPercent: null, quizPercent: null });
  });

  it("explains the summary in plain words", () => {
    const lines = summaryLines(summarisePilot(logged()));
    expect(lines[0]).toBe("Participant P03: 2 lessons started, 1 finished.");
    expect(lines.join(" ")).toContain("VaaNi asked to confirm 2 voice answers: 1 was misheard (the student said no).");
    expect(lines.join(" ")).toContain("Resuming a lesson took 4.5 seconds (median of 2)");
    expect(lines.join(" ")).toContain("math-percentages: warm-up 25 percent, end quiz 80 percent.");
  });

  it("exports no names, answers or transcripts, and exam scores only", () => {
    const exam = {
      paperId: "x",
      date: "2026-12-01T10:00:00.000Z",
      lessonIds: ["math-percentages"],
      score: 3,
      total: 5,
      minutesUsed: 6,
      minutesAllowed: 13,
      timeMode: "extra",
      repeats: 2,
      questions: [{ prompt: "What is 10 percent of 50?", given: "my secret words", correct: false }],
    } as unknown as ExamResult;
    const x = buildPilotExport(logged(), [exam], "2026-12-01T11:00:00.000Z");
    const text = JSON.stringify(x);
    expect(x.kind).toBe("vaani-pilot-log");
    expect(x.exams).toEqual([{ date: exam.date, lessonIds: ["math-percentages"], score: 3, total: 5, minutesUsed: 6, timeMode: "extra", repeats: 2 }]);
    expect(text).not.toContain("my secret words");
    expect(text).not.toContain("What is 10 percent");
    for (const e of x.events) expect(e).not.toHaveProperty("text");
    expect(pilotFileName("P03", x.exportedAt)).toBe("vaani-pilot-p03-2026-12-01.json");
  });

  it("combines several exports into one spreadsheet row each", () => {
    const x = buildPilotExport(logged(), [], "2026-12-01T11:00:00.000Z");
    const csv = pilotCsv([x, { ...x, summary: { ...x.summary, code: "P04" } }]).trim().split("\n");
    expect(csv).toHaveLength(3);
    expect(csv[0]).toBe(
      "participant,from,to,lessons_started,lessons_finished,answers,voice_answers,correct,confirmations_asked,misheard_caught,help_requests,median_resume_seconds",
    );
    expect(csv[1]).toBe(`P03,${at(0).toISOString()},${at(14).toISOString()},2,1,3,2,2,2,1,1,4.5`);
    expect(csv[2].startsWith("P04,")).toBe(true);
  });
});
