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
  | "skip"
  | "back"
  | "where"
  | "readQuestion"
  | "spell"
  | "louder"
  | "quieter"
  | "more"
  | "basics"
  | "warmup"
  | "undo"
  | "inHindi"
  | "inGujarati"
  | "inEnglish"
  | "graph"
  | "worked";

export type Command = { kind: CommandKind } | { kind: "question"; text: string } | { kind: "answer"; text: string };

import { INDIC_QUESTION, matchIndicCommand } from "@/lib/i18n/commandPhrases";
import { normIndic } from "@/lib/i18n/indic";

// Polite fillers stripped before matching ("VaaNi, please repeat that").
const LEADING = /^(?:(?:hey|ok|okay|vaani|vani|please|so|um+|uh+|can you|could you|would you|will you|kindly)\s+)+/;
const TRAILING = /(?:\s+(?:please|vaani|vani|now|for me))+$/;

const PHRASES: [CommandKind, RegExp][] = [
  ["graph", /^(?:hear (?:the |this |that )?(?:graph|line|curve|lines|curves|bar chart|bar graph|bars|chart)(?: again)?|play (?:the |this )?(?:graph|line|curve|bar chart|bar graph|bars|chart)(?: again)?|listen to (?:the |this )?(?:graph|line|curve|bar chart|bars|chart)|graph sunao|graph sunaao|graph sambhlavo|chart sunao|chart sambhlavo)$/],
  ["worked", /^(?:(?:give |show |tell |read )?(?:me )?(?:the |a )?worked example(?: again)?|show me how(?: to solve it)?|solve an example(?: for me)?|(?:an |the )?example step by step|step by step example)$/],
  ["readQuestion", /^(?:(?:repeat|read|say) (?:the |that |this )?question(?: again)?|what (?:is|was) the question|question again)$/],
  ["repeat", /^(?:repeat(?: that| it| please)?|say (?:that|it) again|again|one more time|pardon|sorry what|what did you say)$/],
  ["back", /^(?:(?:go )?back|go back(?: one)?|previous(?: one| section| step)?|last section|before that)$/],
  ["where", /^(?:where am i|where are we|what (?:lesson|section|part) (?:is this|am i (?:on|in))|which (?:lesson|section) is this)$/],
  ["spell", /^(?:spell(?: it| that| the numbers?)?|say (?:it|that|the numbers?) slowly|digit by digit|read the numbers?(?: slowly)?)$/],
  ["louder", /^(?:louder|speak louder|volume up|i can't hear|i cannot hear|too quiet)$/],
  ["quieter", /^(?:quieter|softer|speak softly|volume down|too loud)$/],
  ["simplify", /^(?:simplify|simpler|make it simpler|explain (?:it |that )?(?:again )?(?:more )?simply|explain (?:it |that )?in (?:a )?simple(?:r)? (?:way|words)|i (?:do not|don't|didn't|did not) (?:understand|get it)|i am confused|i'm confused|confused|too hard)$/],
  ["example", /^(?:(?:give|tell|show) (?:me )?(?:an|another|one more) example|example|another example|for example|an example)$/],
  ["more", /^(?:another one|another question|one more question|more practice|more questions|(?:let me |i want to )?practi[cs]e(?: more| again)?|give me (?:another|more)(?: one| question| questions| practice)?|new question|try another)$/],
  ["undo", /^(?:undo(?: that| it| my answer| my last answer| last answer| the answer)?|take (?:that|it) back|that's not what i said|that is not what i said|i didn't say that|i did not say that|that was a mistake|cancel (?:my |that )?answer)$/],
  ["warmup", /^(?:warm ?up|warm-up|(?:do |start )?(?:the |a )?warm ?up(?: first)?|test me first|check what i (?:already )?know|what do i already know|skip what i (?:already )?know)$/],
  ["basics", /^(?:(?:go )?back to (?:the )?basics|basics|refresher|(?:give me |do )?a refresher|refresh (?:the )?basics|i (?:don't|do not) (?:get|understand) the basics|revise the basics|teach me the basics)$/],
  ["hint", /^(?:hint|(?:give|need) (?:me )?a hint|i need a hint|help me(?: with this)?|clue)$/],
  ["next", /^(?:next|continue|go on|move on|go ahead|next section|next one|okay next|carry on|done|ready)$/],
  ["pause", /^(?:pause|wait|hold on|one minute|one second)$/],
  ["resume", /^(?:resume|unpause|play|continue speaking|keep going)$/],
  ["stop", /^(?:stop|stop (?:talking|speaking|it)|quiet|be quiet|silence|shut up|hush|enough)$/],
  ["quiz", /^(?:quiz(?: me)?|test me|start (?:the )?quiz|take (?:the )?quiz|go to (?:the )?quiz)$/],
  ["help", /^(?:help|what can i say(?: now)?|what can i do(?: now)?|commands|what are the commands|options)$/],
  ["slower", /^(?:slower|speak slower|slow down|too fast|speak slowly)$/],
  ["faster", /^(?:faster|speak faster|speed up|too slow)$/],
  ["skip", /^(?:skip(?: (?:this|it|question|this question))?|i (?:do not|don't) know|don't know|no idea|pass)$/],
];

/** Commands still recognised while the student is answering a question. */
const WHILE_ANSWERING: ReadonlySet<CommandKind> = new Set([
  "repeat", "hint", "skip", "stop", "pause", "resume", "help", "slower", "faster", "example", "simplify",
  "back", "where", "readQuestion", "spell", "louder", "quieter", "basics", "warmup", "undo",
  "inHindi", "inGujarati", "inEnglish", "graph", "worked",
]);

export function cleanUtterance(transcript: string): string {
  // Letters and marks of any script survive: hi-IN / gu-IN recognisers return
  // Devanagari or Gujarati, and the old a-z filter erased every Hindi command.
  return normIndic(transcript.toLowerCase())
    .replace(/[^\p{L}\p{M}\p{N}'\s]/gu, " ")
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
  const t = cleanUtterance(raw);
  return QUESTION_START.test(t) || INDIC_QUESTION.test(t);
}

export function matchCommand(transcript: string): CommandKind | null {
  const t = cleanUtterance(transcript);
  if (!t || t.split(" ").length > 8) return null;
  for (const [kind, re] of PHRASES) if (re.test(t)) return kind;
  return matchIndicCommand(t);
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
  "You can say: next, go back, repeat, read the question, where am I, simplify, give me an example, worked example, hint, spell it, more practice, undo, back to basics, quiz me, pause, resume, stop, slower, faster, louder or quieter. In maths lessons with a graph or a bar chart, say hear the graph. You can also ask any question about the lesson. To just talk about the topic, say talk freely, and back to the lesson when you are done. For Hindi explanations say Hindi mein samjhao, for Gujarati say Gujarati ma samjavo, and English mein to switch back. Commands also work in Hindi and Gujarati, like aage, phir se bolo or samajh nahi aaya.";

const YES =
  /^(?:yes|yeah|yep|yup|correct|right|that's right|that is right|haan|ha|han|haa|ji|ji haan|sahi|theek hai|ok|okay|sure|confirm|हां|जी|जी हां|सही|सही है|ठीक है|हा|હા|હાં|બરાબર|સાચું|haa barabar)$/;
const NO =
  /^(?:no|nope|nah|wrong|not right|that's wrong|that is wrong|nahi|nahin|na|galat|incorrect|नहीं|नही|ना|गलत|ના|નહીં|નહિ|ખોટું|khotu)$/;

/** Answer to a yes/no confirmation ("I heard 2.5 — is that right?"). */
export function parseConfirmation(transcript: string): "yes" | "no" | null {
  const t = cleanUtterance(transcript);
  if (YES.test(t)) return "yes";
  if (NO.test(t)) return "no";
  return null;
}
