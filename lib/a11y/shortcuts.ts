// Keyboard shortcuts so a blind student never has to Tab around the page to
// talk, repeat or move on.
//
// Two schemes:
//  - "alt-shift" (default): Alt+Shift+M, Alt+Shift+N… Screen readers (NVDA,
//    JAWS) use bare letters in browse mode for quick navigation (H = next
//    heading, B = next button…), so single-letter shortcuts would either be
//    swallowed or hijack the reader. Alt+Shift chords pass through, and work
//    even while the answer box has focus.
//  - "single": bare letters (M, N, R…) for sighted keyboard users and
//    screen-reader users in focus mode. They never fire while typing.
// WCAG 2.1.4 (Character Key Shortcuts): both can be turned off in Settings.
// Escape always stops speech.

export type ShortcutScheme = "alt-shift" | "single";

export type ShortcutAction =
  | "toggleMic"
  | "stop"
  | "repeat"
  | "simplify"
  | "example"
  | "hint"
  | "next"
  | "back"
  | "where"
  | "more"
  | "undo"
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
  { keys: ["b"], action: "back", label: "Go back" },
  { keys: ["w"], action: "where", label: "Where am I?" },
  { keys: ["r"], action: "repeat", label: "Repeat" },
  { keys: ["s"], action: "simplify", label: "Explain more simply" },
  { keys: ["e"], action: "example", label: "Give an example" },
  { keys: ["h"], action: "hint", label: "Hint for the current question" },
  { keys: ["a"], action: "more", label: "Another practice question" },
  { keys: ["u"], action: "undo", label: "Undo your last answer" },
  { keys: ["p"], action: "pauseResume", label: "Pause or resume speech" },
  { keys: ["q"], action: "quiz", label: "Go to the quiz" },
  { keys: ["t"], action: "focusInput", label: "Type a question or answer" },
  { keys: ["+", "="], action: "faster", label: "Speak faster" },
  { keys: ["-"], action: "slower", label: "Speak slower" },
  { keys: ["?", "/"], action: "help", label: "Hear these shortcuts" },
];

export interface KeyLike {
  key: string;
  /** KeyboardEvent.code — layout-independent; needed because Alt/Option changes `key` on macOS. */
  code?: string;
  ctrlKey?: boolean;
  altKey?: boolean;
  shiftKey?: boolean;
  metaKey?: boolean;
  /** Tag name of the focused element (e.g. "INPUT"). */
  targetTag?: string;
  targetEditable?: boolean;
}

const CODE_KEYS: Record<string, string> = { Slash: "?", Equal: "+", Minus: "-", NumpadAdd: "+", NumpadSubtract: "-" };

function keyFromCode(code: string | undefined): string | null {
  if (!code) return null;
  if (/^Key[A-Z]$/.test(code)) return code.slice(3).toLowerCase();
  return CODE_KEYS[code] ?? null;
}

export function resolveShortcut(e: KeyLike, scheme: ShortcutScheme = "alt-shift"): ShortcutAction | null {
  if (e.key === "Escape" && !e.ctrlKey && !e.altKey && !e.metaKey) return "stop";
  if (e.ctrlKey || e.metaKey) return null;
  let k: string | null;
  if (scheme === "alt-shift") {
    if (!e.altKey || !e.shiftKey) return null;
    k = keyFromCode(e.code) ?? (e.key.length === 1 ? e.key.toLowerCase() : null);
  } else {
    if (e.altKey) return null;
    const tag = (e.targetTag ?? "").toUpperCase();
    const typing = e.targetEditable || tag === "INPUT" || tag === "TEXTAREA" || tag === "SELECT";
    if (typing) return null;
    k = e.key.length === 1 ? e.key.toLowerCase() : e.key;
  }
  if (!k) return null;
  return SHORTCUTS.find((s) => s.keys.includes(k))?.action ?? null;
}

/** Visible label, e.g. "Alt+Shift+N" or "N". */
export function shortcutLabel(action: ShortcutAction, scheme: ShortcutScheme = "alt-shift"): string {
  const s = SHORTCUTS.find((x) => x.action === action);
  if (!s) return "";
  if (s.keys[0] === "Escape") return "Esc";
  const k = s.keys[0].toUpperCase();
  return scheme === "alt-shift" ? `Alt+Shift+${k}` : k;
}

/** Value for aria-keyshortcuts (ARIA syntax: "Alt+Shift+N", "Escape"). */
export function ariaShortcut(action: ShortcutAction, scheme: ShortcutScheme = "alt-shift"): string {
  const label = shortcutLabel(action, scheme);
  return label === "Esc" ? "Escape" : label;
}

export function shortcutHelpText(scheme: ShortcutScheme = "alt-shift"): string {
  const spoken = (a: ShortcutAction) =>
    shortcutLabel(a, scheme).replace("Esc", "Escape").replace("Alt+Shift+", "Alt Shift ").replace("?", "question mark");
  return (
    "Keyboard shortcuts. " +
    SHORTCUTS.map((s) => `${spoken(s.action)}: ${s.label}.`).join(" ") +
    " In the empty answer box, hold Space to talk."
  );
}
