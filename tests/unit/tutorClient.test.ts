import { describe, expect, it } from "vitest";
import { TutorHttpError, WAIT_FIRST_MS, failNotice } from "@/lib/tutor/useTutor";
import { FIRST_WORD_MS } from "@/lib/tutor/handler";

// What a student hears in the lesson when the tutor can't answer (Phase 13).
describe("tutor failure notices in the browser", () => {
  it("too slow, too many questions, or no server: each in plain words, then the lesson answers", () => {
    expect(failNotice(new Error("aborted"), true)).toBe("The answer is taking too long, so I'm answering from the lesson.");
    expect(failNotice(new TutorHttpError("Too many requests.", 429), false)).toMatch(/asking very quickly/);
    expect(failNotice(new TutorHttpError("x", 500), false)).toMatch(/can't reach the server/);
    expect(failNotice(new TypeError("Failed to fetch"), false)).toMatch(/can't reach the server/);
  });
  it("the browser waits longer than the server, so the server's own fallback arrives first", () => {
    expect(WAIT_FIRST_MS).toBeGreaterThan(FIRST_WORD_MS + 4000);
  });
});
