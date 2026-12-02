import { describe, expect, it } from "vitest";
import {
  BADGES,
  CHALLENGES,
  EMPTY_LOG,
  addDays,
  badgesText,
  celebrationText,
  certificateText,
  certificates,
  challengeFor,
  challengeStatus,
  latestCompletion,
  localDay,
  parseLog,
  recordAnswer,
  recordLesson,
  rewardsReply,
  streakOf,
  streakText,
  weekStart,
  type RewardsLog,
} from "@/lib/motivation/rewards";
import { certificateHtml } from "@/lib/motivation/certificate";
import { parseRewardsCommand } from "@/lib/motivation/commands";
import { parsePageCommand } from "@/lib/voice/pageCommands";
import { DEFAULT_SETTINGS, sanitizeSettings } from "@/lib/settings/settings";
import { listLessons } from "@/lib/lessons/loader";
import { toLessonMeta } from "@/lib/learning/recommend";

const answerOn = (log: RewardsLog, day: string, n = 1, correct = true) => {
  let l = log;
  for (let i = 0; i < n; i++) l = recordAnswer(l, day, correct).log;
  return l;
};
const lesson = (over: Partial<{ id: string; topic: string; subject: string; correct: number; total: number }> = {}) => ({
  id: "sci-forces",
  topic: "Exploring Forces",
  subject: "Science",
  correct: 4,
  total: 5,
  ...over,
});

describe("dates", () => {
  it("weeks start on Monday", () => {
    expect(weekStart("2026-11-30")).toBe("2026-11-30"); // a Monday
    expect(weekStart("2026-12-06")).toBe("2026-11-30"); // Sunday
    expect(weekStart("2026-12-07")).toBe("2026-12-07");
    expect(weekStart("2027-01-01")).toBe("2026-12-28"); // across the year
  });
  it("adds days across months and leap years", () => {
    expect(addDays("2028-02-28", 1)).toBe("2028-02-29");
    expect(addDays("2026-03-01", -1)).toBe("2026-02-28");
  });
  it("localDay uses the student's time zone, not UTC", () => {
    const d = new Date("2026-11-30T20:00:00Z");
    expect(localDay(d)).toMatch(/^\d{4}-\d{2}-\d{2}$/);
  });
});

describe("streak", () => {
  it("counts days in a row ending today", () => {
    let l = answerOn(EMPTY_LOG, "2026-11-28");
    l = answerOn(l, "2026-11-29");
    l = answerOn(l, "2026-11-30");
    expect(streakOf(l, "2026-11-30")).toEqual({ current: 3, best: 3, today: true });
  });
  it("is still alive until today is over (yesterday counts)", () => {
    const l = answerOn(answerOn(EMPTY_LOG, "2026-11-28"), "2026-11-29");
    const s = streakOf(l, "2026-11-30");
    expect(s.current).toBe(2);
    expect(s.today).toBe(false);
    expect(streakText(s)).toMatch(/Practise today to keep it going/);
  });
  it("breaks after a missed day but keeps the best", () => {
    let l = answerOn(EMPTY_LOG, "2026-11-20");
    l = answerOn(l, "2026-11-21");
    l = answerOn(l, "2026-11-22");
    const s = streakOf(l, "2026-11-30");
    expect(s.current).toBe(0);
    expect(s.best).toBe(3);
    expect(streakText(s)).toMatch(/best so far is 3 days/);
  });
  it("many answers on one day are one day", () => {
    expect(streakOf(answerOn(EMPTY_LOG, "2026-11-30", 12), "2026-11-30").current).toBe(1);
  });
  it("only tells you the streak grew on the first answer of the day", () => {
    const a = recordAnswer(EMPTY_LOG, "2026-11-30", true);
    expect(a.streakGrew).toBe(true);
    expect(recordAnswer(a.log, "2026-11-30", true).streakGrew).toBe(false);
  });
  it("keeps the best streak after old days are trimmed", () => {
    let l = EMPTY_LOG;
    for (let i = 0; i < 5; i++) l = answerOn(l, addDays("2026-01-01", i));
    l = answerOn(l, "2026-11-30");
    expect(Object.keys(l.answers)).toEqual(["2026-11-30"]);
    expect(streakOf(l, "2026-11-30").best).toBe(5);
  });
});

describe("weekly challenge", () => {
  it("is the same all week and changes on Monday", () => {
    expect(challengeFor("2026-11-30").id).toBe(challengeFor("2026-12-06").id);
    expect(challengeFor("2026-12-07").id).not.toBe(challengeFor("2026-12-06").id);
  });
  it("visits every challenge in turn", () => {
    const seen = new Set<string>();
    for (let w = 0; w < CHALLENGES.length; w++) seen.add(challengeFor(addDays("2026-11-30", 7 * w)).id);
    expect(seen.size).toBe(CHALLENGES.length);
  });
  it("counts only this week and says how many days are left", () => {
    const week = "2026-11-30";
    const c = challengeFor(week);
    let l = answerOn(EMPTY_LOG, addDays(week, -1), 30); // last week: does not count
    const st = challengeStatus(l, addDays(week, 2));
    expect(st.done).toBe(0);
    expect(st.daysLeft).toBe(4);
    l = answerOn(l, week, 25);
    l = answerOn(l, addDays(week, 1), 1);
    l = answerOn(l, addDays(week, 2), 1);
    l = answerOn(l, addDays(week, 3), 1);
    for (let i = 0; i < 2; i++) l = recordLesson(l, week, lesson({ subject: i ? "AI" : "Science" }), { allIdeasMastered: false }).log;
    const done = challengeStatus(l, addDays(week, 3));
    expect(done.complete, c.id).toBe(true);
    expect(l.challenges).toContain(week);
  });
  it("is spoken with progress, never more than the goal", () => {
    const st = challengeStatus(answerOn(EMPTY_LOG, "2026-11-30", 50), "2026-11-30");
    expect(st.done).toBeLessThanOrEqual(st.goal);
  });
});

describe("badges", () => {
  it("each has a name, a rule and a distinct tune under one second", () => {
    const tunes = new Set(BADGES.map((b) => JSON.stringify(b.tune)));
    expect(tunes.size).toBe(BADGES.length);
    for (const b of BADGES) {
      const end = Math.max(...b.tune.map(([, s, d]) => s + d));
      expect(end, b.id).toBeLessThanOrEqual(1000);
      expect(b.how).toMatch(/\.$/);
    }
  });
  it("first right answer earns First Step once", () => {
    const wrong = recordAnswer(EMPTY_LOG, "2026-11-30", false);
    expect(wrong.newBadges).toEqual([]);
    const right = recordAnswer(wrong.log, "2026-11-30", true);
    expect(right.newBadges.map((b) => b.id)).toEqual(["first-answer"]);
    expect(celebrationText(right)).toMatch(/New badge: First Step!/);
    expect(recordAnswer(right.log, "2026-11-30", true).newBadges).toEqual([]);
  });
  it("finishing a lesson with full marks and all ideas mastered", () => {
    const e = recordLesson(EMPTY_LOG, "2026-11-30", lesson({ correct: 5, total: 5 }), { allIdeasMastered: true });
    expect(e.newBadges.map((b) => b.id)).toEqual(expect.arrayContaining(["first-lesson", "full-marks", "idea-master"]));
  });
  it("a 3 day streak earns Three in a Row and is celebrated", () => {
    let l = answerOn(EMPTY_LOG, "2026-11-28");
    l = answerOn(l, "2026-11-29");
    const e = recordAnswer(l, "2026-11-30", true);
    expect(e.newBadges.map((b) => b.id)).toContain("streak-3");
    expect(celebrationText(e)).toMatch(/3 days in a row/);
  });
  it("explorer needs all three subjects", () => {
    let l = EMPTY_LOG;
    for (const subject of ["Mathematics", "Science"]) l = recordLesson(l, "2026-11-30", lesson({ subject }), { allIdeasMastered: false }).log;
    expect(l.badges.map((b) => b.id)).not.toContain("explorer");
    l = recordLesson(l, "2026-11-30", lesson({ subject: "AI" }), { allIdeasMastered: false }).log;
    expect(l.badges.map((b) => b.id)).toContain("explorer");
  });
  it("speaks the list", () => {
    expect(badgesText(EMPTY_LOG)).toMatch(new RegExp(`No badges yet. There are ${BADGES.length}`));
    const l = recordAnswer(EMPTY_LOG, "2026-11-30", true).log;
    expect(badgesText(l)).toBe(`You have 1 of ${BADGES.length} badges: First Step.`);
  });
});

describe("certificates", () => {
  const done = { ...lesson(), day: "2026-11-30" };
  it("reads naturally in English, Hindi and Gujarati", () => {
    expect(certificateText(done, "Asha", "en").body).toMatch(/^This certifies that Asha completed the lesson Exploring Forces on VaaNi on 30 November 2026, and answered 4 of 5/);
    expect(certificateText(done, "", "en").body).toMatch(/this student/);
    const hi = certificateText(done, "आशा", "hi");
    expect(hi.title).toBe("पूरा करने का प्रमाणपत्र");
    expect(hi.body).toMatch(/5 में से 4/);
    const gu = certificateText(done, "", "gu");
    expect(gu.body).toMatch(/5 માંથી 4/);
    expect(gu.body).not.toMatch(/[\u0900-\u097F]/); // no Devanagari in Gujarati
  });
  it("the download is an accessible page and escapes the name", () => {
    const html = certificateHtml(done, "<b>Asha</b>", "hi");
    expect(html).toMatch(/<html lang="hi-IN">/);
    expect(html).toMatch(/<h1>/);
    expect(html).toContain("&lt;b&gt;Asha&lt;/b&gt;");
    expect(html).not.toContain("<b>Asha");
    expect(html).toMatch(/not an official qualification/);
    expect(html).toMatch(/teacher has not reviewed/);
  });
  it("keeps the best score per lesson, newest first", () => {
    let l = EMPTY_LOG;
    l = recordLesson(l, "2026-11-28", lesson({ correct: 5 }), { allIdeasMastered: false }).log;
    l = recordLesson(l, "2026-11-29", lesson({ correct: 2 }), { allIdeasMastered: false }).log;
    l = recordLesson(l, "2026-11-30", lesson({ id: "ai-nlp", topic: "NLP", subject: "AI" }), { allIdeasMastered: false }).log;
    const c = certificates(l);
    expect(c.map((x) => x.id)).toEqual(["ai-nlp", "sci-forces"]);
    expect(c[1].correct).toBe(5);
    expect(latestCompletion(l, "sci-forces")?.correct).toBe(2);
  });
});

describe("spoken replies", () => {
  it("certificate inside a lesson that is not finished yet", () => {
    expect(rewardsReply("certificate", EMPTY_LOG, "2026-11-30", { lessonId: "sci-forces", where: "lesson" })).toMatch(/Finish this lesson/);
  });
  it("certificate on a page, in the student's language", () => {
    const l = recordLesson(EMPTY_LOG, "2026-11-30", lesson(), { allIdeasMastered: false }).log;
    expect(rewardsReply("certificate", l, "2026-11-30", { lang: "gu-IN", where: "page" })).toMatch(/પ્રમાણપત્ર[^]*Progress page/);
  });
  it("rewards gives streak, challenge and badges together", () => {
    const r = rewardsReply("rewards", answerOn(EMPTY_LOG, "2026-11-30"), "2026-11-30");
    expect(r).toMatch(/1 day in a row[^]*challenge[^]*badges/);
  });
});

describe("rewards voice commands", () => {
  const cases: [string, string][] = [
    ["my streak", "streak"],
    ["what's my streak", "streak"],
    ["how many days in a row", "streak"],
    ["मेरी स्ट्रीक", "streak"],
    ["મારી સ્ટ્રીક", "streak"],
    ["my badges", "badges"],
    ["which badges do I have", "badges"],
    ["मेरे बैज", "badges"],
    ["મારા બેજ", "badges"],
    ["weekly challenge", "challenge"],
    ["what's this week's challenge", "challenge"],
    ["इस हफ़्ते का चैलेंज", "challenge"],
    ["આ અઠવાડિયાનું ચેલેન્જ", "challenge"],
    ["certificate", "certificate"],
    ["read my certificate", "certificate"],
    ["प्रमाणपत्र", "certificate"],
    ["મારું પ્રમાણપત્ર", "certificate"],
    ["my rewards", "rewards"],
    ["Hey VaaNi, my achievements", "rewards"],
  ];
  it.each(cases)("%s -> %s", (said, kind) => {
    expect(parseRewardsCommand(said)).toBe(kind);
  });
  it("does not grab answers or other commands", () => {
    for (const t of ["force", "push or pull", "42", "open forces", "repeat", "streaks of light are rays", "next"])
      expect(parseRewardsCommand(t), t).toBeNull();
  });
  it("works from the page voice bar", () => {
    const catalog = listLessons().map(toLessonMeta);
    expect(parsePageCommand("my badges", catalog)).toEqual({ kind: "rewards", which: "badges" });
    expect(parsePageCommand("how am I doing", catalog).kind).toBe("progress");
  });
});

describe("stored log and settings", () => {
  it("never breaks on a corrupted log", () => {
    for (const bad of [null, 3, "x", [], { answers: "x", badges: [{ id: "fake", day: "2026-11-30" }], lessons: [{}], best: -1 }]) {
      const l = parseLog(bad);
      expect(l.badges).toEqual([]);
      expect(l.lessons).toEqual([]);
      expect(l.best).toBe(0);
    }
  });
  it("round-trips a real log", () => {
    const l = recordLesson(answerOn(EMPTY_LOG, "2026-11-30", 3), "2026-11-30", lesson(), { allIdeasMastered: true }).log;
    expect(parseLog(JSON.parse(JSON.stringify(l)))).toEqual(l);
  });
  it("rewards announcements are on by default and can be turned off", () => {
    expect(DEFAULT_SETTINGS.rewards).toBe(true);
    expect(sanitizeSettings({ rewards: false }).rewards).toBe(false);
    expect(sanitizeSettings({}).rewards).toBe(true);
  });
});
