import { existsSync, readFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { describe, expect, it } from "vitest";

// The pilot kit is paperwork, but it makes promises (no names, no recordings,
// stop any time) that must stay the same in every language and match the app.
const read = (f: string) => readFileSync(f, "utf8");
const forms = { en: "docs/pilot/consent-en.md", hi: "docs/pilot/consent-hi.md", gu: "docs/pilot/consent-gu.md" };

describe("pilot kit", () => {
  it("links only to files that exist", () => {
    for (const f of ["docs/PILOT.md", ...Object.values(forms), "docs/pilot/observation-sheet.md", "docs/pilot/school-letter.md"]) {
      for (const [, link] of read(f).matchAll(/\]\(([^)#\s]+\.md)\)/g)) expect(existsSync(join(dirname(f), link)), `${f} -> ${link}`).toBe(true);
    }
  });

  it("has the same consent items and assent in every language", () => {
    const boxes = (t: string) => (t.match(/^- \[ \]/gm) ?? []).length;
    const en = read(forms.en);
    expect(boxes(en)).toBe(6); // 5 consent items + student assent
    for (const f of [forms.hi, forms.gu]) {
      const t = read(f);
      expect(boxes(t), f).toBe(boxes(en));
      expect(t, f).toMatch(/P03/);
      expect(t, f).toMatch(/12/); // deleted after 12 months at most
      expect(t, f).toContain("consent-en.md"); // marked as a draft translation of the English
    }
  });

  it("promises no names and no recordings, and that a student can stop", () => {
    const en = read(forms.en);
    expect(en).toMatch(/What we do not keep:[^]*name[^]*voice recordings, video, photos/);
    expect(en).toMatch(/can take a break or stop whenever you want/);
    expect(en).toMatch(/not a test/i);
  });

  it("matches what the study log actually stores", () => {
    const pilot = read("docs/PILOT.md");
    const log = read("lib/pilot/log.ts");
    expect(log).not.toMatch(/\btext:\s*string/); // no free text in any event
    expect(pilot).toMatch(/\*\*Never\*\*: names, what the student said or typed/);
    expect(pilot).toMatch(/Status: not run yet/);
  });

  it("observation sheet covers tasks, stuck moments, misheard answers and ratings", () => {
    const sheet = read("docs/pilot/observation-sheet.md");
    for (const h of ["## A. Session", "## B. Tasks", "## C. Stuck moments", "## D. Misheard answers", "## E. End questions", "## F. After the session"])
      expect(sheet).toContain(h);
    expect(sheet).toContain("I could use VaaNi alone");
  });
});
