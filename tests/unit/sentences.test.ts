import { describe, expect, it } from "vitest";
import { takeSentences } from "@/lib/speech/sentences";

describe("takeSentences", () => {
  it("returns complete sentences and keeps the unfinished tail", () => {
    expect(takeSentences("Hello there. How are")).toEqual({
      sentences: ["Hello there."],
      rest: "How are",
    });
  });

  it("does not split decimals", () => {
    const r = takeSentences("It is 12.5 percent of the total. Next");
    expect(r.sentences).toEqual(["It is 12.5 percent of the total."]);
  });

  it("waits when a terminator is the last character (stream may continue)", () => {
    expect(takeSentences("The answer is 12.")).toEqual({ sentences: [], rest: "The answer is 12." });
    expect(takeSentences("The answer is 12.5 percent. ").sentences).toEqual([
      "The answer is 12.5 percent.",
    ]);
  });

  it("keeps money abbreviations together", () => {
    expect(takeSentences("It costs Rs. 50 today. Ok").sentences).toEqual(["It costs Rs. 50 today."]);
  });

  it("handles question and exclamation marks", () => {
    expect(takeSentences("Great job! Ready? Let's go").sentences).toEqual(["Great job!", "Ready?"]);
  });

  it("treats newlines as chunk boundaries", () => {
    expect(takeSentences("First line\nSecond line\nthird")).toEqual({
      sentences: ["First line", "Second line"],
      rest: "third",
    });
  });
});
