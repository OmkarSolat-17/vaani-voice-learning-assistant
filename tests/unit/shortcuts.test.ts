import { describe, expect, it } from "vitest";
import { SHORTCUTS, ariaShortcut, resolveShortcut, shortcutHelpText, shortcutLabel } from "@/lib/a11y/shortcuts";

describe("alt-shift shortcuts (default, screen-reader safe)", () => {
  const chord = (code: string, key = "x") => ({ key, code, altKey: true, shiftKey: true });

  it("maps Alt+Shift chords by physical key", () => {
    expect(resolveShortcut(chord("KeyM"))).toBe("toggleMic");
    expect(resolveShortcut(chord("KeyN", "Ñ"))).toBe("next"); // macOS Option changes `key`
    expect(resolveShortcut(chord("KeyB"))).toBe("back");
    expect(resolveShortcut(chord("KeyW"))).toBe("where");
    expect(resolveShortcut(chord("Slash"))).toBe("help");
    expect(resolveShortcut(chord("Equal"))).toBe("faster");
  });

  it("works while typing in the answer box", () => {
    expect(resolveShortcut({ ...chord("KeyR"), targetTag: "INPUT" })).toBe("repeat");
  });

  it("ignores bare letters, so NVDA/JAWS browse-mode keys are untouched", () => {
    expect(resolveShortcut({ key: "h", code: "KeyH" })).toBeNull();
    expect(resolveShortcut({ key: "b", code: "KeyB" })).toBeNull();
    expect(resolveShortcut({ key: "n", altKey: true })).toBeNull();
    expect(resolveShortcut({ ...chord("KeyN"), ctrlKey: true })).toBeNull();
  });

  it("Escape always stops", () => {
    expect(resolveShortcut({ key: "Escape", targetTag: "INPUT" })).toBe("stop");
    expect(resolveShortcut({ key: "Escape" }, "single")).toBe("stop");
  });

  it("labels keys for sight and for assistive tech", () => {
    expect(shortcutLabel("next")).toBe("Alt+Shift+N");
    expect(ariaShortcut("next")).toBe("Alt+Shift+N");
    expect(ariaShortcut("stop")).toBe("Escape");
    expect(shortcutHelpText()).toMatch(/Alt Shift M: Start or stop listening\./);
    expect(shortcutHelpText()).toMatch(/hold Space to talk/);
  });
});

describe("single-key shortcuts (opt-in)", () => {
  it("maps single keys to actions (case-insensitive)", () => {
    expect(resolveShortcut({ key: "m" }, "single")).toBe("toggleMic");
    expect(resolveShortcut({ key: "N" }, "single")).toBe("next");
    expect(resolveShortcut({ key: "?" }, "single")).toBe("help");
    expect(resolveShortcut({ key: "=" }, "single")).toBe("faster");
  });

  it("never fires while typing, except Escape", () => {
    expect(resolveShortcut({ key: "r", targetTag: "INPUT" }, "single")).toBeNull();
    expect(resolveShortcut({ key: "r", targetTag: "TEXTAREA" }, "single")).toBeNull();
    expect(resolveShortcut({ key: "r", targetEditable: true }, "single")).toBeNull();
  });

  it("ignores modified keys so browser and screen-reader shortcuts keep working", () => {
    expect(resolveShortcut({ key: "r", ctrlKey: true }, "single")).toBeNull();
    expect(resolveShortcut({ key: "n", altKey: true }, "single")).toBeNull();
    expect(resolveShortcut({ key: "s", metaKey: true }, "single")).toBeNull();
  });

  it("labels", () => {
    expect(shortcutLabel("next", "single")).toBe("N");
    expect(shortcutHelpText("single")).toMatch(/M: Start or stop listening\./);
  });
});

it("has no duplicate keys", () => {
  const keys = SHORTCUTS.flatMap((s) => s.keys);
  expect(new Set(keys).size).toBe(keys.length);
});
