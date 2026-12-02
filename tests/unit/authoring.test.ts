import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { getLesson, listLessons } from "@/lib/lessons/loader";
import { LessonSchema, type LessonV2 } from "@/lib/lessons/schema";
import { lintText, lintLesson, listeningSeconds, sentences } from "@/lib/authoring/earLint";
import { checkLesson, formatReport, sayAloud } from "@/lib/authoring/check";
import { applyReview } from "@/lib/authoring/review";
import { applyAuthorCheck } from "@/lib/authoring/selfcheck";
import { reviewLabel } from "@/lib/lessons/reviewLabel";
import { reviewSheetHtml } from "@/lib/authoring/sheet";

const known = Object.fromEntries(listLessons().map((l) => [l.id, l]));
const rules = (t: string) => lintText(t, "x").map((i) => i.rule);
const clone = (l: LessonV2) => JSON.parse(JSON.stringify(l)) as LessonV2;

describe("write for the ear", () => {
  it("flags symbols that speech voices misread", () => {
    expect(rules("Take 3/4 of the cake.")).toContain("fraction-symbol");
    expect(rules("The ratio is 3:2.")).toContain("ratio-symbol");
    expect(rules("It is 25% off.")).toContain("percent-symbol");
    expect(rules("It costs ₹300.")).toContain("rupee-symbol");
    expect(rules("Rs. 300 only.")).toContain("rupee-symbol");
    expect(rules("2 × 3 = 6")).toContain("math-symbol");
    expect(rules("x² is x times x.")).toContain("superscript");
    expect(rules("The temperature is -3 degrees.")).toContain("minus-sign");
    expect(rules("Half is .5 as a decimal.")).toContain("bare-decimal");
  });

  it("accepts the spoken forms", () => {
    expect(lintText("Take 3 over 4. The ratio is 3 to 2. It is 25 percent off and costs 300 rupees. Minus 3 plus 5 is 2. Half is 0.5.", "x")).toEqual([]);
  });

  it("warns about sight words, brackets, abbreviations and grammar", () => {
    expect(rules("Look at the table below.")).toContain("sight-word");
    expect(rules("As shown in the diagram, the angle is small.")).toContain("sight-word");
    expect(rules("Add them (both of them).")).toContain("parentheses");
    expect(rules("Use fruit, e.g. mangoes.")).toContain("abbreviation");
    expect(rules("She has 1 mangoes.")).toContain("one-plural");
    expect(rules("1 is less than 2, and 1 out of 4 is a quarter.")).not.toContain("one-plural");
    expect(rules("x plus 1 equals 5, so x equals 4. Then 1 minus 4 and 1 plus 3.")).not.toContain("one-plural");
    expect(rules("No. 3 times 9 is 27.")).not.toContain("abbreviation");
  });

  it("warns about sentences too long to hold in memory, without splitting decimals", () => {
    expect(sentences("It is 0.25. That is a quarter.")).toEqual(["It is 0.25.", "That is a quarter."]);
    const long = Array.from({ length: 30 }, (_, i) => `w${i}`).join(" ") + ".";
    expect(rules(long)).toContain("long-sentence");
  });

  it("estimates listening time at about 150 words a minute", () => {
    expect(listeningSeconds(Array(150).fill("word").join(" "))).toBe(60);
  });

  it("finds problems inside a lesson with their location", () => {
    const l = clone(getLesson("math-percentages")!);
    l.sections[1].narration += " Look at the picture: 25% is shaded.";
    const issues = lintLesson(l);
    expect(issues.some((i) => i.rule === "percent-symbol" && i.path === "sections[1].narration")).toBe(true);
    expect(issues.some((i) => i.rule === "sight-word" && i.path === "sections[1].narration")).toBe(true);
  });

  it.each(listLessons().map((l) => [l.id, l] as const))("%s has no ear errors or warnings", (_id, l) => {
    expect(lintLesson(l).map((i) => `${i.rule} ${i.path}: ${i.excerpt}`)).toEqual([]);
  });
});

describe("lesson check", () => {
  it("passes every built-in lesson", () => {
    for (const l of listLessons()) {
      const r = checkLesson(l, l.id, known);
      expect(r.errors, formatReport(r)).toEqual([]);
    }
  });

  it("reports schema problems with their path", () => {
    const r = checkLesson({ schemaVersion: 2, id: "Bad Id" }, "bad.json", known);
    expect(r.errors.length).toBeGreaterThan(3);
    expect(r.errors.some((e) => e.path === "id")).toBe(true);
  });

  it("catches answers the grader would mark wrong", () => {
    const l = clone(getLesson("math-percentages")!);
    l.quiz[0].accept = [...l.quiz[0].accept, "—"]; // normalises to nothing: can never be said
    const r = checkLesson(l, "x", known);
    expect(r.errors.some((e) => e.rule === "answer" && /—/.test(e.message))).toBe(true);
  });

  it("checks the answer as a student would say it", () => {
    expect(sayAloud("3/4")).toBe("3 over 4");
    expect(sayAloud("7:3")).toBe("7 to 3");
    expect(sayAloud("0.25")).toBe("0 point 25");
    const l = clone(getLesson("math-ratio-proportion")!);
    const q = l.quiz.find((x) => x.expected.includes(":"))!;
    q.type = "short-answer";
    q.expected = "7:3 wins"; // said "7 to 3 wins"; graded fine
    expect(checkLesson(l, "x", known).errors.filter((e) => e.rule === "spoken-answer")).toEqual([]);
  });

  it("catches a mistake answer that is graded correct", () => {
    const l = clone(getLesson("math-percentages")!);
    const q = l.quiz.find((x) => x.misconceptionAnswers.length)!;
    q.misconceptionAnswers[0].answer = q.expected;
    expect(checkLesson(l, "x", known).errors.some((e) => e.rule === "misconception")).toBe(true);
  });

  it("catches unknown prerequisites and concepts without checks", () => {
    const l = clone(getLesson("math-percentages")!);
    l.prerequisites = ["math-nowhere"];
    l.concepts.forEach((c) => (c.buildsOn = []));
    l.checks = l.checks.filter((q) => q.conceptId !== l.concepts[0].id);
    const r = checkLesson(l, "x", known);
    expect(r.errors.some((e) => e.rule === "prerequisite")).toBe(true);
    expect(r.errors.some((e) => e.rule === "coverage")).toBe(true);
  });
});

describe("teacher review", () => {
  const base = () => clone(getLesson("math-ratio-proportion")!);
  const ok = (l: LessonV2) => checkLesson(l, "x", known);
  const input = { reviewer: "Mrs Desai", role: "Maths teacher", school: "BPA Ahmedabad", mapping: true, confirmed: true, date: "2026-12-01" };

  it("refuses without a name, a role or confirmation", () => {
    const l = base();
    expect(applyReview(l, ok(l), { ...input, reviewer: "" }).ok).toBe(false);
    expect(applyReview(l, ok(l), { ...input, role: undefined }).ok).toBe(false);
    const r = applyReview(l, ok(l), { ...input, confirmed: false });
    expect(r.ok).toBe(false);
    if (!r.ok) expect(r.reason).toMatch(/--i-have-reviewed/);
  });

  it("refuses while the automated checks fail", () => {
    const l = base();
    l.quiz[0].accept = ["—"];
    const r = applyReview(l, ok(l), input);
    expect(r.ok).toBe(false);
  });

  it("records the review and marks the lesson verified", () => {
    const l = base();
    const r = applyReview(l, ok(l), input);
    expect(r.ok).toBe(true);
    if (!r.ok) return;
    expect(r.lesson.status).toBe("reviewed");
    expect(r.lesson.verified).toBe(true);
    expect(r.lesson.curriculum.mappingVerified).toBe(true);
    expect(r.lesson.review).toMatchObject({ reviewer: "Mrs Desai", role: "Maths teacher", school: "BPA Ahmedabad", date: "2026-12-01" });
    expect(LessonSchema.safeParse(r.lesson).success).toBe(true);
  });

  it("the schema rejects 'reviewed' or 'verified' without a review record", () => {
    const l = base();
    expect(LessonSchema.safeParse({ ...l, status: "reviewed" }).success).toBe(false);
    expect(LessonSchema.safeParse({ ...l, verified: true }).success).toBe(false);
    expect(LessonSchema.safeParse({ ...l, curriculum: { ...l.curriculum, mappingVerified: true } }).success).toBe(false);
  });

  it("writes a review sheet with every section, answer, sample question and a sign-off", () => {
    const l = getLesson("math-percentages")!;
    const html = reviewSheetHtml(l, ok(l), "2026-12-01");
    for (const s of l.sections) expect(html).toContain(s.title);
    for (const q of l.quiz) expect(html).toContain(q.expected.replace(/&/g, "&amp;"));
    expect(html).toContain("Sample generated questions");
    expect(html).toContain("--i-have-reviewed");
    expect(html).toMatch(/<html lang="en">/);
    // every checkbox and notes box has a label
    const ids = [...html.matchAll(/<(?:input|textarea)[^>]* id="([^"]+)"/g)].map((m) => m[1]);
    for (const id of ids) expect(html).toContain(`for="${id}"`);
  });
});

describe("authors' self-check (not a teacher review)", () => {
  const base = () => clone(getLesson("math-ratio-proportion")!);
  const ok = (l: LessonV2) => checkLesson(l, "x", known);
  const input = { by: "VaaNi team", hindi: true, confirmed: true, date: "2026-11-30" };

  it("refuses without a name or confirmation", () => {
    const l = base();
    expect(applyAuthorCheck(l, ok(l), { ...input, by: " " }).ok).toBe(false);
    const r = applyAuthorCheck(l, ok(l), { ...input, confirmed: false });
    expect(r.ok).toBe(false);
    if (!r.ok) expect(r.reason).toMatch(/--i-have-checked/);
  });

  it("refuses on any error, and on any warning (stricter than the machine part of a review)", () => {
    const broken = base();
    broken.quiz[0].accept = ["—"];
    expect(applyAuthorCheck(broken, ok(broken), input).ok).toBe(false);
    const wordy = base();
    wordy.sections[0].narration +=
      " This sentence is written to be far too long for anyone to hold in memory when it is only heard and never seen on a page at all.";
    const report = ok(wordy);
    expect(report.errors).toHaveLength(0);
    expect(report.warnings.length).toBeGreaterThan(0);
    const r = applyAuthorCheck(wordy, report, input);
    expect(r.ok).toBe(false);
    if (!r.ok) expect(r.reason).toMatch(/warning/);
  });

  it("records who and when, and leaves the lesson a draft", () => {
    const l = base();
    delete l.authorCheck;
    const r = applyAuthorCheck(l, ok(l), { ...input, notes: "Fixed one hint." });
    expect(r.ok).toBe(true);
    if (!r.ok) return;
    expect(r.lesson.status).toBe("draft");
    expect(r.lesson.verified).toBe(false);
    expect(r.lesson.review).toBeUndefined();
    expect(r.lesson.curriculum.mappingVerified).toBe(false);
    expect(r.lesson.authorCheck).toEqual({
      by: "VaaNi team",
      date: "2026-11-30",
      checked: { answers: true, listening: true, hindi: true },
      notes: "Fixed one hint.",
    });
  });

  it("an author check never satisfies the schema's rules for 'reviewed' or 'verified'", () => {
    const l = { ...base(), authorCheck: { by: "VaaNi team", date: "2026-11-30", checked: { answers: true, listening: true, hindi: true } } };
    expect(LessonSchema.safeParse(l).success).toBe(true);
    expect(LessonSchema.safeParse({ ...l, status: "reviewed" }).success).toBe(false);
    expect(LessonSchema.safeParse({ ...l, verified: true }).success).toBe(false);
    expect(LessonSchema.safeParse({ ...l, authorCheck: { ...l.authorCheck, checked: { answers: false, listening: true, hindi: true } } }).success).toBe(false);
  });

  it("writes back the file as it was, plus only the new record (no filled-in defaults)", () => {
    const raw = JSON.parse(readFileSync("content/lessons/math/ratio-proportion.json", "utf8"));
    delete raw.authorCheck;
    const r = applyAuthorCheck(raw, ok(LessonSchema.parse(raw)), input);
    expect(r.ok).toBe(true);
    if (!r.ok) return;
    const { authorCheck, ...rest } = r.raw;
    expect(rest).toEqual(raw);
    expect(authorCheck).toBeDefined();
    expect(Object.keys(r.raw).indexOf("authorCheck")).toBe(Object.keys(r.raw).indexOf("status") + 1);
    const rv = applyReview(raw, ok(LessonSchema.parse(raw)), { reviewer: "Mrs Desai", role: "Maths teacher", mapping: false, confirmed: true, date: "2026-12-01" });
    expect(rv.ok).toBe(true);
    if (!rv.ok) return;
    const { review, ...others } = rv.raw;
    expect(review).toBeDefined();
    expect(others).toEqual({ ...raw, status: "reviewed", verified: true });
  });

  it("labels the three states honestly", () => {
    const draft = { status: "draft" };
    expect(reviewLabel(draft).state).toBe("draft");
    expect(reviewLabel(draft).long).toBe("Draft: not yet reviewed by a teacher.");
    const team = { status: "draft", authorCheck: { by: "VaaNi team", date: "2026-11-30", checked: { answers: true as const, listening: true as const, hindi: true } } };
    expect(reviewLabel(team).state).toBe("team-checked");
    expect(reviewLabel(team).long).toMatch(/^Draft: not yet reviewed by a teacher\. Checked by VaaNi team on 2026-11-30: /);
    // A team check is still a draft: the card leads with that, not with "checked".
    expect(reviewLabel(team).short).toBe("Draft · teacher review pending");
    expect(reviewLabel(team).long).not.toMatch(/^Reviewed/);
    const reviewed = {
      status: "reviewed",
      review: { reviewer: "Mrs Desai", role: "Maths teacher", date: "2026-12-01", checked: { accuracy: true as const, language: true as const, listening: true as const, generators: true as const, mapping: true } },
      authorCheck: team.authorCheck,
    };
    expect(reviewLabel(reviewed).long).toBe("Reviewed by Mrs Desai (Maths teacher) on 2026-12-01.");
  });

  it("every shipped lesson that claims an author check is still a draft with clean checks", () => {
    for (const meta of listLessons()) {
      const l = getLesson(meta.id)!;
      if (!l.authorCheck) continue;
      expect(l.status).toBe("draft");
      expect(l.verified).toBe(false);
      const r = ok(l);
      expect(r.errors).toEqual([]);
      expect(r.warnings).toEqual([]);
    }
  });
});
