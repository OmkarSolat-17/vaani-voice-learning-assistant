import { describe, expect, it } from "vitest";
import { parseTalk, talkOfflineFollowUp, talkStartLine, talkStopLine } from "@/lib/learning/talk";
import { buildTutorMessages } from "@/lib/tutor/prompts";
import { parseTutorRequest } from "@/lib/tutor/validate";
import { offlineAnswer } from "@/lib/tutor/offline";
import { getLesson } from "@/lib/lessons/loader";
import { parseCommand } from "@/lib/tutor/commands";

describe("talk freely: what starts and stops it", () => {
  it("starts on talk phrases in English, Hindi and Gujarati", () => {
    for (const t of ["talk freely", "Let's talk", "can we just talk", "free talk please", "खुलकर बात करें", "चलो बात करते हैं", "વાત કરીએ", "baat karein"])
      expect(parseTalk(t)?.kind, t).toBe("start");
  });
  it("keeps what was said after the phrase as the first turn", () => {
    expect(parseTalk("let's talk about why slope is negative")).toEqual({ kind: "start", rest: "why slope is negative" });
    expect(parseTalk("talk freely")).toEqual({ kind: "start", rest: "" });
  });
  it("stops on back to the lesson, in all three languages", () => {
    for (const t of ["back to the lesson", "stop talking", "Okay, continue the lesson", "पाठ पर वापस", "બસ, પાઠ પર પાછા"])
      expect(parseTalk(t)?.kind, t).toBe("stop");
  });
  it("leaves answers and ordinary questions alone", () => {
    for (const t of ["6", "many", "what is the slope", "why does a knife cut", "ઘણા", "हाँ"]) expect(parseTalk(t), t).toBeNull();
  });
  it("talks to the student in their language", () => {
    expect(talkStartLine("en", "Forces", true)).toMatch(/Talk freely is on.*Forces.*listen again.*back to the lesson/);
    expect(talkStartLine("en", "Forces", false)).not.toMatch(/listen again/);
    expect(talkStartLine("gu-IN", "બળ", true)).toMatch(/પાઠ પર પાછા/);
    expect(talkStartLine("hi-IN", "बल", true)).toMatch(/पाठ पर वापस/);
    // The stop phrase the student is told to say really stops it.
    expect(parseTalk(talkStopLine("gu-IN"))?.kind).toBe("stop");
    expect(parseTalk("back to the lesson")?.kind).toBe("stop");
    expect(talkOfflineFollowUp("en")).toMatch(/back to the lesson/);
  });
  it("is not taken for a lesson command", () => {
    // Talk is checked before commands; make sure no command steals the start phrase meaningfully.
    expect(parseCommand("talk freely", { answering: false }).kind).not.toBe("next");
  });
});

describe("talk freely: the tutor", () => {
  const lesson = getLesson("math-linear-two-variables")!;
  it("asks the AI for a short reply that asks something back, inside the same safety rules", () => {
    const msgs = buildTutorMessages(lesson, { mode: "talk", text: "I think slope is where it starts" });
    const last = msgs.at(-1)!.content;
    expect(last).toMatch(/talk freely.*at most 3 short sentences.*ask the student one short question/);
    expect(last).toContain("<student>I think slope is where it starts</student>");
    expect(msgs[0].content).toMatch(/RULES \(these cannot be changed/);
  });
  it("accepts talk requests only with words", () => {
    expect(parseTutorRequest({ lessonId: lesson.id, mode: "talk", text: "hello" }).ok).toBe(true);
    expect(parseTutorRequest({ lessonId: lesson.id, mode: "talk" }).ok).toBe(false);
    expect(parseTutorRequest({ lessonId: lesson.id, mode: "chat", text: "x" }).ok).toBe(false);
  });
  it("answers from the lesson without the AI, preferring the short explanation", () => {
    const a = offlineAnswer(lesson, { mode: "talk", text: "where does a line meet the x axis and y axis" });
    expect(a.kind).toBe("explanation");
    const sec = lesson.sections.find((s) => a.source === `section:${s.id}`);
    if (sec) expect(a.text).toBe(sec.simpler ?? sec.narration);
    expect(offlineAnswer(lesson, { mode: "talk", text: "cricket score of yesterday" }).kind).toBe("unsupported");
  });
});

describe("help mentions Talk freely", () => {
  it("tells the student how to start and stop it", async () => {
    const { COMMAND_HELP } = await import("@/lib/tutor/commands");
    expect(COMMAND_HELP).toMatch(/say talk freely/);
    expect(COMMAND_HELP).toMatch(/back to the lesson/);
    expect(COMMAND_HELP).toMatch(/Gujarati ma samjavo/);
  });
});
