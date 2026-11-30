// Lightweight voice-command intent parser. The student can drive the whole
// lesson hands-free: "repeat", "simplify", "quiz me", "stop", plus any free-form
// question. This is the start of the voice-command layer; it can later be
// replaced by the LLM for more natural phrasing.

export type Command =
  | { kind: "repeat" }
  | { kind: "simplify" }
  | { kind: "next" }
  | { kind: "stop" }
  | { kind: "quiz" }
  | { kind: "question"; text: string };

// Ordered so more specific intents win over generic ones (e.g. "explain again
// simply" matches "simplify", not "repeat").
const PATTERNS: [RegExp, Exclude<Command["kind"], "question">][] = [
  [/.*\b(simpler|simple|explain (again )?simply|in simple|easy( way)?)\b.*/i, "simplify"],
  [/.*\b(quiz|test me|ask me|questions?)\b.*/i, "quiz"],
  [/.*\b(stop|quiet|be quiet|shut up|hush)\b.*/i, "stop"],
  [/.*\b(next|continue|go on|move on)\b.*/i, "next"],
  [/.*\b(repeat|say again|again)\b.*/i, "repeat"],
];

export function parseCommand(transcript: string): Command {
  const t = transcript.trim();
  for (const [re, kind] of PATTERNS) {
    if (re.test(t)) return { kind };
  }
  return { kind: "question", text: t };
}
