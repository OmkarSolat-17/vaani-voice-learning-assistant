import { describe, expect, it } from "vitest";
import { extractNumbers, formatIndian, indianWords, lastNumber, normalizeAnswer, wordsToDigits } from "@/lib/quiz/numbers";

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

describe("Indian number system", () => {
  it.each([
    ["two lakh fifty thousand", 250000],
    ["2 lakh 50 thousand", 250000],
    ["1.5 lakh", 150000],
    ["₹1,50,000", 150000],
    ["12,34,567", 1234567],
    ["one crore twenty lakh", 12000000],
    ["2 lakh 500 rupees", 200500],
    ["ten lakh", 1000000],
    ["five million", 5000000],
    ["2.3 lakh", 230000],
  ])("%s -> %d", (input, expected) => {
    expect(lastNumber(input)).toBe(expected);
  });
  it("leaves ordinary numbers alone", () => {
    expect(normalizeAnswer("45 times 12")).toBe("45 times 12");
    expect(normalizeAnswer("2, 3 and 4")).toBe("2 3 and 4");
    expect(normalizeAnswer("1,200")).toBe("1200");
  });
  it("formats and speaks the Indian way", () => {
    expect(formatIndian(150000)).toBe("1,50,000");
    expect(formatIndian(12345678)).toBe("1,23,45,678");
    expect(formatIndian(999)).toBe("999");
    expect(indianWords(150000)).toBe("1 lakh 50 thousand");
    expect(indianWords(12500000)).toBe("1 crore 25 lakh");
    expect(indianWords(100300)).toBe("1 lakh 300");
    expect(indianWords(99999)).toBe("99999");
    expect(indianWords(2.5)).toBe("2.5");
  });
});

describe("decimals said with digits (found by the authoring kit)", () => {
  it.each([
    ["0 point 25", "0.25"],
    ["zero point 25", "0.25"],
    ["point 25", "0.25"],
    ["0 point 2 5", "0.25"],
    ["nought point seven five", "0.75"],
    ["3 point 5 percent", "3.5 percent"],
  ])("%s -> %s", (said, want) => {
    expect(normalizeAnswer(said)).toBe(want);
  });

  it("leaves 'point' alone when no number follows", () => {
    expect(normalizeAnswer("the point is 5")).toBe("the point is 5");
  });
});

describe("negative numbers", () => {
  it.each([
    ["-3", "-3"],
    ["minus 3", "-3"],
    ["negative three", "-3"],
    ["it is minus 7", "it is -7"],
    ["minus 3 over 4", "-3/4"],
    ["minus zero point five", "-0.5"],
    ["x equals minus 4", "x equals -4"],
    ["is −12", "is -12"],
  ])("%s -> %s", (said, want) => {
    expect(normalizeAnswer(said)).toBe(want);
  });

  it("keeps subtraction between two numbers", () => {
    expect(lastNumber("500 minus 100 is 400")).toBe(400);
    expect(normalizeAnswer("twenty minus five")).toBe("20 minus 5");
    expect(normalizeAnswer("5 - 3")).toBe("5 3");
  });

  it("reads values with their sign", () => {
    expect(lastNumber("minus 3 over 4")).toBe(-0.75);
    expect(extractNumbers("from minus 2 to 5")).toEqual([-2, 5]);
  });
});
