import { describe, expect, it } from "vitest";
import { friendlySpeechError } from "@/lib/speech/errors";

describe("friendlySpeechError", () => {
  it("explains microphone permission denial and offers typing", () => {
    const e = friendlySpeechError("not-allowed");
    expect(e.show).toBe(true);
    expect(e.message).toMatch(/blocked/);
    expect(e.message).toMatch(/type/);
  });

  it("hides benign aborts", () => {
    expect(friendlySpeechError("aborted").show).toBe(false);
  });

  it("falls back for unknown codes", () => {
    expect(friendlySpeechError("weird").message).toMatch(/weird/);
  });
});

describe("friendlyTtsError", () => {
  it("hides interruptions caused by Stop / new speech", async () => {
    const { friendlyTtsError } = await import("@/lib/speech/errors");
    expect(friendlyTtsError("interrupted").show).toBe(false);
    expect(friendlyTtsError("canceled").show).toBe(false);
  });
  it("never shows raw codes and points to screen-reader mode", async () => {
    const { friendlyTtsError } = await import("@/lib/speech/errors");
    const m = friendlyTtsError("synthesis-failed").message;
    expect(m).not.toMatch(/synthesis-failed/);
    expect(m).toMatch(/screen-reader mode/);
  });
});
