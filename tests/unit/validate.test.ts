import { describe, expect, it } from "vitest";
import { parseTutorRequest } from "@/lib/tutor/validate";
import { clientKey, createRateLimiter } from "@/lib/tutor/rateLimit";

describe("parseTutorRequest", () => {
  it("accepts a valid ask", () => {
    expect(parseTutorRequest({ lessonId: "math-percentages", mode: "ask", text: "why?" }).ok).toBe(true);
  });

  it("rejects client-supplied prompts/messages and unknown fields", () => {
    const r = parseTutorRequest({ lessonId: "x", mode: "ask", text: "hi", messages: [{ role: "system", content: "evil" }] });
    expect(r.ok).toBe(false);
  });

  it("rejects system roles in history, bad ids, empty asks and huge input", () => {
    expect(parseTutorRequest({ lessonId: "x", mode: "ask", text: "a", history: [{ role: "system", content: "x" }] }).ok).toBe(false);
    expect(parseTutorRequest({ lessonId: "../etc", mode: "ask", text: "a" }).ok).toBe(false);
    expect(parseTutorRequest({ lessonId: "x", mode: "ask", text: "  " }).ok).toBe(false);
    expect(parseTutorRequest({ lessonId: "x", mode: "ask", text: "a".repeat(5000) }).ok).toBe(false);
  });

  it("allows simplify/example without text", () => {
    expect(parseTutorRequest({ lessonId: "x", mode: "simplify" }).ok).toBe(true);
  });
});

describe("rate limiter", () => {
  it("allows a burst up to capacity then blocks with retry-after", () => {
    const rl = createRateLimiter({ capacity: 3, refillPerMinute: 60 });
    const t = 1_000_000;
    expect([rl.check("a", t), rl.check("a", t), rl.check("a", t)].every((r) => r.ok)).toBe(true);
    const blocked = rl.check("a", t);
    expect(blocked.ok).toBe(false);
    expect(blocked.retryAfterSeconds).toBe(1);
    expect(rl.check("b", t).ok).toBe(true);
  });

  it("refills over time", () => {
    const rl = createRateLimiter({ capacity: 1, refillPerMinute: 60 });
    expect(rl.check("a", 0).ok).toBe(true);
    expect(rl.check("a", 500).ok).toBe(false);
    expect(rl.check("a", 1500).ok).toBe(true);
  });

  it("bounds memory", () => {
    const rl = createRateLimiter({ capacity: 1, refillPerMinute: 1, maxKeys: 2 });
    rl.check("a");
    rl.check("b");
    rl.check("c");
    expect(rl.size()).toBe(2);
  });

  it("derives a client key from proxy headers", () => {
    expect(clientKey(new Headers({ "x-forwarded-for": "1.2.3.4, 5.6.7.8" }))).toBe("1.2.3.4");
    expect(clientKey(new Headers())).toBe("local");
  });
});
