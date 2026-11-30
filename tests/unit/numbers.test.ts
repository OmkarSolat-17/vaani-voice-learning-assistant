import { describe, expect, it } from "vitest";
import { extractNumbers, lastNumber, normalizeAnswer, wordsToDigits } from "@/lib/quiz/numbers";

describe("wordsToDigits", () => {
  it.each([
    ["twenty five", "25"],
    ["one hundred and five", "105"],
    ["two thousand three hundred", "2300"],
    ["a hundred", "100"],
    ["zero point two five", "0.25"],
    ["point five", "0.5"],
    ["two lakh", "200000"],
    ["it is forty two rupees", "it is 42 rupees"],
    ["one thousand and five", "1005"],
    ["four and two", "4 and 2"],
    ["between seven and nine", "between 7 and 9"],
  ])("%s -> %s", (input, expected) => {
    expect(wordsToDigits(input)).toBe(expected);
  });
});

describe("normalizeAnswer", () => {
  it.each([
    ["Three quarters", "3/4"],
    ["a quarter", "1/4"],
    ["one fourth", "1/4"],
    ["half", "1/2"],
    ["three eighths", "3/8"],
    ["one by four", "1/4"],
    ["3 over 4", "3/4"],
    ["4 is to 7", "4:7"],
    ["four to seven", "4:7"],
    ["4 : 7", "4:7"],
    ["Out of one hundred!", "out of 100"],
    ["₹1,200", "rupees 1200"],
    ["90%", "90 percent"],
    ["Haan", "yes"],
    ["nahi", "no"],
    ["It's 0.25.", "it s 0.25"],
  ])("%s -> %s", (input, expected) => {
    expect(normalizeAnswer(input)).toBe(expected);
  });
});

describe("number extraction", () => {
  it("returns every number, fractions as decimals", () => {
    expect(extractNumbers("3/4 or 0.5")).toEqual([0.75, 0.5]);
  });

  it("uses the last number the student said", () => {
    expect(lastNumber("500 minus 100 is 400")).toBe(400);
    expect(lastNumber("I think it is twenty five percent")).toBe(25);
    expect(lastNumber("three quarters")).toBe(0.75);
  });

  it("returns null when there is no number", () => {
    expect(lastNumber("no idea")).toBeNull();
  });

  it("ignores division by zero", () => {
    expect(extractNumbers("1/0")).toEqual([]);
  });
});
