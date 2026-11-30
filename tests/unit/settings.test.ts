import { describe, expect, it } from "vitest";
import { DEFAULT_SETTINGS, clampRate, clampVolume, sanitizeSettings } from "@/lib/settings/settings";

describe("settings", () => {
  it("returns defaults for garbage input", () => {
    expect(sanitizeSettings(null)).toEqual(DEFAULT_SETTINGS);
    expect(sanitizeSettings("nope")).toEqual(DEFAULT_SETTINGS);
  });

  it("defaults to Indian English", () => {
    expect(DEFAULT_SETTINGS.lang).toBe("en-IN");
  });

  it("rejects unknown languages and themes", () => {
    const s = sanitizeSettings({ lang: "xx-YY", theme: "neon" });
    expect(s.lang).toBe("en-IN");
    expect(s.theme).toBe("light");
  });

  it("clamps speech rate", () => {
    expect(clampRate(5)).toBe(1.6);
    expect(clampRate(0.1)).toBe(0.6);
    expect(clampRate(Number.NaN)).toBe(1);
    expect(sanitizeSettings({ rate: 1.25 }).rate).toBe(1.3);
  });

  it("screen-reader mode always silences the app voice", () => {
    const s = sanitizeSettings({ screenReaderMode: true, autoSpeak: true });
    expect(s.autoSpeak).toBe(false);
  });

  it("keeps valid values", () => {
    const s = sanitizeSettings({ theme: "contrast", textSize: "xlarge", handsFree: true });
    expect(s).toMatchObject({ theme: "contrast", textSize: "xlarge", handsFree: true });
  });
});

describe("volume", () => {
  it("defaults to full volume and clamps to 0.2 – 1", () => {
    expect(DEFAULT_SETTINGS.volume).toBe(1);
    expect(clampVolume(1.4)).toBe(1);
    expect(clampVolume(0)).toBe(0.2);
    expect(clampVolume(0.6000001)).toBe(0.6);
    expect(clampVolume(Number.NaN)).toBe(1);
  });

  it("is sanitised from storage", () => {
    expect(sanitizeSettings({ volume: 0.4 }).volume).toBe(0.4);
    expect(sanitizeSettings({ volume: "loud" }).volume).toBe(1);
  });
});

describe("shortcut keys", () => {
  it("defaults to the screen-reader-safe Alt+Shift scheme", () => {
    expect(DEFAULT_SETTINGS.shortcutKeys).toBe("alt-shift");
    expect(sanitizeSettings({ shortcutKeys: "single" }).shortcutKeys).toBe("single");
    expect(sanitizeSettings({ shortcutKeys: "ctrl" }).shortcutKeys).toBe("alt-shift");
  });
});

describe("announcePages", () => {
  it("is on by default and can be turned off", () => {
    expect(DEFAULT_SETTINGS.announcePages).toBe(true);
    expect(sanitizeSettings({ announcePages: false }).announcePages).toBe(false);
    expect(sanitizeSettings({ announcePages: "yes" }).announcePages).toBe(true);
  });
});
