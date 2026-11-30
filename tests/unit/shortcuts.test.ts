import { describe, expect, it } from "vitest";
import { SHORTCUTS, resolveShortcut, shortcutHelpText } from "@/lib/a11y/shortcuts";

describe("keyboard shortcuts", () => {
  it("maps single keys to actions (case-insensitive)", () => {
    expect(resolveShortcut({ key: "m" })).toBe("toggleMic");
    expect(resolveShortcut({ key: "N" })).toBe("next");
    expect(resolveShortcut({ key: "?" })).toBe("help");
    expect(resolveShortcut({ key: "=" })).toBe("faster");
  });

  it("never fires while typing, except Escape", () => {
    expect(resolveShortcut({ key: "r", targetTag: "INPUT" })).toBeNull();
    expect(resolveShortcut({ key: "r", targetTag: "TEXTAREA" })).toBeNull();
    expect(resolveShortcut({ key: "r", targetEditable: true })).toBeNull();
    expect(resolveShortcut({ key: "Escape", targetTag: "INPUT" })).toBe("stop");
  });

  it("ignores modified keys so browser and screen-reader shortcuts keep working", () => {
    expect(resolveShortcut({ key: "r", ctrlKey: true })).toBeNull();
    expect(resolveShortcut({ key: "n", altKey: true })).toBeNull();
    expect(resolveShortcut({ key: "s", metaKey: true })).toBeNull();
  });

  it("has no duplicate keys", () => {
    const keys = SHORTCUTS.flatMap((s) => s.keys);
    expect(new Set(keys).size).toBe(keys.length);
  });

  it("produces spoken help", () => {
    expect(shortcutHelpText()).toMatch(/M: Start or stop listening\./);
  });
});
