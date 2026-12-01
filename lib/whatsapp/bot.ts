import type { Lesson, Question } from "@/lib/lessons/types";
import { buildQuestion, templatesFor } from "@/lib/practice/generators";
import { evaluateAnswer } from "@/lib/quiz/evaluate";
import { keywords, offlineAnswer } from "@/lib/tutor/offline";
import { termsToEnglish } from "@/lib/i18n/glossary";
import { PHONE_TOPICS } from "@/lib/phone/ivr";

// WhatsApp tutor: a student sends a voice note or a text and gets a reply.
// - "practise percentages" (or 1–4): 5 generated questions, graded by the
//   same deterministic rules as the app, with a hint and a second try.
// - Any other question: answered only from the lesson text (offlineAnswer),
//   so it cannot make things up.
// Replies are plain text with no emoji, so TalkBack reads them cleanly.
// Pure: the webhook (lib/whatsapp/handler.ts) does transport and transcription.

export const WA_QUESTIONS = 5;

export interface WaSession {
  topic: number;
  seed: number;
  i: number;
  score: number;
  tries: number;
}

export interface WaInput {
  text: string;
  /** The text came from a voice note (shown back so a mishearing is visible). */
  fromVoice?: boolean;
}

export interface WaReply {
  text: string;
  session: WaSession | null;
}

type Lang = "en" | "hi";
const isHindi = (s: string) => /[\u0900-\u097F]/.test(s);

const W = {
  en: {
    welcome:
      "Namaste, I am VaaNi, your maths tutor. Send a voice note or a message.\n" +
      "To practise, send a number: 1 fractions and decimals, 2 percentages, 3 ratio and proportion, 4 profit, loss and discount, 5 rational numbers, 6 linear equations, 7 area and volume.\n" +
      "Or ask me a question, for example: what is a ratio?",
    heard: (t: string) => `I heard: "${t}".`,
    start: (topic: string) => `Practice: ${topic}. ${WA_QUESTIONS} questions. Reply with your answer. Send hint, skip or stop at any time.`,
    q: (n: number, p: string) => `Question ${n} of ${WA_QUESTIONS}: ${p}`,
    notQuite: "Not quite.",
    hint: "Hint:",
    again: "Try once more.",
    answer: (a: string) => `The answer is ${a}.`,
    done: (s: number) => `You got ${s} of ${WA_QUESTIONS} right. Send 1 to ${PHONE_TOPICS.length} to practise again, or ask me a question.`,
    stopped: (s: number, i: number) => `Stopped. You got ${s} of ${i} right. Send menu to see the topics.`,
    noVoice: "I could not understand that voice note. Please try again, speaking slowly, or type your message.",
    empty: "Send a voice note or a message. Send menu to see what I can do.",
  },
  hi: {
    welcome:
      "नमस्ते, मैं वाणी हूँ, आपकी गणित शिक्षक। वॉइस नोट या मैसेज भेजिए।\n" +
      "अभ्यास के लिए नंबर भेजिए: 1 भिन्न और दशमलव, 2 प्रतिशत, 3 अनुपात और समानुपात, 4 लाभ, हानि और छूट, 5 परिमेय संख्याएँ, 6 रैखिक समीकरण, 7 क्षेत्रफल और आयतन।\n" +
      "या कोई सवाल पूछिए, जैसे: अनुपात क्या है?",
    heard: (t: string) => `मैंने सुना: "${t}"।`,
    start: (topic: string) => `अभ्यास: ${topic}। ${WA_QUESTIONS} सवाल, अंग्रेज़ी में। जवाब भेजिए। कभी भी hint, skip या stop भेज सकते हैं।`,
    q: (n: number, p: string) => `सवाल ${n} / ${WA_QUESTIONS}: ${p}`,
    notQuite: "थोड़ा सा गलत।",
    hint: "संकेत:",
    again: "एक बार और कोशिश कीजिए।",
    answer: (a: string) => `सही जवाब है ${a}।`,
    done: (s: number) => `आपके ${WA_QUESTIONS} में से ${s} जवाब सही रहे। फिर से अभ्यास के लिए 1 से ${PHONE_TOPICS.length} भेजिए, या कोई सवाल पूछिए।`,
    stopped: (s: number, i: number) => `अभ्यास रोका गया। ${i} में से ${s} सही। विषय देखने के लिए menu भेजिए।`,
    noVoice: "मैं यह वॉइस नोट समझ नहीं पाई। धीरे बोलकर फिर से भेजिए, या लिखकर भेजिए।",
    empty: "वॉइस नोट या मैसेज भेजिए। मैं क्या कर सकती हूँ, यह देखने के लिए menu भेजिए।",
  },
};

export function practiceQuestion(topic: number, seed: number, i: number): Question {
  const all = templatesFor(PHONE_TOPICS[topic].lessonId);
  return buildQuestion(all[(seed + i) % all.length], (seed * 31 + i * 7919) % 2 ** 31);
}

const say = (a: string) => a.replace(/(\d+)\/(\d+)/g, "$1/$2 ($1 over $2)").replace(/(\d+):(\d+)/g, "$1:$2 ($1 to $2)");

function topicFrom(text: string): number {
  const t = text.trim();
  const byKey = PHONE_TOPICS.findIndex((x) => x.key === t);
  if (byKey >= 0) return byKey;
  const s = termsToEnglish(t.toLowerCase());
  if (!/\b(practi[cs]e|quiz|test|revise|revision|abhyas|questions?)\b|अभ्यास|प्रैक्टिस/.test(s)) return -1;
  return PHONE_TOPICS.findIndex((x) => x.words.some((w) => s.includes(w)));
}

/** The lesson that best matches a free question (by shared keywords). */
export function bestLesson(text: string, lessons: Lesson[]): Lesson {
  const q = new Set(keywords(termsToEnglish(text)));
  let best = lessons[0];
  let bestScore = -1;
  for (const l of lessons) {
    const words = keywords([l.topic, ...l.concepts.map((c) => c.title), ...l.sections.map((s) => s.title)].join(" "));
    const score = words.filter((w) => q.has(w)).length;
    if (score > bestScore) [best, bestScore] = [l, score];
  }
  return best;
}

const isDefinition = (t: string) => /\b(what is|what are|what's|meaning of|define|kya hai|kya hota)\b|क्या है|क्या होता|मतलब/i.test(t);

/** The concept a "what is …" question is about: its first section explains it. */
function bestConcept(text: string, lesson: Lesson): string | undefined {
  const q = new Set(keywords(termsToEnglish(text)));
  let best: string | undefined;
  let bestScore = 0;
  for (const c of lesson.concepts) {
    const score = keywords(c.title).filter((w) => q.has(w)).length;
    if (score > bestScore) [best, bestScore] = [c.id, score];
  }
  return best ?? lesson.concepts[0]?.id;
}

function ask(st: WaSession, lang: Lang, prefix: string[]): WaReply {
  const q = practiceQuestion(st.topic, st.seed, st.i);
  return { text: [...prefix, W[lang].q(st.i + 1, q.prompt)].join("\n"), session: st };
}

function advance(st: WaSession, lang: Lang, prefix: string[]): WaReply {
  const s2 = { ...st, i: st.i + 1, tries: 0 };
  if (s2.i >= WA_QUESTIONS) return { text: [...prefix, W[lang].done(s2.score)].join("\n"), session: null };
  return ask(s2, lang, prefix);
}

export function waReply(session: WaSession | null, input: WaInput, lessons: Lesson[], seed: number): WaReply {
  const raw = input.text.trim().slice(0, 500);
  const lang: Lang = isHindi(raw) ? "hi" : "en";
  const w = W[lang];
  const heard = input.fromVoice && raw ? [w.heard(raw)] : [];
  if (!raw) return { text: input.fromVoice ? w.noVoice : w.empty, session };
  const cmd = termsToEnglish(raw.toLowerCase()).replace(/[.!?।]+$/, "").trim();

  if (/^(hi|hello|namaste|नमस्ते|menu|help|start|मदद)$/.test(cmd)) return { text: [...heard, w.welcome].join("\n"), session: null };

  const topic = topicFrom(raw);
  if (topic >= 0) {
    const st: WaSession = { topic, seed: Math.abs(seed) % 2 ** 31, i: 0, score: 0, tries: 0 };
    return ask(st, lang, [...heard, w.start(PHONE_TOPICS[topic][lang])]);
  }

  if (session) {
    const q = practiceQuestion(session.topic, session.seed, session.i);
    if (/^(stop|quit|exit|बस|रुको)$/.test(cmd)) return { text: w.stopped(session.score, session.i), session: null };
    if (/^(hint|संकेत|help me)$/.test(cmd)) return { text: [...heard, `${w.hint} ${q.hints[0] ?? q.explanation}`].join("\n"), session };
    if (/^(skip|next|pass|अगला)$/.test(cmd)) return advance(session, lang, [w.answer(say(q.expected)), q.explanation]);
    if (/^(repeat|again|दोबारा)$/.test(cmd)) return ask(session, lang, []);
    const r = evaluateAnswer(q, raw);
    if (r.correct) return advance({ ...session, score: session.score + 1 }, lang, [...heard, r.feedback]);
    if (session.tries === 0) {
      const hint = q.hints[0] ? [`${w.hint} ${q.hints[0]}`] : [];
      return { text: [...heard, w.notQuite, ...hint, w.again].join("\n"), session: { ...session, tries: 1 } };
    }
    return advance(session, lang, [...heard, w.answer(say(q.expected)), q.explanation]);
  }

  // A free question, answered only from the lesson text.
  const lesson = bestLesson(raw, lessons);
  const concept = isDefinition(raw) ? bestConcept(raw, lesson) : undefined;
  const a = offlineAnswer(lesson, concept ? { mode: "simplify", conceptId: concept } : { mode: "ask", text: raw });
  return { text: [...heard, a.text, `(From the lesson: ${lesson.topic}.)`].join("\n"), session: null };
}
