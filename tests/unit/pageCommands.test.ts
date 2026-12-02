import { describe, expect, it } from "vitest";
import { listLessons } from "@/lib/lessons/loader";
import { toLessonMeta } from "@/lib/learning/recommend";
import { emptyMastery } from "@/lib/learning/mastery";
import { arrivalText, lessonsList, PAGE_HELP, matchLesson, pageOrientation, parsePageCommand, progressSummary } from "@/lib/voice/pageCommands";

const catalog = listLessons().map(toLessonMeta);

describe("parsePageCommand", () => {
  it.each([
    ["open percentages", "math-percentages"],
    ["Open Percentages.", "math-percentages"],
    ["teach me ratios", "math-ratio-proportion"],
    ["I want to learn profit and loss", "math-profit-loss-discount"],
    ["discount", "math-profit-loss-discount"],
    ["start fractions", "math-fractions-decimals"],
    ["decimals", "math-fractions-decimals"],
    ["go to proportion", "math-ratio-proportion"],
  ])("%s -> open %s", (said, id) => {
    expect(parsePageCommand(said, catalog)).toEqual({ kind: "open", lessonId: id });
  });

  it.each([
    ["continue", "continue"],
    ["What should I learn next?", "continue"],
    ["how am I doing", "progress"],
    ["show my progress", "progress"],
    ["settings", "settings"],
    ["revision", "revise"],
    ["start revision", "revise"],
    ["revise", "revise"],
    ["go home", "home"],
    ["list lessons", "lessons"],
    ["what can I learn", "lessons"],
    ["where am I", "where"],
    ["help", "help"],
    ["what can I say", "help"],
    ["louder", "louder"],
    ["slower", "slower"],
    ["stop", "stop"],
    ["hey vaani continue", "continue"],
  ])("%s -> %s", (said, kind) => {
    expect(parsePageCommand(said, catalog).kind).toBe(kind);
  });

  it("says when a requested topic doesn't exist", () => {
    expect(parsePageCommand("open calculus", catalog)).toEqual({ kind: "openUnknown", text: "calculus" });
    expect(parsePageCommand("banana", catalog).kind).toBe("unknown");
  });
});

describe("matchLesson", () => {
  it("ignores filler words", () => {
    expect(matchLesson("the lesson on", catalog)).toBeNull();
    expect(matchLesson("percentage", catalog)?.id).toBe("math-percentages");
  });
});

describe("progressSummary", () => {
  it("guides a new student", () => {
    expect(progressSummary(catalog, [])).toMatch(/^You haven't started any lessons yet\. .*Say continue/);
  });

  it("counts mastery and names what needs revision", () => {
    const pct = catalog.find((l) => l.id === "math-percentages")!;
    const [a, b] = pct.concepts;
    const rows = [
      {
        lessonId: pct.id,
        completed: true,
        lastVisited: "2026-11-30T10:00:00Z",
        concepts: {
          [a.id]: { ...emptyMastery(a.id), status: "mastered" as const },
          [b.id]: { ...emptyMastery(b.id), attempts: 2, status: "needs-revision" as const },
        },
      },
    ];
    const s = progressSummary(catalog, rows);
    const ideas = catalog.reduce((n, l) => n + l.concepts.length, 0);
    expect(s).toMatch(new RegExp(`finished 1 of ${catalog.length} lessons and mastered 1 of ${ideas} ideas`));
    expect(s).toMatch(/Needs revision: Percent as a fraction and a decimal in Understanding Percentages/);
    expect(s).not.toMatch(/Say revision/);
    expect(progressSummary(catalog, rows, "2026-11-30T12:00:00Z")).toMatch(/You have 1 quick revision question today.*Say revision to start\./);
  });
});

describe("speech helpers", () => {
  it("lists lessons with numbers", () => {
    expect(lessonsList(catalog)).toMatch(new RegExp(`^There are ${catalog.length} lessons in 3 subjects\\. Mathematics: 1, `));
    const n = (id: string) => catalog.findIndex((l) => l.id === id) + 1;
    expect(lessonsList(catalog)).toMatch(new RegExp(`Science: ${n("sci-forces")}, Exploring Forces\\.`));
    expect(lessonsList(catalog)).toMatch(new RegExp(`Artificial Intelligence: ${n("ai-what-is-ai")}, What is Artificial Intelligence\\?`));
    expect(lessonsList(catalog.slice(0, 7))).toMatch(/^There are 7 lessons\. 1, /);
  });
  it("orients on each page", () => {
    expect(pageOrientation("/")).toMatch(/^Home page/);
    expect(pageOrientation("/progress")).toMatch(/^Progress page/);
    expect(pageOrientation("/settings")).toMatch(/^Settings page/);
    expect(pageOrientation("/revise")).toMatch(/^Daily revision page/);
  });
});

describe("arrivalText (spoken when a page opens)", () => {
  const NOW = "2026-11-30T12:00:00Z";
  const pct = catalog.find((l) => l.id === "math-percentages")!;
  const started = [
    {
      lessonId: pct.id,
      completed: false,
      lastVisited: "2026-11-30T10:00:00Z",
      concepts: { [pct.concepts[1].id]: { ...emptyMastery(pct.concepts[1].id), attempts: 2, status: "needs-revision" as const } },
    },
  ];
  it("home: suggestion, revision, what to say", () => {
    expect(arrivalText("/", catalog, [], NOW)).toMatch(/^Home page\. Suggested next: .*Fractions and Decimals.* Say continue to start, or list lessons\.$/);
    expect(arrivalText("/", catalog, started, NOW)).toMatch(/You have 1 quick revision question today\. About 1 minute\. Say continue, or revision\.$/);
  });
  it("lesson: position in the path and the next key press", () => {
    expect(arrivalText("/learn/math-percentages", catalog, [], NOW)).toBe(
      "Understanding Percentages, Mathematics lesson 2 of 12. The Start lesson button is next: press Tab, then Enter.",
    );
    expect(arrivalText("/learn/math-percentages", catalog, started, NOW)).toMatch(/You have started this lesson\. The Continue button is next/);
    expect(arrivalText("/learn/nope", catalog, [], NOW)).toBe("Lesson page.");
  });
  it("progress, revision and settings", () => {
    expect(arrivalText("/progress", catalog, [], NOW)).toMatch(/^Progress page\. You haven't started any lessons yet\./);
    expect(arrivalText("/revise", catalog, [], NOW)).toBe("Daily revision page. No revision due today. Well done!");
    expect(arrivalText("/revise", catalog, started, NOW)).toMatch(/1 quick revision question today\. About 1 minute\. Press Tab to reach Start revision\.$/);
    expect(arrivalText("/settings", catalog, [], NOW)).toMatch(/^Settings page/);
  });
});

describe("exam practice by voice", () => {
  const cat = listLessons().map(toLessonMeta);
  it.each(["exam", "open exam", "start a test", "mock test", "exam practice", "practice paper", "pariksha", "परीक्षा दो", "પરીક્ષા"])("%s -> exam", (said) => {
    expect(parsePageCommand(said, cat).kind).toBe("exam");
  });
  it("still opens lessons and explains the exam page", () => {
    expect(parsePageCommand("open percentages", cat)).toEqual({ kind: "open", lessonId: "math-percentages" });
    expect(pageOrientation("/exam")).toMatch(/answers are read back, and there are no hints/);
    expect(pageOrientation("/pilot")).toMatch(/^Pilot study tools, for researchers/);
    expect(PAGE_HELP).toMatch(/exam practice/);
  });
});

describe("science and AI lessons by voice", () => {
  it.each([
    ["open forces", "sci-forces"],
    ["open pressure", "sci-pressure"],
    ["open mixtures", "sci-matter"],
    ["open artificial intelligence", "ai-what-is-ai"],
    ["open project cycle", "ai-project-cycle"],
    ["open evaluating models", "ai-evaluation"],
    ["बल खोलो", "sci-forces"],
    ["दाब खोलो", "sci-pressure"],
    ["मिश्रण खोलो", "sci-matter"],
  ])("%s -> %s", (said, id) => {
    expect(parsePageCommand(said, catalog)).toEqual({ kind: "open", lessonId: id });
  });

  it("gives a science lesson's position within science", () => {
    expect(arrivalText("/learn/sci-pressure", catalog, [], "2026-11-30T12:00:00Z")).toMatch(/^Pressure, Winds and Storms, Science lesson 2 of 4\. /);
  });
});

describe("camera reader by voice", () => {
  it.each(["read a page", "read my textbook", "scan a page", "open the camera", "camera reader", "किताब पढ़ो", "पेज पढ़ो", "કેમેરા ખોલો", "પાનું વાંચો"])(
    "%s opens the reader",
    (said) => {
      expect(parsePageCommand(said, catalog)).toEqual({ kind: "read" });
    },
  );
  it("still lists lessons for 'read the lessons'", () => {
    expect(parsePageCommand("read the lessons", catalog)).toEqual({ kind: "lessons" });
  });
  it("explains the page and is in the help", () => {
    expect(pageOrientation("/read")).toMatch(/^Read a page\. Press Take a photo of a page/);
    expect(PAGE_HELP).toMatch(/read a page/);
  });
});

describe("new lessons by voice (electricity, NLP)", () => {
  it.each([
    ["open electricity", "sci-electricity"],
    ["open electromagnets", "sci-electricity"],
    ["teach me circuits", "sci-electricity"],
    ["बिजली खोलो", "sci-electricity"],
    ["વીજળી ખોલો", "sci-electricity"],
    ["open natural language processing", "ai-nlp"],
    ["open chatbots", "ai-nlp"],
    ["open sentiment analysis", "ai-nlp"],
  ])("%s -> %s", (said, id) => {
    expect(parsePageCommand(said, catalog)).toEqual({ kind: "open", lessonId: id });
  });
});

describe("the page for teachers", () => {
  const cat = listLessons().map(toLessonMeta);
  it("opens by voice in English, Hindi and Gujarati", () => {
    for (const t of ["for teachers", "open for teachers", "teachers page", "tools for teachers", "शिक्षकों के लिए", "શિક્ષકો માટે", "shikshakon ke liye"])
      expect(parsePageCommand(t, cat), t).toEqual({ kind: "teachers" });
    // The class view keeps its own page and words.
    expect(parsePageCommand("open percentages", cat).kind).toBe("open");
  });
  it("says what the page is, and keeps the teacher view's own description", () => {
    expect(pageOrientation("/teachers")).toMatch(/^For teachers and researchers\./);
    expect(pageOrientation("/teacher")).toMatch(/^Teacher view\./);
  });
});
