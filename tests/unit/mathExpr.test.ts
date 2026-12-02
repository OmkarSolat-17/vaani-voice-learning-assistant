import { describe, expect, it } from "vitest";
import { parseEquation, parseExpr, sayPoly, showPoly, speechToMath } from "@/lib/math/expr";
import { rat, sayRat } from "@/lib/math/rational";

const poly = (s: string) => {
  const r = parseExpr(s);
  if (!r.ok) throw new Error(r.error);
  return r.value;
};

describe("speech to maths", () => {
  it.each([
    ["y equals 2 x plus 1", "y = 2x + 1"],
    ["two x minus three equals eleven", "2x - 3 = 11"],
    ["x squared minus 4", "x^2 - 4"],
    ["3 bracket x minus 2 close bracket equals 12", "3 ( x - 2 ) = 12"],
    ["x over 2 plus 3 equals 7", "x / 2 + 3 = 7"],
    ["x − 4 = −9", "x - 4 = -9"],
  ])("%s", (said, want) => expect(speechToMath(said).replace(/\s+/g, " ")).toBe(want));
});

describe("expressions", () => {
  it("expands brackets and implicit multiplication", () => {
    expect(showPoly(poly("3(x - 2)"))).toBe("3x - 6");
    expect(showPoly(poly("(x - 1)(x + 3)"))).toBe("x^2 + 2x - 3");
    expect(showPoly(poly("x/2 + 3"))).toBe("(1/2)x + 3");
    expect(showPoly(poly("-x + 4"))).toBe("-x + 4");
    expect(showPoly(poly("0.5x"))).toBe("(1/2)x");
  });
  it("says polynomials naturally", () => {
    expect(sayPoly(poly("x^2 - 2x - 3"))).toBe("x squared minus 2 x minus 3");
    expect(sayPoly(poly("x/3"))).toBe("x over 3");
    expect(sayPoly(poly("2x/3 - 1/2"))).toBe("2 x over 3 minus 1 half");
  });
  it("refuses what it can't do, without crashing", () => {
    expect(parseExpr("x^5").ok).toBe(false);
    expect(parseExpr("2 / (x - 1)").ok).toBe(false);
    expect(parseExpr("hello").ok).toBe(false);
    expect(parseExpr("2 +").ok).toBe(false);
    expect(parseEquation("2x + 3").ok).toBe(false);
  });
  it("keeps fractions exact", () => {
    expect(sayRat(rat(-2, 4))).toBe("minus 1 half");
    expect(sayRat(rat(7, 12))).toBe("7 over 12");
  });
});
