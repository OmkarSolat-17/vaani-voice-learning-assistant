import { describe, expect, it } from "vitest";
import { isLikelyQuestion, parseCommand } from "@/lib/tutor/commands";

describe("parseCommand (lesson mode)", () => {
  it.each([
    ["repeat", "repeat"],
    ["Say that again please", "repeat"],
    ["VaaNi, please repeat that", "repeat"],
    ["explain it more simply", "simplify"],
    ["I don't understand", "simplify"],
    ["give me an example", "example"],
    ["Can you give me another example?", "example"],
    ["next", "next"],
    ["okay next", "next"],
    ["quiz me", "quiz"],
    ["stop talking", "stop"],
    ["pause", "pause"],
    ["resume", "resume"],
    ["what can I say", "help"],
    ["slow down", "slower"],
    ["speak faster", "faster"],
    ["hint", "hint"],
  ])("%s -> %s", (utterance, kind) => {
    expect(parseCommand(utterance).kind).toBe(kind);
  });

  // Regressions from the old keyword-anywhere parser.
  it.each([
    "What is the next step?",
    "I have a question about percentages",
    "Is it easy to find 10 percent?",
    "Why do we multiply again by 100?",
    "Can you ask me how discounts work",
  ])("treats '%s' as a question, not a command", (utterance) => {
    expect(parseCommand(utterance)).toEqual({ kind: "question", text: utterance });
  });
});

describe("parseCommand (answering mode)", () => {
  const ans = { answering: true };

  it("treats ordinary input as an answer", () => {
    expect(parseCommand("out of one hundred", ans)).toEqual({ kind: "answer", text: "out of one hundred" });
    expect(parseCommand("25", ans)).toEqual({ kind: "answer", text: "25" });
  });

  it("keeps answering-safe commands", () => {
    expect(parseCommand("hint", ans).kind).toBe("hint");
    expect(parseCommand("repeat the question", ans).kind).toBe("repeat");
    expect(parseCommand("I don't know", ans).kind).toBe("skip");
    expect(parseCommand("next", ans).kind).toBe("skip");
  });

  it("does not start a new quiz mid-question", () => {
    expect(parseCommand("quiz me", ans).kind).toBe("answer");
  });

  it("routes clear questions to the tutor without grading them", () => {
    expect(parseCommand("Why do we divide by 100?", ans).kind).toBe("question");
  });
});

describe("isLikelyQuestion", () => {
  it("detects questions", () => {
    expect(isLikelyQuestion("how does this work")).toBe(true);
    expect(isLikelyQuestion("is that right?")).toBe(true);
    expect(isLikelyQuestion("0.25")).toBe(false);
  });
});
