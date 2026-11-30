// Voice-command intent parser. The student can drive the whole lesson
// hands-free. Commands must be SHORT, whole utterances ("repeat", "give me an
// example", "quiz me") — a command word inside a real question ("what is the
// next step?") is a question, not a command. The previous version matched
// keywords anywhere, so "I have a question" started the quiz and an answer
// containing "again" was treated as "repeat".

export type CommandKind =
  | "repeat"
  | "simplify"
  | "example"
  | "hint"
  | "next"
  | "pause"
  | "resume"
  | "stop"
  | "quiz"
  | "help"
  | "slower"
  | "faster"
  | "skip";

export type Command = { kind: CommandKind } | { kind: "question"; text: string } | { kind: "answer"; text: string };

// Polite fillers stripped before matching ("VaaNi, please repeat that").
const LEADING = /^(?:(?:hey|ok|okay|vaani|vani|please|so|um+|uh+|can you|could you|would you|will you|kindly)\s+)+/;
const TRAILING = /(?:\s+(?:please|vaani|vani|now|for me))+$/;

const PHRASES: [CommandKind, RegExp][] = [
  ["repeat", /^(?:repeat(?: that| it| please)?|say (?:that|it) again|again|one more time|pardon|sorry what|what did you say|repeat the question)$/],
  ["simplify", /^(?:simplify|simpler|make it simpler|explain (?:it |that )?(?:again )?(?:more )?simply|explain (?:it |that )?in (?:a )?simple(?:r)? (?:way|words)|i (?:do not|don't|didn't|did not) (?:understand|get it)|i am confused|i'm confused|confused|too hard)$/],
  ["example", /^(?:(?:give|tell|show) (?:me )?(?:an|another|one more) example|example|another example|for example|an example)$/],
  ["hint", /^(?:hint|(?:give|need) (?:me )?a hint|i need a hint|help me(?: with this)?|clue)$/],
  ["next", /^(?:next|continue|go on|move on|go ahead|next section|next one|okay next|carry on|done|ready)$/],
  ["pause", /^(?:pause|wait|hold on|one minute|one second)$/],
  ["resume", /^(?:resume|unpause|play|continue speaking|keep going)$/],
  ["stop", /^(?:stop|stop (?:talking|speaking|it)|quiet|be quiet|silence|shut up|hush|enough)$/],
  ["quiz", /^(?:quiz(?: me)?|test me|start (?:the )?quiz|take (?:the )?quiz|go to (?:the )?quiz)$/],
  ["help", /^(?:help|what can i say|commands|what are the commands|options)$/],
  ["slower", /^(?:slower|speak slower|slow down|too fast|speak slowly)$/],
  ["faster", /^(?:faster|speak faster|speed up|too slow)$/],
  ["skip", /^(?:skip(?: (?:this|it|question|this question))?|i (?:do not|don't) know|don't know|no idea|pass)$/],
];

/** Commands still recognised while the student is answering a question. */
const WHILE_ANSWERING: ReadonlySet<CommandKind> = new Set([
  "repeat", "hint", "skip", "stop", "pause", "resume", "help", "slower", "faster", "example", "simplify",
]);

export function cleanUtterance(transcript: string): string {
  return transcript
    .toLowerCase()
    .replace(/[^a-z0-9'\s]/g, " ")
    .replace(/\s+/g, " ")
    .trim()
    .replace(LEADING, "")
    .replace(TRAILING, "")
    .trim();
}

const QUESTION_START =
  /^(?:why|how|what (?:does|do|is the meaning|is meant|if)|what's the meaning|explain|tell me (?:why|how|about)|can you (?:explain|tell)|is it (?:true|always)|when do|where do|which is)\b/;

/** Is this utterance a question to the tutor (rather than an answer)? */
export function isLikelyQuestion(transcript: string): boolean {
  const raw = transcript.trim();
  if (raw.endsWith("?")) return true;
  return QUESTION_START.test(cleanUtterance(raw));
}

export function matchCommand(transcript: string): CommandKind | null {
  const t = cleanUtterance(transcript);
  if (!t || t.split(" ").length > 8) return null;
  for (const [kind, re] of PHRASES) if (re.test(t)) return kind;
  return null;
}

/**
 * @param ctx.answering true while a check / practice / quiz question is open:
 *   anything that is not an answering-safe command or a clear question is
 *   treated as the student's answer.
 */
export function parseCommand(transcript: string, ctx: { answering?: boolean } = {}): Command {
  const text = transcript.trim();
  const kind = matchCommand(text);
  if (ctx.answering) {
    if (kind === "next") return { kind: "skip" };
    if (kind && WHILE_ANSWERING.has(kind)) return { kind };
    if (isLikelyQuestion(text)) return { kind: "question", text };
    return { kind: "answer", text };
  }
  if (kind) return { kind };
  return { kind: "question", text };
}

export const COMMAND_HELP =
  "You can say: next, repeat, simplify, give me an example, hint, quiz me, pause, resume, stop, slower, or faster. You can also ask any question about the lesson. Or press question mark to hear the keyboard shortcuts.";
