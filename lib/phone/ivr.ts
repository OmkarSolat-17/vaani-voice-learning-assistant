import { z } from "zod";
import type { Question } from "@/lib/lessons/types";
import { buildQuestion, templatesFor } from "@/lib/practice/generators";
import { evaluateAnswer } from "@/lib/quiz/evaluate";
import { termsToEnglish } from "@/lib/i18n/glossary";

// "Missed call to learn": a practice call that works on any basic phone, with
// no smartphone and no data. The student picks a topic on the keypad, hears 5
// fresh questions and types each answer, graded by the same rules as the app.
//
// Pure functions: the Twilio webhook (lib/phone/twiml.ts) and the in-browser
// simulator (/phone) both drive this state machine. The whole call state
// travels in the webhook URL, so nothing about the caller is stored.

export const QUESTIONS_PER_CALL = 5;
export const MAX_SILENCE = 3;

export const PHONE_TOPICS = [
  { key: "1", lessonId: "math-fractions-decimals", en: "fractions and decimals", hi: "भिन्न और दशमलव", words: ["fraction", "decimal"] },
  { key: "2", lessonId: "math-percentages", en: "percentages", hi: "प्रतिशत", words: ["percent", "percentage"] },
  { key: "3", lessonId: "math-ratio-proportion", en: "ratio and proportion", hi: "अनुपात और समानुपात", words: ["ratio", "proportion"] },
  { key: "4", lessonId: "math-profit-loss-discount", en: "profit, loss and discount", hi: "लाभ, हानि और छूट", words: ["profit", "loss", "discount"] },
  { key: "5", lessonId: "math-rational-numbers", en: "rational numbers", hi: "परिमेय संख्याएँ", words: ["rational", "negative"] },
  { key: "6", lessonId: "math-linear-equations", en: "linear equations", hi: "रैखिक समीकरण", words: ["equation", "linear", "samikaran"] },
  { key: "7", lessonId: "math-mensuration", en: "area and volume", hi: "क्षेत्रफल और आयतन", words: ["area", "volume", "perimeter", "mensuration"] },
] as const;

export type PhoneLang = "en" | "hi";
export type VoiceLang = "en-IN" | "hi-IN";

export const CallStateSchema = z.object({
  v: z.literal(1),
  lang: z.enum(["en", "hi"]),
  step: z.enum(["menu", "question", "end"]),
  topic: z.number().int().min(0).max(PHONE_TOPICS.length - 1),
  seed: z.number().int().min(0).max(2 ** 31),
  i: z.number().int().min(0).max(QUESTIONS_PER_CALL),
  score: z.number().int().min(0).max(QUESTIONS_PER_CALL),
  tries: z.number().int().min(0).max(2),
  silent: z.number().int().min(0).max(MAX_SILENCE),
});
export type CallState = z.infer<typeof CallStateSchema>;

export interface Line {
  text: string;
  lang: VoiceLang;
}

export interface Turn {
  say: Line[];
  /** What to collect next: one key (menus) or an answer ending with hash. Null = hang up. */
  gather: "key" | "answer" | null;
  state: CallState;
}

export interface CallInput {
  /** Keys pressed, without the final hash. */
  digits?: string;
  /** What the phone company's recogniser heard, if speech input is on. */
  speech?: string;
  /** No input before the timeout. */
  silence?: boolean;
}

// ---------- words ----------

const T = {
  en: {
    welcome: "Namaste! This is VaaNi, the maths practice line.",
    menu: "For fractions and decimals, press 1. Percentages, press 2. Ratio and proportion, press 3. Profit, loss and discount, press 4. Rational numbers, press 5. Linear equations, press 6. Area and volume, press 7. For Hindi, press 9. To hear this again, press star.",
    notOnMenu: "That key is not on the menu.",
    howTo: `You will get ${QUESTIONS_PER_CALL} questions. Type your answer on the keypad, then press hash. For a decimal point, press star. For a fraction or a ratio, press star twice between the two numbers. Press hash on its own to hear the question again, or star and then hash for a hint.`,
    topic: (t: string) => `${t[0].toUpperCase()}${t.slice(1)}.`,
    question: (n: number) => `Question ${n} of ${QUESTIONS_PER_CALL}.`,
    youEntered: (a: string) => `You entered ${a}.`,
    tryAgain: "Try again: type your answer, then press hash.",
    notQuite: "Not quite.",
    hint: "Hint:",
    answerIs: (a: string) => `The answer is ${a}.`,
    score: (s: number) => `You got ${s} of ${QUESTIONS_PER_CALL} right.`,
    great: "Excellent work!",
    endMenu: "To practise again, press 1. For another topic, press 2. Or just hang up. Goodbye!",
    stillThere: "Are you still there?",
    goodbye: "Goodbye, and keep practising!",
    hindiOn: "",
  },
  hi: {
    welcome: "नमस्ते! यह वाणी है, गणित अभ्यास लाइन।",
    menu: "भिन्न और दशमलव के लिए 1 दबाइए। प्रतिशत के लिए 2। अनुपात और समानुपात के लिए 3। लाभ, हानि और छूट के लिए 4। परिमेय संख्याओं के लिए 5। रैखिक समीकरण के लिए 6। क्षेत्रफल और आयतन के लिए 7। For English, press 9. फिर से सुनने के लिए स्टार दबाइए।",
    notOnMenu: "यह बटन मेन्यू में नहीं है।",
    howTo: `आपसे ${QUESTIONS_PER_CALL} सवाल पूछे जाएँगे। सवाल अंग्रेज़ी में होंगे। जवाब कीपैड पर लिखिए, फिर हैश दबाइए। दशमलव के लिए स्टार दबाइए। भिन्न या अनुपात के लिए दोनों संख्याओं के बीच दो बार स्टार दबाइए। सवाल फिर से सुनने के लिए सिर्फ़ हैश दबाइए, संकेत के लिए स्टार और फिर हैश।`,
    topic: (t: string) => `${t}।`,
    question: (n: number) => `सवाल ${n}, ${QUESTIONS_PER_CALL} में से।`,
    youEntered: (a: string) => `आपने लिखा ${a}।`,
    tryAgain: "फिर से कोशिश कीजिए: जवाब लिखिए, फिर हैश दबाइए।",
    notQuite: "थोड़ा सा गलत।",
    hint: "संकेत:",
    answerIs: (a: string) => `सही जवाब है ${a}।`,
    score: (s: number) => `आपके ${QUESTIONS_PER_CALL} में से ${s} जवाब सही रहे।`,
    great: "बहुत बढ़िया!",
    endMenu: "फिर से अभ्यास के लिए 1 दबाइए। दूसरे विषय के लिए 2। या फ़ोन रख दीजिए। नमस्ते!",
    stillThere: "क्या आप अभी भी लाइन पर हैं?",
    goodbye: "नमस्ते, अभ्यास करते रहिए!",
    hindiOn: "हिंदी चुनी गई।",
  },
};

const voice = (lang: PhoneLang): VoiceLang => (lang === "hi" ? "hi-IN" : "en-IN");
const line = (st: CallState, text: string): Line => ({ text, lang: voice(st.lang) });
const en = (text: string): Line => ({ text, lang: "en-IN" });

// ---------- questions ----------

/** Answers that can be typed on a keypad: a number, a fraction or a ratio. */
export function keypadFriendly(q: Question): boolean {
  return /^-?\d+(?:\.\d+)?$|^\d+[/:]\d+$/.test(q.expected.trim());
}

/** Question i of a call. Same topic, seed and i -> same question. */
export function callQuestion(topic: number, seed: number, i: number): Question {
  const all = templatesFor(PHONE_TOPICS[topic].lessonId);
  for (let k = 0; k < all.length * 3; k++) {
    const t = all[(seed + i + k) % all.length];
    const q = buildQuestion(t, (seed * 31 + i * 7919 + k * 104729) % 2 ** 31);
    if (keypadFriendly(q)) return q;
  }
  throw new Error(`No keypad question for topic ${topic}`);
}

/** Keys to an answer: star = decimal point, two stars = "over" (fraction) or "to" (ratio). */
export function keypadToAnswer(digits: string, q: Question): string {
  const sep = q.expected.includes(":") ? ":" : "/";
  return digits.replace(/\*\*/g, sep).replace(/\*/g, ".").replace(/#/g, "");
}

/** How an answer is said aloud: "3 over 4", "2 to 3", never symbols. */
export function spoken(answer: string): string {
  return answer
    .replace(/(\d+)\/(\d+)/g, "$1 over $2")
    .replace(/(\d+):(\d+)/g, "$1 to $2")
    .replace(/(\d)\.(\d)/g, "$1 point $2");
}

// ---------- the call ----------

export function startCall(seed: number, lang: PhoneLang = "en"): Turn {
  const state: CallState = { v: 1, lang, step: "menu", topic: 0, seed: Math.abs(seed) % 2 ** 31, i: 0, score: 0, tries: 0, silent: 0 };
  return { say: [line(state, T[lang].welcome), line(state, T[lang].menu)], gather: "key", state };
}

function askQuestion(st: CallState, prefix: Line[] = []): Turn {
  const q = callQuestion(st.topic, st.seed, st.i);
  return {
    say: [...prefix, line(st, T[st.lang].question(st.i + 1)), en(q.prompt)],
    gather: "answer",
    state: st,
  };
}

function finish(st: CallState, prefix: Line[]): Turn {
  const t = T[st.lang];
  const state: CallState = { ...st, step: "end", tries: 0 };
  const say = [...prefix, line(state, t.score(st.score))];
  if (st.score >= QUESTIONS_PER_CALL - 1) say.push(line(state, t.great));
  say.push(line(state, t.endMenu));
  return { say, gather: "key", state };
}

function next(st: CallState, prefix: Line[]): Turn {
  const state: CallState = { ...st, i: st.i + 1, tries: 0 };
  return state.i >= QUESTIONS_PER_CALL ? finish(state, prefix) : askQuestion(state, prefix);
}

function menuChoice(speech: string): string | undefined {
  const s = termsToEnglish(speech.toLowerCase());
  return PHONE_TOPICS.find((t) => t.words.some((w) => s.includes(w)))?.key;
}

/** One turn of the call: what the caller did -> what VaaNi says and collects next. */
export function callTurn(prev: CallState, input: CallInput): Turn {
  const t = T[prev.lang];
  if (input.silence) {
    const st = { ...prev, silent: prev.silent + 1 };
    if (st.silent >= MAX_SILENCE) return { say: [line(st, t.goodbye)], gather: null, state: st };
    if (st.step === "question") return askQuestion(st, [line(st, t.stillThere)]);
    return { say: [line(st, t.stillThere), line(st, st.step === "menu" ? t.menu : t.endMenu)], gather: "key", state: st };
  }
  const st: CallState = { ...prev, silent: 0 };
  const digits = (input.digits ?? "").replace(/#/g, "");
  const speech = (input.speech ?? "").trim();

  if (st.step === "menu") {
    const key = digits.slice(0, 1) || (speech ? menuChoice(speech) : undefined);
    if (key === "9") {
      const lang: PhoneLang = st.lang === "en" ? "hi" : "en";
      const s2 = { ...st, lang };
      return { say: [line(s2, T[lang].hindiOn), line(s2, T[lang].menu)].filter((l) => l.text), gather: "key", state: s2 };
    }
    const topic = PHONE_TOPICS.findIndex((x) => x.key === key);
    if (topic < 0) {
      const say = key === "*" || !key ? [line(st, t.menu)] : [line(st, t.notOnMenu), line(st, t.menu)];
      return { say, gather: "key", state: st };
    }
    const s2: CallState = { ...st, step: "question", topic, i: 0, score: 0, tries: 0 };
    return askQuestion(s2, [line(s2, t.topic(PHONE_TOPICS[topic][st.lang])), line(s2, t.howTo)]);
  }

  if (st.step === "end") {
    const key = digits.slice(0, 1) || (/\b(again|phir|dobara)\b/i.test(speech) ? "1" : "");
    if (key === "1") return askQuestion({ ...st, step: "question", seed: (st.seed + 7919) % 2 ** 31, i: 0, score: 0, tries: 0 });
    if (key === "2") return { say: [line(st, t.menu)], gather: "key", state: { ...st, step: "menu" } };
    return { say: [line(st, t.goodbye)], gather: null, state: st };
  }

  // A question: hash alone repeats it, star-hash gives a hint.
  const q = callQuestion(st.topic, st.seed, st.i);
  const wantsRepeat = (!digits && !speech) || /^(repeat|again|phir se|dobara)/i.test(speech);
  if (wantsRepeat) return askQuestion(st);
  if (digits === "*" || /^(hint|sanket|संकेत)/i.test(speech)) {
    return {
      say: [line(st, t.hint), en(q.hints[0] ?? "Think about what you learned in the lesson."), line(st, t.tryAgain)],
      gather: "answer",
      state: st,
    };
  }
  const answer = digits ? keypadToAnswer(digits, q) : speech;
  const r = evaluateAnswer(q, answer);
  const heard = digits ? [line(st, t.youEntered(spoken(answer)))] : [];
  if (r.correct) return next({ ...st, score: st.score + 1 }, [...heard, en(r.feedback)]);
  if (st.tries === 0) {
    const help = q.hints[0] ? [line(st, t.hint), en(q.hints[0])] : [];
    return { say: [...heard, line(st, t.notQuite), ...help, line(st, t.tryAgain)], gather: "answer", state: { ...st, tries: 1 } };
  }
  return next(st, [...heard, line(st, t.answerIs(spoken(q.expected))), en(q.explanation)]);
}
