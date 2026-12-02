import { describe, expect, it } from "vitest";
import { COMMAND_HELP, isLikelyQuestion, matchCommand, parseCommand, parseConfirmation } from "@/lib/tutor/commands";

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
    expect(parseCommand("repeat the question", ans).kind).toBe("readQuestion");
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

describe("navigation and orientation commands", () => {
  it.each([
    ["go back", "back"],
    ["previous section", "back"],
    ["where am I", "where"],
    ["what lesson is this", "where"],
    ["read the question again", "readQuestion"],
    ["repeat the question", "readQuestion"],
    ["spell it", "spell"],
    ["say the numbers slowly", "spell"],
    ["I can't hear", "louder"],
    ["too loud", "quieter"],
    ["what can I say now", "help"],
  ])("%s -> %s", (text, kind) => {
    expect(matchCommand(text)).toBe(kind);
  });

  it("works while answering (never graded as an answer)", () => {
    expect(parseCommand("go back", { answering: true }).kind).toBe("back");
    expect(parseCommand("read the question", { answering: true }).kind).toBe("readQuestion");
    expect(parseCommand("where am i", { answering: true }).kind).toBe("where");
  });

  it("doesn't hijack longer questions", () => {
    expect(parseCommand("why do we go back to the fraction?").kind).toBe("question");
  });
});

describe("parseConfirmation", () => {
  it.each([
    ["yes", "yes"],
    ["Yeah, that's right", null],
    ["that's right", "yes"],
    ["haan", "yes"],
    ["no", "no"],
    ["nahi", "no"],
    ["25", null],
  ])("%s -> %s", (text, want) => {
    expect(parseConfirmation(text)).toBe(want);
  });
});

describe("undo", () => {
  it.each(["undo", "undo that", "undo my answer", "take that back", "that's not what I said", "I didn't say that"])("%s", (said) => {
    expect(parseCommand(said, { answering: true }).kind).toBe("undo");
    expect(parseCommand(said, { answering: false }).kind).toBe("undo");
  });
  it("is listed in the spoken help", () => {
    expect(COMMAND_HELP).toMatch(/undo/);
  });
});

describe("back to basics", () => {
  it.each(["go back to basics", "back to the basics", "basics", "refresher", "give me a refresher", "I don't understand the basics"])(
    "%s",
    (said) => {
      expect(parseCommand(said, { answering: false }).kind).toBe("basics");
      expect(parseCommand(said, { answering: true }).kind).toBe("basics");
    },
  );
});

describe("more practice", () => {
  it.each(["more practice", "another one", "another question", "give me another question", "let me practise", "practice more"])(
    "%s",
    (said) => {
      expect(parseCommand(said, { answering: false }).kind).toBe("more");
    },
  );
  it("does not swallow 'one more time' (repeat)", () => {
    expect(parseCommand("one more time", { answering: false }).kind).toBe("repeat");
  });
});

describe("lesson maths commands", () => {
  it("hears the graph, but plain play still resumes speech", () => {
    for (const t of ["hear the graph", "hear the line again", "play the graph", "listen to the curve", "graph sunao", "VaaNi, hear the graph please"])
      expect(parseCommand(t).kind, t).toBe("graph");
    expect(parseCommand("play").kind).toBe("resume");
    expect(parseCommand("hear the graph", { answering: true }).kind).toBe("graph");
  });
  it("reads the worked example", () => {
    for (const t of ["worked example", "show me the worked example", "show me how", "example step by step"])
      expect(parseCommand(t).kind, t).toBe("worked");
    expect(parseCommand("give me an example").kind).toBe("example");
  });
});
