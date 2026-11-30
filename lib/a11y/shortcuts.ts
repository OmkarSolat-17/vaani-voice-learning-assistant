// Single-key shortcuts so a blind student never has to Tab around the page to
// talk, repeat or move on. WCAG 2.1.4 (Character Key Shortcuts): they can be
// turned off in Settings, and they never fire while typing in a text field
// (except Escape, which always stops speech).

export type ShortcutAction =
  | "toggleMic"
  | "stop"
  | "repeat"
  | "simplify"
  | "example"
  | "hint"
  | "next"
  | "pauseResume"
  | "quiz"
  | "help"
  | "faster"
  | "slower"
  | "focusInput";

export const SHORTCUTS: { keys: string[]; action: ShortcutAction; label: string }[] = [
  { keys: ["m"], action: "toggleMic", label: "Start or stop listening" },
  { keys: ["Escape"], action: "stop", label: "Stop speaking and listening" },
  { keys: ["n"], action: "next", label: "Next" },
  { keys: ["r"], action: "repeat", label: "Repeat" },
  { keys: ["s"], action: "simplify", label: "Explain more simply" },
  { keys: ["e"], action: "example", label: "Give an example" },
  { keys: ["h"], action: "hint", label: "Hint for the current question" },
  { keys: ["p"], action: "pauseResume", label: "Pause or resume speech" },
  { keys: ["q"], action: "quiz", label: "Go to the quiz" },
  { keys: ["t"], action: "focusInput", label: "Type a question or answer" },
  { keys: ["+", "="], action: "faster", label: "Speak faster" },
  { keys: ["-"], action: "slower", label: "Speak slower" },
  { keys: ["?"], action: "help", label: "Hear these shortcuts" },
];

export interface KeyLike {
  key: string;
  ctrlKey?: boolean;
  altKey?: boolean;
  metaKey?: boolean;
  /** Tag name of the focused element (e.g. "INPUT"). */
  targetTag?: string;
  targetEditable?: boolean;
}

export function resolveShortcut(e: KeyLike): ShortcutAction | null {
  if (e.ctrlKey || e.altKey || e.metaKey) return null;
  const tag = (e.targetTag ?? "").toUpperCase();
  const typing = e.targetEditable || tag === "INPUT" || tag === "TEXTAREA" || tag === "SELECT";
  if (e.key === "Escape") return "stop";
  if (typing) return null;
  const k = e.key.length === 1 ? e.key.toLowerCase() : e.key;
  return SHORTCUTS.find((s) => s.keys.includes(k))?.action ?? null;
}

export function shortcutHelpText(): string {
  return (
    "Keyboard shortcuts. " +
    SHORTCUTS.map((s) => `${s.keys[0] === "Escape" ? "Escape" : s.keys[0].toUpperCase()}: ${s.label}.`).join(" ")
  );
}
