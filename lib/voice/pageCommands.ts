import { matchCommand } from "@/lib/tutor/commands";
import { normIndic } from "@/lib/i18n/indic";
import { termsToEnglish } from "@/lib/i18n/glossary";
import { recommendNext, type LessonMeta, type ProgressLike } from "@/lib/learning/recommend";
import { groupBySubject, lessonPosition } from "@/lib/lessons/subjects";
import { dueCards, revisionInvite, type ReviewSource } from "@/lib/learning/revision";
import { parseRewardsCommand, type RewardsCommand } from "@/lib/motivation/commands";

// Voice outside lessons: a blind student should be able to move around the
// whole app by speaking — "open percentages", "continue", "how am I doing",
// "settings" — without hunting for links with a screen reader.

export type PageCommand =
  | { kind: "open"; lessonId: string }
  | { kind: "openUnknown"; text: string }
  | { kind: "continue" }
  | { kind: "progress" }
  | { kind: "settings" }
  | { kind: "home" }
  | { kind: "lessons" }
  | { kind: "revise" }
  | { kind: "lab" }
  | { kind: "exam" }
  | { kind: "read" }
  | { kind: "demo" }
  | { kind: "teachers" }
  | { kind: "rewards"; which: RewardsCommand }
  | { kind: "where" }
  | { kind: "help" }
  | { kind: "stop" }
  | { kind: "repeat" }
  | { kind: "louder" }
  | { kind: "quieter" }
  | { kind: "slower" }
  | { kind: "faster" }
  | { kind: "unknown"; text: string };

const norm = (t: string) =>
  normIndic(t.toLowerCase())
    .replace(/[^\p{L}\p{M}\p{N}\s]/gu, " ")
    .replace(/\s+/g, " ")
    .trim();

const STOP_WORDS = new Set(["and", "the", "a", "of", "understanding", "lesson", "topic", "chapter", "on", "about"]);

/** Stems for loose matching: "percent", "percentage", "percentages" -> "percent". */
function stem(w: string): string {
  return w.replace(/(?:ages|age|s)$/, "").replace(/(?:ions|ion)$/, "");
}

const wordSet = (text: string) =>
  new Set(
    norm(text)
      .split(" ")
      .filter((w) => w && !STOP_WORDS.has(w))
      .map(stem),
  );
const keywords = (l: LessonMeta) => wordSet(`${l.topic} ${l.id.replace(/^[a-z]+-/, "").replace(/-/g, " ")}`);
/** Words from the lesson's idea titles ("circuits", "chatbots"): a weaker match than the topic. */
const ideaWords = (l: LessonMeta) => wordSet((l.concepts ?? []).map((c) => c.title).join(" "));

/** Best lesson for a spoken topic ("percentages", "profit and loss", "ratios"), or null. */
export function matchLesson(text: string, catalog: LessonMeta[]): LessonMeta | null {
  const words = norm(text)
    .split(" ")
    .filter((w) => w && !STOP_WORDS.has(w))
    .map(stem);
  if (words.length === 0) return null;
  let best: LessonMeta | null = null;
  let bestScore = 0;
  for (const l of catalog) {
    const k = keywords(l);
    const ideas = ideaWords(l);
    const score = words.reduce((n, w) => n + (k.has(w) ? 2 : ideas.has(w) ? 1 : 0), 0);
    if (score > bestScore) {
      best = l;
      bestScore = score;
    }
  }
  return best;
}

// Hindi and Gujarati put the verb last: "प्रतिशत खोलो", "percentage kholo", "ટકા ખોલો".
const OPEN_LAST =
  /^(.+?)\s+(?:kholo|khol do|sikhao|padhao|shuru karo|kholiye|kholo na|kholvo|sikhvado|kholi do|खोलो|खोल दो|सिखाओ|पढ़ाओ|पढाओ|शुरू करो|खोलिए|ખોલો|શીખવો|ભણાવો|શરૂ કરો)$/;

// Hindi / Gujarati navigation phrases.
const INDIC_NAV: [PageCommand["kind"], RegExp][] = [
  ["continue", /^(?:aage padho|padhai shuru karo|padhai jaari rakho|shuru karo|aagal bhaniye|आगे पढ़ो|आगे पढो|पढ़ाई शुरू करो|पढाई शुरू करो|पढ़ाई जारी रखो|शुरू करो|આગળ ભણીએ|ભણવાનું શરૂ કરો|શરૂ કરો)$/],
  ["progress", /^(?:meri pragati|main kaisa kar raha hoon|main kaisi kar rahi hoon|maari pragati|hu kevu karu chhu|मेरी प्रगति|प्रगति|मैं कैसा कर रहा हूं|मैं कैसी कर रही हूं|મારી પ્રગતિ|પ્રગતિ|હું કેવું કરું છું)$/],
  ["revise", /^(?:duharao|duhrao|revision karo|punravartan|दोहराओ|दोहराना|रिवीजन|रिवीज़न करो|रिवीजन करो|પુનરાવર્તન|રિવિઝન|રિવિઝન કરો)$/],
  ["home", /^(?:ghar|ghar jao|mukhya page|होम|घर|मुख्य पेज|होम पेज|હોમ|મુખ્ય પાનું|હોમ પેજ)$/],
  ["settings", /^(?:setting|settings kholo|सेटिंग|सेटिंग्स|सेटिंग खोलो|સેટિંગ|સેટિંગ્સ)$/],
  ["lessons", /^(?:kaun se paath hain|saare paath|paath suchi|kya padh sakte hain|कौन से पाठ हैं|सारे पाठ|पाठ सूची|कौन कौन से पाठ हैं|કયા પાઠ છે|બધા પાઠ|પાઠ સૂચિ)$/],
  ["exam", /^(?:pariksha|pariksha do|pariksha shuru karo|परीक्षा|परीक्षा दो|परीक्षा शुरू करो|પરીક્ષા|પરીક્ષા આપો)$/],
  ["read", /^(?:page padho|kitab padho|pustak padho|किताब पढ़ो|किताब पढो|पेज पढ़ो|पेज पढो|पन्ना पढ़ो|कैमरा खोलो|પાનું વાંચો|ચોપડી વાંચો|પુસ્તક વાંચો|કેમેરા ખોલો)$/],
  ["teachers", /^(?:shikshak|shikshakon ke liye|shikshako mate|शिक्षक|शिक्षकों के लिए|शिक्षक पेज|શિક્ષક|શિક્ષકો માટે)$/],
  ["lab", /^(?:ganit lab|maths lab kholo|गणित लैब|मैथ्स लैब|लैब खोलो|ગણિત લેબ|લેબ ખોલો)$/],
];

const OPEN = /^(?:please )?(?:open|start|begin|go to|take me to|learn|teach me|study|i want to (?:learn|study)|let s (?:learn|do|study))\s+(.+)$/;

export function parsePageCommand(input: string, catalog: LessonMeta[]): PageCommand {
  const t = norm(input).replace(/^(?:vaani|hey vaani|ok vaani)\s+/, "");
  if (!t) return { kind: "unknown", text: input };

  if (/^(?:continue|continue learning|resume|carry on|keep going|what next|what s next|what should i (?:do|learn|study) next|start learning)$/.test(t))
    return { kind: "continue" };
  if (/^(?:how am i doing|how did i do|my progress|(?:open |show |show me |go to )?(?:my )?progress(?: page)?|my report|my score)$/.test(t))
    return { kind: "progress" };
  if (/^(?:(?:open |go to |show )?settings|change settings)$/.test(t)) return { kind: "settings" };
  if (/^(?:revise|revision|(?:start |do |daily |my )?revision|revise (?:now|today)|quick revision)$/.test(t))
    return { kind: "revise" };
  if (/^(?:(?:open |go to |start )?(?:the )?(?:audio )?(?:maths? )?lab|(?:audio )?maths? lab|sound maths|play with numbers)$/.test(t))
    return { kind: "lab" };
  if (/^(?:(?:open |go to |start |take )?(?:an? |the |my )?(?:exam|mock test|test|practice paper|exam practice|practice exam|exam mode)(?: practice| mode)?)$/.test(t))
    return { kind: "exam" };
  if (/^(?:(?:go )?home|(?:go to )?(?:the )?home page|main page|go back home)$/.test(t)) return { kind: "home" };
  if (/^(?:(?:list|read|what are) (?:the |all )?(?:lessons|topics)|which lessons|what can i learn|lessons)$/.test(t))
    return { kind: "lessons" };
  if (/^(?:(?:open |start |use )?(?:the )?(?:camera|camera reader|page reader|reader)|(?:read|scan) (?:a |my |this |the )?(?:page|book|textbook|worksheet)(?: for me)?|read a page)$/.test(t))
    return { kind: "read" };
  if (/^(?:(?:play |open |start |show (?:me )?)?(?:the )?(?:judges? )?demo(?: mode)?|asha(?: s)? (?:demo|story)|(?:play )?asha)$/.test(t))
    return { kind: "demo" };

  if (/^(?:(?:open |go to |show )?(?:the )?(?:for teachers|teachers? (?:page|tools|section)|tools for teachers|for teachers and researchers))$/.test(t))
    return { kind: "teachers" };

  for (const [kind, re] of INDIC_NAV) if (re.test(t)) return { kind } as PageCommand;

  const rewards = parseRewardsCommand(t);
  if (rewards) return { kind: "rewards", which: rewards };

  const cmd = matchCommand(t);
  switch (cmd) {
    case "where":
    case "help":
    case "stop":
    case "repeat":
    case "louder":
    case "quieter":
    case "slower":
    case "faster":
      return { kind: cmd };
  }

  const open = OPEN.exec(t) ?? OPEN_LAST.exec(t);
  const topic = open ? open[1] : t;
  const lesson = matchLesson(topic, catalog) ?? matchLesson(termsToEnglish(topic), catalog);
  if (lesson) return { kind: "open", lessonId: lesson.id };
  if (open) return { kind: "openUnknown", text: open[1] };
  return { kind: "unknown", text: input };
}

/** "Lessons: 1, Fractions and Decimals. 2, Understanding Percentages. …" */
export function lessonsList(catalog: LessonMeta[]): string {
  if (catalog.length === 0) return "There are no lessons yet.";
  const groups = groupBySubject(catalog);
  const num = new Map(catalog.map((l, i) => [l.id, i + 1]));
  const item = (l: LessonMeta) => `${num.get(l.id)}, ${l.topic}.`;
  if (groups.length < 2) return `There are ${catalog.length} lessons. ${catalog.map(item).join(" ")} Say open, and a lesson name.`;
  const body = groups.map(([s, ls]) => `${s || "Other"}: ${ls.map(item).join(" ")}`).join(" ");
  return `There are ${catalog.length} lessons in ${groups.length} subjects. ${body} Say open, and a lesson name.`;
}

/** Spoken answer to "how am I doing?" — counts, what needs revision, and what next. */
export function progressSummary(catalog: LessonMeta[], rows: (ProgressLike & ReviewSource)[], nowIso?: string): string {
  const byId = new Map(rows.map((r) => [r.lessonId, r]));
  const totalConcepts = catalog.reduce((n, l) => n + l.concepts.length, 0);
  let mastered = 0;
  const weak: string[] = [];
  for (const l of catalog) {
    const p = byId.get(l.id);
    for (const c of l.concepts) {
      const st = p?.concepts[c.id]?.status;
      if (st === "mastered") mastered++;
      else if (st === "needs-revision") weak.push(`${c.title} in ${l.topic}`);
    }
  }
  const started = catalog.filter((l) => byId.has(l.id)).length;
  const finished = catalog.filter((l) => byId.get(l.id)?.completed).length;
  const rec = recommendNext(catalog, rows);
  const next = rec ? ` ${rec.reason} Say continue to go there.` : "";
  if (started === 0) return `You haven't started any lessons yet.${next}`;
  const parts = [
    `You have finished ${finished} of ${catalog.length} lessons and mastered ${mastered} of ${totalConcepts} ideas.`,
  ];
  if (weak.length) parts.push(`Needs revision: ${weak.slice(0, 3).join("; ")}.`);
  if (nowIso) {
    const due = dueCards(catalog, rows, nowIso).length;
    if (due) parts.push(`${revisionInvite(due)} Say revision to start.`);
  }
  return parts.join(" ") + next;
}

export const PAGE_HELP =
  "You can say: continue, revision, open and a lesson name like open percentages, list lessons, read a page, maths lab, demo, exam practice, how am I doing, my streak, my badges, weekly challenge, certificate, settings, home, where am I, louder, quieter, slower, or faster.";

/** Spoken orientation for non-lesson pages. */
/**
 * What VaaNi says when a page opens (and for "where am I"): the page, then
 * what matters right now, then what to do.
 */
export function arrivalText(
  pathname: string,
  catalog: LessonMeta[],
  rows: (ProgressLike & ReviewSource)[],
  nowIso: string,
): string {
  if (pathname === "/") {
    const rec = recommendNext(catalog, rows);
    const due = dueCards(catalog, rows, nowIso).length;
    return [
      "Home page.",
      rec ? `Suggested next: ${rec.reason}` : "",
      due ? revisionInvite(due) : "",
      due ? "Say continue, or revision." : "Say continue to start, or list lessons.",
    ]
      .filter(Boolean)
      .join(" ");
  }
  if (pathname.startsWith("/learn/")) {
    const id = pathname.split("/")[2];
    const pos = catalog.findIndex((l) => l.id === id);
    if (pos < 0) return pageOrientation(pathname);
    const row = rows.find((r) => r.lessonId === id);
    const next =
      row && !row.completed
        ? "You have started this lesson. The Continue button is next: press Tab, then Enter, to pick up where you left off."
        : "The Start lesson button is next: press Tab, then Enter.";
    return `${catalog[pos].topic}, ${lessonPosition(id, catalog)}. ${next}`;
  }
  if (pathname.startsWith("/progress")) return `Progress page. ${progressSummary(catalog, rows, nowIso)}`;
  if (pathname.startsWith("/revise")) {
    const due = dueCards(catalog, rows, nowIso).length;
    return `Daily revision page. ${revisionInvite(due)}${due ? " Press Tab to reach Start revision." : ""}`;
  }
  return pageOrientation(pathname);
}

export function pageOrientation(pathname: string): string {
  if (pathname === "/") return "Home page. Your next lesson is suggested at the top. Say continue to start it, or list lessons.";
  if (pathname.startsWith("/progress"))
    return "Progress page. It lists each lesson and how well you know each idea. Say how am I doing for a quick summary.";
  if (pathname.startsWith("/settings"))
    return "Settings page. Voice, speed, volume, screen-reader mode, sounds, shortcuts and display. Changes save on this device.";
  if (pathname.startsWith("/learn/")) return "Lesson page.";
  if (pathname.startsWith("/revise")) return "Daily revision page. A few quick questions on ideas that are due. One try each.";
  if (pathname.startsWith("/exam"))
    return "Exam practice page. Choose the lessons, the number of questions and the time, then press Start exam. Questions are read aloud, answers are read back, and there are no hints.";
  if (pathname.startsWith("/teachers"))
    return "For teachers and researchers. Asha's demo, the class view, lesson review and the pilot study tools, in one place. Students do not need this page.";
  if (pathname.startsWith("/teacher"))
    return "Teacher view. Open the progress files your students shared with you to see what the class needs to revise. Nothing is uploaded.";
  if (pathname.startsWith("/pilot"))
    return "Pilot study tools, for researchers. Turn an anonymised study log on or off for a participant code, and save it. Students do not need this page.";
  if (pathname.startsWith("/read"))
    return "Read a page. Press Take a photo of a page and hold the phone flat above the page. VaaNi reads it aloud, then you can ask for an explanation or ask questions about it. It needs the internet.";
  if (pathname.startsWith("/demo"))
    return "Demo page: Asha's three moments, about three minutes. Press Tab to reach Play all three moments. Press Escape to stop.";
  if (pathname.startsWith("/lab"))
    return "Audio Maths Lab. Hear numbers, fractions and percentages as sound, and work through sums step by step. Say help to hear what you can do.";
  return "VaaNi.";
}
