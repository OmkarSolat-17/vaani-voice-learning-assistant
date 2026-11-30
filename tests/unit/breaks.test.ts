import { describe, expect, it } from "vitest";
import { BREAK_AFTER_MIN, breakMessage, shouldOfferBreak } from "@/lib/learning/breaks";
import { EARCON_GUIDE } from "@/lib/audio/earcons";

const MIN = 60_000;

describe("break reminders", () => {
  it("waits 25 minutes, then again 25 minutes after the last offer", () => {
    expect(BREAK_AFTER_MIN).toBe(25);
    expect(shouldOfferBreak(0, 24 * MIN, null)).toBe(false);
    expect(shouldOfferBreak(0, 25 * MIN, null)).toBe(true);
    expect(shouldOfferBreak(0, 40 * MIN, 25 * MIN)).toBe(false);
    expect(shouldOfferBreak(0, 50 * MIN, 25 * MIN)).toBe(true);
  });

  it("is encouraging and says progress is saved", () => {
    expect(breakMessage(0, 26 * MIN)).toMatch(/^You've been learning for 26 minutes\. Well done\..*place is saved/);
  });
});

describe("sound guide", () => {
  it("explains every sound once", () => {
    const names = EARCON_GUIDE.map((e) => e.name);
    expect(new Set(names).size).toBe(names.length);
    expect(names).toContain("yourTurn");
    expect(names).toHaveLength(8);
  });
});
