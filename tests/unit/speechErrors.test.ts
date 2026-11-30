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
