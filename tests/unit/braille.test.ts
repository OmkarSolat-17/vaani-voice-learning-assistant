import { describe, expect, it } from "vitest";
import { bharati, brailleDocument, paginate, toBrf, uebGrade1 } from "@/lib/braille/braille";
import { tactileSvg } from "@/lib/lab/tactile";
import { START_GRAPH, applyGraph, parseGraph, type GraphState } from "@/lib/lab/graph";

describe("braille: uncontracted UEB", () => {
  it("letters, capitals and numbers", () => {
    expect(uebGrade1("abc")).toBe("⠁⠃⠉");
    expect(uebGrade1("Asha")).toBe("⠠⠁⠎⠓⠁");
    expect(uebGrade1("2025")).toBe("⠼⠃⠚⠃⠑");
    expect(uebGrade1("3.5")).toBe("⠼⠉⠲⠑");
  });
  it("a letter a-j right after a number gets the grade 1 indicator", () => {
    expect(uebGrade1("2x")).toBe("⠼⠃⠭"); // x is not a-j
    expect(uebGrade1("5a")).toBe("⠼⠑⠰⠁");
  });
  it("maths signs and punctuation", () => {
    expect(uebGrade1("x = 7.")).toBe("⠭ ⠐⠶ ⠼⠛⠲");
    expect(uebGrade1("Why?")).toBe("⠠⠺⠓⠽⠦");
  });
  it("BRF uses North American ASCII braille", () => {
    expect(toBrf("⠁⠃⠉ ⠼⠃")).toBe("ABC #B");
    expect(toBrf(uebGrade1("x = 7"))).toBe("X \"7 #G");
  });
});

describe("braille: Bharati (Hindi and Gujarati)", () => {
  it("Hindi letters, vowel signs and the number sign", () => {
    expect(bharati("कम")).toBe("⠅⠍");
    expect(bharati("की")).toBe("⠅⠔");
    expect(bharati("१२")).toBe("⠼⠁⠃");
  });
  it("Gujarati uses the same cells for the same sounds", () => {
    expect(bharati("કમ")).toBe(bharati("कम"));
    expect(bharati("૧૨")).toBe("⠼⠁⠃");
  });
});

describe("braille: pages", () => {
  it("wraps to 40 cells and 25 lines", () => {
    const long = Array.from({ length: 300 }, () => "⠁⠃⠉").join(" ");
    const pages = paginate([long]);
    expect(pages.every((p) => p.length <= 25)).toBe(true);
    expect(pages.flat().every((l) => Array.from(l).length <= 40)).toBe(true);
  });
  it("makes a BRF document with form feeds between pages", () => {
    const d = brailleDocument(Array.from({ length: 40 }, (_, i) => `Line ${i + 1} of the notes.`));
    expect(d.pages).toBeGreaterThan(1);
    expect(d.brf).toContain("\f");
    expect(d.brf).not.toMatch(/[\u2800-\u28ff]/);
    expect(d.unicode.startsWith("⠰⠰⠰")).toBe(true);
  });
});

describe("tactile graph", () => {
  it("draws solid and dashed lines, dots where they meet, and a text key", () => {
    let s: GraphState = START_GRAPH;
    for (const t of ["y = 2x + 1", "compare with y = -x + 4"]) s = applyGraph(s, parseGraph(t, s)!).state;
    const svg = tactileSvg(s);
    expect(svg).toMatch(/^<\?xml/);
    expect(svg).toContain('stroke-dasharray="4 3"');
    expect(svg).toMatch(/<circle[^>]+r="3"/);
    expect(svg).toContain("Solid: y = 2x + 1");
    expect(svg).not.toMatch(/fill="(?!#000|#fff|none)/);
  });
});

describe("lesson braille notes", async () => {
  const { lessonNotes, lessonBraille } = await import("@/lib/braille/notes");
  const { getLesson } = await import("@/lib/lessons/loader");
  const { getTranslation } = await import("@/lib/lessons/translations");
  const lesson = getLesson("math-linear-two-variables")!;

  it("covers every section, example and worked example", () => {
    const notes = lessonNotes(lesson);
    expect(notes[0]).toBe(lesson.topic);
    for (const s of lesson.sections) expect(notes).toContain(s.narration);
    expect(notes.some((n) => n.startsWith("Worked example:"))).toBe(true);
    expect(notes.join(" ")).toMatch(/teacher review pending/);
  });

  it("makes a BRF file of plain ASCII braille, 40 cells by 25 lines", () => {
    const doc = lessonBraille(lesson, "en");
    expect(doc.pages).toBeGreaterThan(2);
    const lines = doc.brf.split(/\r\n\f?|\f/);
    for (const line of lines) expect(line.length).toBeLessThanOrEqual(40);
    expect(doc.brf).toMatch(/^[\x20-\x7e\r\n\f]+$/);
  });

  it("uses the Gujarati explanation for Bharati braille", () => {
    const gu = getTranslation(lesson.id, "gu-IN")!;
    const notes = lessonNotes(lesson, gu);
    expect(notes[0]).toBe(gu.topic);
    const doc = lessonBraille(lesson, "gu", gu);
    expect(doc.brf).toMatch(/^[\x20-\x7e\r\n\f]+$/);
    expect(doc.pages).toBeGreaterThan(1);
  });
});
