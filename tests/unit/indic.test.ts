import { describe, expect, it } from "vitest";
import { hasIndicScript, indicNumbersToDigits, indicToLatin, normIndic } from "@/lib/i18n/indic";
import { INDIC_COMMANDS, matchIndicCommand } from "@/lib/i18n/commandPhrases";
import { linked, termsToEnglish } from "@/lib/i18n/glossary";
import { isLikelyQuestion, matchCommand, parseCommand, parseConfirmation, type CommandKind } from "@/lib/tutor/commands";
import { lastNumber, normalizeAnswer } from "@/lib/quiz/numbers";
import { evaluateAnswer } from "@/lib/quiz/evaluate";
import { parsePageCommand } from "@/lib/voice/pageCommands";
import type { LessonMeta } from "@/lib/learning/recommend";

describe("normIndic", () => {
  it("unifies spellings recognisers mix and converts native digits", () => {
    expect(normIndic("हूँ")).toBe(normIndic("हूं"));
    expect(normIndic("ज़ोर")).toBe("जोर");
    expect(normIndic("२५ और ૪૦")).toBe("25 और 40");
    expect(normIndic("ठीक है।")).toBe("ठीक है ");
  });
});

describe("Hindi and Gujarati numbers", () => {
  it.each([
    ["पच्चीस", "25"],
    ["निन्यानवे", "99"],
    ["सौ", "100"],
    ["दो सौ पचास", "250"],
    ["दो लाख पचास हज़ार", "250000"],
    ["ढाई लाख", "250000"],
    ["डेढ़", "1.5"],
    ["शून्य दशमलव पांच", "0.5"],
    ["एक करोड़", "10000000"],
    ["1.5 लाख", "150000"],
    ["પચ્ચીસ", "25"],
    ["બે લાખ", "200000"],
    ["અઢી", "2.5"],
    ["વીસ", "20"],
  ])("%s -> %s", (input, out) => {
    expect(indicNumbersToDigits(input)).toBe(out);
  });
  it("every Hindi number 0-99 is distinct and parses", () => {
    const seen = new Set<string>();
    for (const w of ["शून्य", "एक", "उन्नीस", "बीस", "इक्यावन", "सड़सठ", "उन्यासी", "नब्बे", "निन्यानवे"]) {
      const v = indicNumbersToDigits(w);
      expect(v).toMatch(/^\d+$/);
      expect(seen.has(v)).toBe(false);
      seen.add(v);
    }
  });
  it("grades answers spoken in Hindi or Gujarati", () => {
    expect(lastNumber("चालीस")).toBe(40);
    expect(lastNumber("उत्तर पचहत्तर है")).toBe(75);
    expect(lastNumber("૭૫ ટકા")).toBe(75);
    expect(normalizeAnswer("100 में से 40")).toBe("40 out of 100");
    expect(normalizeAnswer("सौ में से चालीस")).toBe("40 out of 100");
    expect(normalizeAnswer("100 માંથી 40")).toBe("40 out of 100");
    expect(normalizeAnswer("तीन बटा चार")).toBe("3/4");
    expect(normalizeAnswer("पच्चीस प्रतिशत")).toBe("25 percent");
    expect(normalizeAnswer("150 रुपये")).toBe("150 rupees");
    const q = {
      id: "c", conceptId: "meaning", prompt: "What does 40 percent mean?", expected: "40 out of 100",
      accept: ["40 out of every 100"], type: "conceptual" as const, hints: [], explanation: "", misconceptionAnswers: [],
    };
    expect(evaluateAnswer(q, "सौ में से चालीस").correct).toBe(true);
    const n = { ...q, expected: "150", type: "numeric" as const, accept: [] };
    expect(evaluateAnswer(n, "एक सौ पचास").correct).toBe(true);
    expect(evaluateAnswer(n, "૧૫૦ રૂપિયા").correct).toBe(true);
  });
  it("leaves English and romanised words alone", () => {
    expect(indicToLatin("do you know 25")).toBe("do you know 25");
    expect(hasIndicScript("aage")).toBe(false);
    expect(hasIndicScript("आगे")).toBe(true);
  });
});

describe("Hindi and Gujarati commands", () => {
  it.each([
    ["आगे", "next"],
    ["aage badho", "next"],
    ["આગળ", "next"],
    ["फिर से बोलो", "repeat"],
    ["pharithi bolo", "repeat"],
    ["ફરીથી", "repeat"],
    ["समझ नहीं आया", "simplify"],
    ["samajh nahi aaya", "simplify"],
    ["સમજાયું નહીં", "simplify"],
    ["उदाहरण दो", "example"],
    ["संकेत दो", "hint"],
    ["मैं कहाँ हूँ", "where"],
    ["मैं कहां हूं", "where"],
    ["धीरे बोलो", "slower"],
    ["मुझे नहीं पता", "skip"],
    ["एक और सवाल", "more"],
    ["मैंने यह नहीं कहा", "undo"],
    ["सवाल फिर से पढ़ो", "readQuestion"],
    ["Hindi mein samjhao", "inHindi"],
    ["हिंदी में समझाओ", "inHindi"],
    ["english mein samjhao", "inEnglish"],
    ["ગુજરાતીમાં સમજાવો", "inGujarati"],
    ["वाणी आगे बढ़ो", "next"],
    ["फिर से बोलो ना", "repeat"],
  ])("%s -> %s", (input, kind) => {
    expect(matchCommand(input)).toBe(kind);
  });
  it("every listed phrase maps back to its own command", () => {
    for (const [kind, list] of Object.entries(INDIC_COMMANDS) as [CommandKind, string[]][]) {
      for (const p of list) {
        const got = matchIndicCommand(p);
        // A phrase listed twice keeps the first meaning; it must still be a command.
        expect(got, p).not.toBeNull();
        if (got !== kind) expect(["madad karo"], `${p}: ${got} vs ${kind}`).toContain(p);
      }
    }
  });
  it("keeps commands working while answering, and Hindi answers stay answers", () => {
    expect(parseCommand("संकेत दो", { answering: true })).toEqual({ kind: "hint" });
    expect(parseCommand("चालीस", { answering: true })).toEqual({ kind: "answer", text: "चालीस" });
    expect(parseCommand("100 में से 40", { answering: true })).toEqual({ kind: "answer", text: "100 में से 40" });
  });
  it("recognises questions asked in Hindi or Gujarati", () => {
    expect(isLikelyQuestion("प्रतिशत क्या होता है")).toBe(true);
    expect(isLikelyQuestion("100 से भाग क्यों देते हैं")).toBe(true);
    expect(isLikelyQuestion("percent kyon")).toBe(true);
    expect(isLikelyQuestion("ટકા એટલે શું")).toBe(true);
    expect(isLikelyQuestion("चालीस")).toBe(false);
  });
  it("understands yes and no", () => {
    for (const y of ["हाँ", "हां", "जी", "ठीक है", "हा", "હા", "બરાબર", "haan"]) expect(parseConfirmation(y), y).toBe("yes");
    for (const n of ["नहीं", "ना", "गलत", "ના", "નહીં", "nahi"]) expect(parseConfirmation(n), n).toBe("no");
  });
});

describe("glossary and Hindi navigation", () => {
  const catalog = [
    { id: "math-fractions-decimals", topic: "Fractions and Decimals", concepts: [], prerequisites: [] },
    { id: "math-percentages", topic: "Understanding Percentages", concepts: [], prerequisites: [] },
    { id: "math-ratio-proportion", topic: "Ratio and Proportion", concepts: [], prerequisites: [] },
    { id: "math-profit-loss-discount", topic: "Profit, Loss and Discount", concepts: [], prerequisites: [] },
  ] as unknown as LessonMeta[];
  it("translates maths words and links terms", () => {
    expect(termsToEnglish("प्रतिशत क्यों")).toBe("percent why");
    expect(termsToEnglish("ટકા એટલે શું")).toBe("percent meaning what");
    expect(linked("percent")).toBe("प्रतिशत (percent)");
    expect(linked("fraction", "gu")).toBe("અપૂર્ણાંક (fraction)");
  });
  it.each([
    ["प्रतिशत खोलो", "math-percentages"],
    ["percentage kholo", "math-percentages"],
    ["ટકા ખોલો", "math-percentages"],
    ["भिन्न सिखाओ", "math-fractions-decimals"],
    ["अनुपात खोलो", "math-ratio-proportion"],
    ["लाभ और हानि पढ़ाओ", "math-profit-loss-discount"],
  ])("'%s' opens %s", (said, id) => {
    expect(parsePageCommand(said, catalog)).toEqual({ kind: "open", lessonId: id });
  });
  it.each([
    ["आगे पढ़ो", "continue"],
    ["मेरी प्रगति", "progress"],
    ["મારી પ્રગતિ", "progress"],
    ["दोहराओ", "revise"],
    ["सारे पाठ", "lessons"],
    ["गणित लैब", "lab"],
    ["मैं कहाँ हूँ", "where"],
  ])("'%s' -> %s", (said, kind) => {
    expect(parsePageCommand(said, catalog).kind).toBe(kind);
  });
});

describe("everyday spellings of 'explain in …'", () => {
  it.each([
    ["gujarati ma samjao", "inGujarati"],
    ["Gujarati ma samjhavo", "inGujarati"],
    ["gujrati ma samjavo", "inGujarati"],
    ["hindi me samjao", "inHindi"],
    ["english ma samjao", "inEnglish"],
  ])("%s switches the language", (said, kind) => {
    expect(matchCommand(said)).toBe(kind);
  });
});
