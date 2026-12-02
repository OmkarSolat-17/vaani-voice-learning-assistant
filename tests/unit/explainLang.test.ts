import { describe, expect, it } from "vitest";
import { getLesson } from "@/lib/lessons/loader";
import { getTranslation } from "@/lib/lessons/translations";
import { effectiveExplain, exampleLocal, sectionTextLocal, simplerLocal, switchMessage } from "@/lib/learning/explainLang";
import { scriptLang } from "@/lib/i18n/indic";
import { pickVoice } from "@/lib/speech/adapters/browserTts";
import { offlineAnswer } from "@/lib/tutor/offline";
import { labText } from "@/lib/lab/text";
import { parsePercent } from "@/lib/lab/percentBar";
import { COMMAND_HELP, parseCommand } from "@/lib/tutor/commands";

const lesson = getLesson("math-percentages")!;
const hi = getTranslation("math-percentages", "hi-IN")!;
const tr = { "hi-IN": hi };

describe("explaining in Hindi mid-lesson", () => {
  it("follows the student's choice, else the speech setting, only when a translation exists", () => {
    expect(effectiveExplain(null, "en-IN", tr)).toBe("en");
    expect(effectiveExplain(null, "hi-IN", tr)).toBe("hi-IN");
    expect(effectiveExplain("en", "hi-IN", tr)).toBe("en");
    expect(effectiveExplain("hi-IN", "en-IN", tr)).toBe("hi-IN");
    expect(effectiveExplain("gu-IN", "en-IN", tr)).toBe("en");
    expect(effectiveExplain("hi-IN", "en-IN", {})).toBe("en");
  });
  it("reads a section in Hindi with its English term", () => {
    const t = sectionTextLocal(lesson, 0, hi);
    expect(t).toMatch(/^भाग 1, 4 में से: प्रतिशत क्या है\? प्रतिशत/);
    expect(sectionTextLocal(lesson, 2, hi)).toMatch(/^भाग 3, 4 में से: किसी संख्या का प्रतिशत निकालना। /);
    expect(t).toContain("प्रतिशत (percent)");
    expect(t).toContain("आगे बोलो");
    expect(sectionTextLocal(lesson, 1, hi)).not.toContain("आगे बोलो");
  });
  it("gives a Hindi simpler explanation and cycles examples", () => {
    expect(simplerLocal(lesson, "intro", hi)).toContain("100 मिठाइयाँ");
    expect(exampleLocal("intro", hi, 0)).toBe("उदाहरण: 50 प्रतिशत मतलब 100 में से 50, यानी आधा।");
    expect(exampleLocal("intro", hi, 3)).toBe(exampleLocal("intro", hi, 0));
    expect(exampleLocal("nope", hi, 0)).toBeUndefined();
  });
  it("confirms the switch aloud, and is honest when a language is not ready", () => {
    const h = switchMessage("hi-IN", tr, { hasVoice: true });
    expect(h.switched).toBe(true);
    expect(h.text).toContain("हिंदी में समझाया जाएगा");
    expect(switchMessage("hi-IN", tr, { hasVoice: false }).text).toMatch(/no Hindi voice/);
    const g = switchMessage("gu-IN", tr, { hasVoice: true });
    expect(g.switched).toBe(false);
    expect(g.text).toMatch(/Gujarati explanations for this lesson aren't ready yet.*Hindi mein samjhao/);
    expect(switchMessage("hi-IN", {}, { hasVoice: true }).switched).toBe(false);
    expect(switchMessage("en", tr, { hasVoice: true }).text).toMatch(/English/);
  });
  it("recognises the switch commands", () => {
    expect(parseCommand("Hindi mein samjhao").kind).toBe("inHindi");
    expect(parseCommand("हिंदी में समझाओ").kind).toBe("inHindi");
    expect(parseCommand("English mein").kind).toBe("inEnglish");
    expect(parseCommand("gujarati ma samjavo").kind).toBe("inGujarati");
    expect(COMMAND_HELP).toMatch(/Hindi mein samjhao/);
  });
});

describe("speaking in the right voice", () => {
  it("detects the language from the script", () => {
    expect(scriptLang("प्रतिशत (percent)")).toBe("hi-IN");
    expect(scriptLang("ટકા એટલે સો માંથી")).toBe("gu-IN");
    expect(scriptLang("Correct! Well done.")).toBeUndefined();
  });
  it("picks a voice for the language, on-device first, then by base language", () => {
    const v = (name: string, lang: string, localService = true, d = false) => ({ name, lang, localService, default: d });
    const voices = [v("Rishi", "en-IN"), v("Google हिन्दी", "hi-IN", false), v("Lekha", "hi-IN"), v("Hindi (IN)", "hi_IN")];
    expect(pickVoice(voices, "hi-IN")?.name).toBe("Lekha");
    expect(pickVoice([v("Rishi", "en-IN"), v("hi", "hi")], "hi-IN")?.name).toBe("hi");
    expect(pickVoice(voices, "gu-IN")).toBeUndefined();
    expect(pickVoice(voices, "hi-IN", "Google हिन्दी")?.name).toBe("Google हिन्दी");
    expect(pickVoice(voices, undefined)).toBeUndefined();
  });
});

describe("Hindi questions and numbers elsewhere", () => {
  it("offline tutor finds the lesson answer for a Hindi question", () => {
    const r = offlineAnswer(lesson, { mode: "ask", text: "प्रतिशत क्या होता है" });
    expect(r.kind).toBe("explanation");
    expect(r.text).toMatch(/percent/i);
  });
  it("Maths Lab understands Hindi numbers", () => {
    expect(labText("पचास प्रतिशत")).toBe("50 percent");
    expect(parsePercent(labText("पचास प्रतिशत"))).toBe(50); // MathsLab runs labText first
  });
});

describe("Gujarati phrases around translated text", () => {
  it("uses Gujarati for the part number, the tip and examples", () => {
    const base = getTranslation("math-percentages", "hi-IN")!;
    const lesson = getLesson("math-percentages")!;
    const gu = { ...base, language: "gu-IN" as const };
    expect(sectionTextLocal(lesson, 0, gu)).toMatch(/^ભાગ 1, 4 માંથી: /);
    expect(sectionTextLocal(lesson, 0, gu)).toContain("આગળ વધવા માટે");
    expect(sectionTextLocal(lesson, 0, gu)).not.toMatch(/^भाग/);
    expect(exampleLocal("intro", gu, 0)).toMatch(/^ઉદાહરણ: /);
  });
  it("switches to Gujarati in Gujarati, and warns about a missing Gujarati voice in English", () => {
    const base = getTranslation("math-percentages", "hi-IN")!;
    const tr = { "gu-IN": { ...base, language: "gu-IN" as const } };
    const m = switchMessage("gu-IN", tr, { hasVoice: true });
    expect(m.switched).toBe(true);
    expect(m.text).toMatch(/^સારું, હવેથી ગુજરાતીમાં/);
    expect(switchMessage("gu-IN", tr, { hasVoice: false }).text).toMatch(/no Gujarati voice/);
  });
});
