// Motivation: a daily streak, sound badges, spoken certificates and a weekly
// challenge. Everything here is pure (dates are passed in as "YYYY-MM-DD" in the
// student's own time zone), so it is easy to test. The log lives only on this
// device (see store.ts); nothing is sent anywhere.

export type BadgeId =
  | "first-answer"
  | "first-lesson"
  | "full-marks"
  | "idea-master"
  | "streak-3"
  | "streak-7"
  | "answers-100"
  | "explorer"
  | "challenge-1"
  | "challenge-4";

export interface LessonDone {
  id: string;
  topic: string;
  subject: string;
  day: string;
  correct: number;
  total: number;
}

export interface RewardsLog {
  v: 1;
  /** Answers given per day ("2026-11-30": 12). Only the last 120 days are kept. */
  answers: Record<string, number>;
  /** Correct answers per day. */
  correct: Record<string, number>;
  /** Longest run of days, kept even when old days are trimmed. */
  best: number;
  lessons: LessonDone[];
  badges: { id: BadgeId; day: string }[];
  /** Mondays ("YYYY-MM-DD") of weeks whose challenge was completed. */
  challenges: string[];
  /** Optional name printed on certificates. Never leaves the device. */
  name: string;
}

export const EMPTY_LOG: RewardsLog = { v: 1, answers: {}, correct: {}, best: 0, lessons: [], badges: [], challenges: [], name: "" };

// ---------- Dates ----------

const DAY_MS = 86_400_000;
const toMs = (day: string) => Date.parse(`${day}T00:00:00Z`);
const fromMs = (ms: number) => new Date(ms).toISOString().slice(0, 10);
export const addDays = (day: string, n: number) => fromMs(toMs(day) + n * DAY_MS);

/** Today's date where the student is, as YYYY-MM-DD (not UTC). */
export function localDay(d: Date = new Date()): string {
  return new Date(d.getTime() - d.getTimezoneOffset() * 60_000).toISOString().slice(0, 10);
}

/** The Monday that starts the week containing `day`. */
export function weekStart(day: string): string {
  const dow = (new Date(toMs(day)).getUTCDay() + 6) % 7; // Monday = 0
  return addDays(day, -dow);
}

// ---------- Streak ----------

const activeDays = (log: RewardsLog) =>
  Object.keys(log.answers)
    .filter((d) => log.answers[d] > 0)
    .sort();

/** Longest run of consecutive active days in the log. */
function longestRun(days: string[]): number {
  let best = 0;
  let run = 0;
  let prev = "";
  for (const d of days) {
    run = prev && addDays(prev, 1) === d ? run + 1 : 1;
    best = Math.max(best, run);
    prev = d;
  }
  return best;
}

export interface Streak {
  /** Days in a row, ending today or yesterday. 0 when the run was broken. */
  current: number;
  best: number;
  /** True when the student has practised today. */
  today: boolean;
}

export function streakOf(log: RewardsLog, today: string): Streak {
  const days = new Set(activeDays(log));
  const practisedToday = days.has(today);
  let current = 0;
  let d = practisedToday ? today : addDays(today, -1);
  while (days.has(d)) {
    current++;
    d = addDays(d, -1);
  }
  return { current, best: Math.max(log.best, longestRun([...days].sort())), today: practisedToday };
}

// ---------- Weekly challenge ----------

export interface Challenge {
  id: string;
  text: string;
  goal: number;
  unit: string;
  progress: (log: RewardsLog, week: string) => number;
}

const inWeek = (day: string, week: string) => day >= week && day <= addDays(week, 6);
const sumWeek = (m: Record<string, number>, week: string) =>
  Object.entries(m).reduce((n, [d, v]) => n + (inWeek(d, week) ? v : 0), 0);

export const CHALLENGES: Challenge[] = [
  { id: "answers-20", text: "Answer 20 questions this week.", goal: 20, unit: "answers", progress: (l, w) => sumWeek(l.answers, w) },
  { id: "days-3", text: "Practise on 3 different days this week.", goal: 3, unit: "days", progress: (l, w) => activeDays(l).filter((d) => inWeek(d, w)).length },
  { id: "lesson-1", text: "Finish one lesson this week.", goal: 1, unit: "lessons", progress: (l, w) => l.lessons.filter((x) => inWeek(x.day, w)).length },
  { id: "correct-15", text: "Get 15 answers right this week.", goal: 15, unit: "right answers", progress: (l, w) => sumWeek(l.correct, w) },
  { id: "days-4", text: "Practise on 4 different days this week.", goal: 4, unit: "days", progress: (l, w) => activeDays(l).filter((d) => inWeek(d, w)).length },
  { id: "subjects-2", text: "Finish lessons in 2 different subjects this week.", goal: 2, unit: "subjects", progress: (l, w) => new Set(l.lessons.filter((x) => inWeek(x.day, w)).map((x) => x.subject)).size },
];

/** The same challenge for everyone in a given week, changing every Monday. */
export function challengeFor(day: string): Challenge {
  const week = weekStart(day);
  const index = Math.floor(toMs(week) / (7 * DAY_MS));
  return CHALLENGES[((index % CHALLENGES.length) + CHALLENGES.length) % CHALLENGES.length];
}

export interface ChallengeStatus {
  challenge: Challenge;
  week: string;
  done: number;
  goal: number;
  complete: boolean;
  daysLeft: number;
}

export function challengeStatus(log: RewardsLog, today: string): ChallengeStatus {
  const challenge = challengeFor(today);
  const week = weekStart(today);
  const done = Math.min(challenge.goal, challenge.progress(log, week));
  return { challenge, week, done, goal: challenge.goal, complete: done >= challenge.goal, daysLeft: 6 - Math.round((toMs(today) - toMs(week)) / DAY_MS) };
}

// ---------- Badges ----------

type Note = [freq: number, startMs: number, durMs: number];

export interface Badge {
  id: BadgeId;
  name: string;
  how: string;
  /** Its own short tune, so the badge can be recognised by ear. */
  tune: Note[];
}

// Each tune has a different shape (rising, falling, repeated, leaping) so they
// are easy to tell apart without looking. Kept under one second.
export const BADGES: Badge[] = [
  { id: "first-answer", name: "First Step", how: "Get your first answer right.", tune: [[523, 0, 120], [659, 130, 200]] },
  { id: "first-lesson", name: "Lesson Finisher", how: "Finish a whole lesson.", tune: [[392, 0, 110], [523, 120, 110], [659, 240, 110], [784, 360, 260]] },
  { id: "full-marks", name: "Full Marks", how: "Get every quiz question right in a lesson.", tune: [[784, 0, 90], [784, 110, 90], [1047, 220, 320]] },
  { id: "idea-master", name: "Idea Master", how: "Master every idea in a lesson.", tune: [[523, 0, 100], [784, 110, 100], [659, 220, 100], [1047, 330, 280]] },
  { id: "streak-3", name: "Three in a Row", how: "Practise on 3 days in a row.", tune: [[659, 0, 100], [659, 150, 100], [659, 300, 220]] },
  { id: "streak-7", name: "Week Streak", how: "Practise on 7 days in a row.", tune: [[440, 0, 90], [554, 100, 90], [659, 200, 90], [880, 300, 90], [1109, 400, 300]] },
  { id: "answers-100", name: "Hundred Answers", how: "Answer 100 questions.", tune: [[1047, 0, 100], [880, 110, 100], [784, 220, 100], [1047, 330, 260]] },
  { id: "explorer", name: "Explorer", how: "Finish a lesson in each of the 3 subjects.", tune: [[392, 0, 140], [587, 160, 140], [784, 320, 300]] },
  { id: "challenge-1", name: "Challenge Champion", how: "Complete a weekly challenge.", tune: [[523, 0, 80], [659, 90, 80], [523, 180, 80], [784, 270, 300]] },
  { id: "challenge-4", name: "Four Challenges", how: "Complete 4 weekly challenges.", tune: [[587, 0, 80], [740, 90, 80], [880, 180, 80], [1175, 270, 80], [880, 360, 300]] },
];

export const badgeById = (id: BadgeId) => BADGES.find((b) => b.id === id)!;

const totalOf = (m: Record<string, number>) => Object.values(m).reduce((a, b) => a + b, 0);

/** Badges whose rule is met by the log (earned or not). */
function earnedBy(log: RewardsLog, today: string, extra: { allIdeasMastered?: boolean; subjects?: number }): BadgeId[] {
  const s = streakOf(log, today);
  const ids: BadgeId[] = [];
  if (totalOf(log.correct) >= 1) ids.push("first-answer");
  if (log.lessons.length >= 1) ids.push("first-lesson");
  if (log.lessons.some((l) => l.total > 0 && l.correct === l.total)) ids.push("full-marks");
  if (extra.allIdeasMastered) ids.push("idea-master");
  if (s.best >= 3) ids.push("streak-3");
  if (s.best >= 7) ids.push("streak-7");
  if (totalOf(log.answers) >= 100) ids.push("answers-100");
  if (new Set(log.lessons.map((l) => l.subject)).size >= (extra.subjects ?? 3)) ids.push("explorer");
  if (log.challenges.length >= 1) ids.push("challenge-1");
  if (log.challenges.length >= 4) ids.push("challenge-4");
  return ids;
}

/** Adds newly earned badges and a completed challenge. Returns the new log and what is new. */
function settle(
  log: RewardsLog,
  today: string,
  extra: { allIdeasMastered?: boolean } = {},
): { log: RewardsLog; newBadges: Badge[]; challengeDone: boolean } {
  let next = log;
  const st = challengeStatus(next, today);
  const challengeDone = st.complete && !next.challenges.includes(st.week);
  if (challengeDone) next = { ...next, challenges: [...next.challenges, st.week] };
  const have = new Set(next.badges.map((b) => b.id));
  const fresh = earnedBy(next, today, extra).filter((id) => !have.has(id));
  if (fresh.length) next = { ...next, badges: [...next.badges, ...fresh.map((id) => ({ id, day: today }))] };
  const best = Math.max(next.best, streakOf(next, today).best);
  if (best !== next.best) next = { ...next, best };
  return { log: next, newBadges: fresh.map(badgeById), challengeDone };
}

const trim = (m: Record<string, number>, today: string) =>
  Object.fromEntries(Object.entries(m).filter(([d]) => d > addDays(today, -120)));

export interface RewardEvent {
  log: RewardsLog;
  newBadges: Badge[];
  challengeDone: boolean;
  /** Streak reached a new day today (first answer of the day). */
  streakGrew: boolean;
  streak: Streak;
}

export function recordAnswer(log: RewardsLog, today: string, correct: boolean): RewardEvent {
  const first = !(log.answers[today] > 0);
  let next: RewardsLog = {
    ...log,
    answers: trim({ ...log.answers, [today]: (log.answers[today] ?? 0) + 1 }, today),
    correct: trim(correct ? { ...log.correct, [today]: (log.correct[today] ?? 0) + 1 } : log.correct, today),
  };
  const r = settle(next, today);
  next = r.log;
  return { ...r, log: next, streakGrew: first, streak: streakOf(next, today) };
}

export function recordLesson(
  log: RewardsLog,
  today: string,
  done: Omit<LessonDone, "day">,
  extra: { allIdeasMastered: boolean },
): RewardEvent {
  const next: RewardsLog = { ...log, lessons: [...log.lessons, { ...done, day: today }].slice(-200) };
  const r = settle(next, today, extra);
  return { ...r, streakGrew: false, streak: streakOf(r.log, today) };
}

// ---------- What VaaNi says ----------

const days = (n: number) => (n === 1 ? "1 day" : `${n} days`);

export function streakText(s: Streak): string {
  if (s.current === 0)
    return s.best > 0
      ? `Your streak starts again when you practise today. Your best so far is ${days(s.best)} in a row.`
      : "Practise today to start a streak.";
  const now = s.today ? `You have practised ${days(s.current)} in a row.` : `You have a ${s.current} day streak. Practise today to keep it going.`;
  return s.best > s.current ? `${now} Your best is ${days(s.best)}.` : now;
}

export function challengeText(c: ChallengeStatus): string {
  if (c.complete) return `This week's challenge is done: ${c.challenge.text.replace(/\.$/, "")}. Well done!`;
  const left = c.daysLeft === 0 ? "Today is the last day." : `${days(c.daysLeft)} left.`;
  return `This week's challenge: ${c.challenge.text} You have ${c.done} of ${c.goal} ${c.challenge.unit}. ${left}`;
}

export function badgesText(log: RewardsLog): string {
  if (!log.badges.length) return `No badges yet. There are ${BADGES.length} to earn. Get your first answer right to earn First Step.`;
  const names = log.badges.map((b) => badgeById(b.id).name);
  return `You have ${log.badges.length} of ${BADGES.length} badges: ${names.join(", ")}.`;
}

/** Said after an answer or a lesson: new badges, a finished challenge, a streak milestone. */
export function celebrationText(e: RewardEvent): string {
  const parts: string[] = [];
  for (const b of e.newBadges) parts.push(`New badge: ${b.name}! ${b.how.replace(/\.$/, "")}: done.`);
  if (e.challengeDone) parts.push("You completed this week's challenge!");
  if (e.streakGrew && e.streak.current >= 2) parts.push(`That's ${days(e.streak.current)} in a row.`);
  return parts.join(" ");
}

export function summaryText(log: RewardsLog, today: string): string {
  return [streakText(streakOf(log, today)), challengeText(challengeStatus(log, today)), badgesText(log)].join(" ");
}

// ---------- Certificates ----------

export type CertLang = "en" | "hi" | "gu";

function spokenDate(day: string, lang: CertLang): string {
  const locale = { en: "en-IN", hi: "hi-IN", gu: "gu-IN" }[lang];
  return new Date(toMs(day)).toLocaleDateString(locale, { day: "numeric", month: "long", year: "numeric", timeZone: "UTC" });
}

/** The words on a certificate, written to be read aloud. */
export function certificateText(l: LessonDone, name: string, lang: CertLang = "en"): { title: string; body: string } {
  const who = name.trim();
  const date = spokenDate(l.day, lang);
  if (lang === "hi")
    return {
      title: "पूरा करने का प्रमाणपत्र",
      body: `${who ? `${who} ने` : "इस विद्यार्थी ने"} VaaNi पर ${l.topic} पाठ ${date} को पूरा किया, और क्विज़ में ${l.total} में से ${l.correct} जवाब सही दिए। शाबाश!`,
    };
  if (lang === "gu")
    return {
      title: "પૂર્ણ કર્યાનું પ્રમાણપત્ર",
      body: `${who ? `${who} એ` : "આ વિદ્યાર્થીએ"} VaaNi પર ${l.topic} પાઠ ${date} ના રોજ પૂરો કર્યો, અને ક્વિઝમાં ${l.total} માંથી ${l.correct} જવાબ સાચા આપ્યા. શાબાશ!`,
    };
  return {
    title: "Certificate of completion",
    body: `This certifies that ${who || "this student"} completed the lesson ${l.topic} on VaaNi on ${date}, and answered ${l.correct} of ${l.total} quiz questions correctly. Well done!`,
  };
}

const esc = (s: string) => s.replace(/[&<>"]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" })[c]!);

/** A small, accessible HTML file: real headings, large text, high contrast, prints on one page. */
export function certificateHtml(l: LessonDone, name: string, lang: CertLang = "en"): string {
  const { title, body } = certificateText(l, name, lang);
  const htmlLang = { en: "en-IN", hi: "hi-IN", gu: "gu-IN" }[lang];
  return `<!doctype html>
<html lang="${htmlLang}"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1">
<title>${esc(title)} — ${esc(l.topic)}</title>
<style>body{font-family:system-ui,sans-serif;background:#fff;color:#111;margin:0;padding:2rem;line-height:1.6}
main{max-width:42rem;margin:auto;border:6px double #1a237e;border-radius:1rem;padding:2rem;text-align:center}
h1{font-size:2rem;margin:0 0 1rem}p{font-size:1.4rem}.small{font-size:1rem;color:#333}</style></head>
<body><main><h1>${esc(title)}</h1><p>${esc(body)}</p>
<p class="small">VaaNi, a voice-first learning companion. Lessons are drafts checked by the VaaNi team; a teacher has not reviewed them yet. This certificate is for encouragement and is not an official qualification.</p>
</main></body></html>
`;
}

// ---------- Reading a stored log safely ----------

const isDay = (d: unknown): d is string => typeof d === "string" && /^\d{4}-\d{2}-\d{2}$/.test(d);
const counts = (m: unknown): Record<string, number> =>
  m && typeof m === "object"
    ? (Object.fromEntries(
        Object.entries(m as Record<string, unknown>).filter(([d, n]) => isDay(d) && typeof n === "number" && n >= 0),
      ) as Record<string, number>)
    : {};

/** Never throws: anything unexpected becomes an empty log. */
export function parseLog(raw: unknown): RewardsLog {
  if (!raw || typeof raw !== "object") return EMPTY_LOG;
  const r = raw as Partial<RewardsLog>;
  const ids = new Set(BADGES.map((b) => b.id));
  return {
    v: 1,
    answers: counts(r.answers),
    correct: counts(r.correct),
    best: typeof r.best === "number" && r.best >= 0 ? r.best : 0,
    lessons: Array.isArray(r.lessons)
      ? r.lessons.filter((l): l is LessonDone => !!l && typeof l.id === "string" && typeof l.topic === "string" && isDay(l.day) && typeof l.correct === "number" && typeof l.total === "number").map((l) => ({ ...l, subject: typeof l.subject === "string" ? l.subject : "" }))
      : [],
    badges: Array.isArray(r.badges) ? r.badges.filter((b) => !!b && ids.has(b.id) && isDay(b.day)) : [],
    challenges: Array.isArray(r.challenges) ? r.challenges.filter(isDay) : [],
    name: typeof r.name === "string" ? r.name.slice(0, 60) : "",
  };
}

// ---------- Answers to spoken rewards questions ----------

export const certLangOf = (lang: string): CertLang => (lang.startsWith("hi") ? "hi" : lang.startsWith("gu") ? "gu" : "en");

/** The certificate for a lesson (its latest completion), or the latest of all. */
export function latestCompletion(log: RewardsLog, lessonId?: string): LessonDone | null {
  for (let i = log.lessons.length - 1; i >= 0; i--) if (!lessonId || log.lessons[i].id === lessonId) return log.lessons[i];
  return null;
}

/** One completion per lesson (the best score, latest on a tie), newest first. */
export function certificates(log: RewardsLog): LessonDone[] {
  const best = new Map<string, LessonDone>();
  for (const l of log.lessons) {
    const b = best.get(l.id);
    if (!b || l.correct / Math.max(1, l.total) >= b.correct / Math.max(1, b.total)) best.set(l.id, l);
  }
  return [...best.values()].sort((a, b) => (a.day < b.day ? 1 : a.day > b.day ? -1 : 0));
}

export function rewardsReply(
  kind: "streak" | "badges" | "challenge" | "certificate" | "rewards",
  log: RewardsLog,
  today: string,
  opts: { lessonId?: string; lang?: string; where?: "lesson" | "page" } = {},
): string {
  switch (kind) {
    case "streak":
      return streakText(streakOf(log, today));
    case "badges":
      return badgesText(log);
    case "challenge":
      return challengeText(challengeStatus(log, today));
    case "rewards":
      return summaryText(log, today);
    case "certificate": {
      const done = latestCompletion(log, opts.lessonId) ?? (opts.lessonId ? null : latestCompletion(log));
      if (!done)
        return opts.lessonId
          ? "Finish this lesson to get its certificate. It comes after the quiz."
          : "Finish a lesson to get your first certificate.";
      const c = certificateText(done, log.name, certLangOf(opts.lang ?? "en"));
      const more =
        opts.where === "lesson"
          ? "You can download it with the Download certificate button below."
          : "You can download your certificates on the Progress page.";
      return `${c.title}. ${c.body} ${more}`;
    }
  }
}
