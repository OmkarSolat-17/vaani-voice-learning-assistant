import { describe, expect, it } from "vitest";
import { TOUR } from "@/lib/onboarding/tour";
import { detectPlatform, friendlySpeechError, micPermissionSteps } from "@/lib/speech/errors";
import { DEFAULT_SETTINGS, sanitizeSettings } from "@/lib/settings/settings";

const UA = {
  android: "Mozilla/5.0 (Linux; Android 14; Pixel 7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0 Mobile Safari/537.36",
  ios: "Mozilla/5.0 (iPhone; CPU iPhone OS 18_0 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/18.0 Mobile/15E148 Safari/604.1",
  chrome: "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0 Safari/537.36",
  safari: "Mozilla/5.0 (Macintosh; Intel Mac OS X 14_0) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/18.0 Safari/605.1.15",
  firefox: "Mozilla/5.0 (Windows NT 10.0; rv:133.0) Gecko/20100101 Firefox/133.0",
};

describe("microphone coach", () => {
  it("detects the platform", () => {
    expect(detectPlatform(UA.android)).toBe("android");
    expect(detectPlatform(UA.ios)).toBe("ios");
    expect(detectPlatform(UA.chrome)).toBe("desktop-chrome");
    expect(detectPlatform(UA.safari)).toBe("mac-safari");
    expect(detectPlatform(UA.firefox)).toBe("firefox");
    expect(detectPlatform("")).toBe("other");
  });

  it("gives screen-reader-friendly steps per platform", () => {
    expect(micPermissionSteps(UA.android).join(" ")).toMatch(/TalkBack calls it View site information/);
    expect(micPermissionSteps(UA.ios)[0]).toMatch(/Settings app, go to Safari, then Microphone/);
    expect(micPermissionSteps(UA.chrome)[0]).toMatch(/Alt and D/);
    expect(micPermissionSteps(UA.firefox)[0]).toMatch(/Chrome or Edge/);
  });

  it("puts the steps in the blocked-microphone message, with the typing fallback", () => {
    const e = friendlySpeechError("not-allowed", UA.android);
    expect(e.message).toMatch(/^Microphone access is blocked\. In Chrome/);
    expect(e.message).toMatch(/type your question or answer instead/);
  });
});

describe("audio tour", () => {
  it("has four short steps that mention the key commands", () => {
    expect(Object.keys(TOUR)).toEqual(["voice", "mic", "keys", "done"]);
    const keys = TOUR.keys.speech("alt-shift");
    expect(keys).toMatch(/where am I/);
    expect(keys).toMatch(/go back/);
    expect(keys).toMatch(/hold Alt and Shift, and press M/);
    expect(TOUR.keys.speech("single")).toMatch(/press M\.$/);
  });

  it("is offered until finished", () => {
    expect(DEFAULT_SETTINGS.onboarded).toBe(false);
    expect(sanitizeSettings({ onboarded: true }).onboarded).toBe(true);
  });
});
