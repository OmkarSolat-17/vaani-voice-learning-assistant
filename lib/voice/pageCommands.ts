import { matchCommand } from "@/lib/tutor/commands";
import { recommendNext, type LessonMeta, type ProgressLike } from "@/lib/learning/recommend";
import { dueCards, revisionInvite, type ReviewSource } from "@/lib/learning/revision";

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
  t
    .toLowerCase()
    .replace(/[^a-z0-9\s]/g, " ")
    .replace(/\s+/g, " ")
    .trim();

const STOP_WORDS = new Set(["and", "the", "a", "of", "understanding", "lesson", "topic", "chapter", "on", "about"]);

/** Stems for loose matching: "percent", "percentage", "percentages" -> "percent". */
function stem(w: string): string {
  return w.replace(/(?:ages|age|s)$/, "").replace(/(?:ions|ion)$/, "");
}

const keywords = (l: LessonMeta) =>
  new Set(
    norm(`${l.topic} ${l.id.replace(/^[a-z]+-/, "").replace(/-/g, " ")}`)
      .split(" ")
      .filter((w) => w && !STOP_WORDS.has(w))
      .map(stem),
  );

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
    const score = words.filter((w) => k.has(w)).length;
    if (score > bestScore) {
      best = l;
      bestScore = score;
    }
  }
  return best;
}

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
  if (/^(?:(?:go )?home|(?:go to )?(?:the )?home page|main page|go back home)$/.test(t)) return { kind: "home" };
  if (/^(?:(?:list|read|what are) (?:the |all )?(?:lessons|topics)|which lessons|what can i learn|lessons)$/.test(t))
    return { kind: "lessons" };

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

  const open = OPEN.exec(t);
  const topic = open ? open[1] : t;
  const lesson = matchLesson(topic, catalog);
  if (lesson) return { kind: "open", lessonId: lesson.id };
  if (open) return { kind: "openUnknown", text: open[1] };
  return { kind: "unknown", text: input };
}

/** "Lessons: 1, Fractions and Decimals. 2, Understanding Percentages. …" */
export function lessonsList(catalog: LessonMeta[]): string {
  if (catalog.length === 0) return "There are no lessons yet.";
  return `There are ${catalog.length} lessons. ${catalog.map((l, i) => `${i + 1}, ${l.topic}.`).join(" ")} Say open, and a lesson name.`;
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
  "You can say: continue, revision, open and a lesson name like open percentages, list lessons, maths lab, how am I doing, settings, home, where am I, louder, quieter, slower, or faster.";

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
    return `${catalog[pos].topic}, lesson ${pos + 1} of ${catalog.length}. ${next}`;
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
  if (pathname.startsWith("/lab"))
    return "Audio Maths Lab. Hear numbers, fractions and percentages as sound, and work through sums step by step. Say help to hear what you can do.";
  return "VaaNi.";
}
