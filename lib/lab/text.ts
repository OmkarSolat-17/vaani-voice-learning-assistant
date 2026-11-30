// Literal normalisation for lab commands: number words to digits and spoken
// fractions to a/b ("two thirds" -> "2/3", "three over four" -> "3/4").
// Unlike normalizeAnswer it never reads "50 to 50" as a ratio or "4 and 2/3"
// as a mixed number, because lab commands use those words literally.

import { stripDigitCommas, wordsToDigits } from "@/lib/quiz/numbers";
import { indicToLatin } from "@/lib/i18n/indic";

const DEN: Record<string, number> = {
  half: 2, halves: 2, third: 3, thirds: 3, quarter: 4, quarters: 4, fourth: 4, fourths: 4,
  fifth: 5, fifths: 5, sixth: 6, sixths: 6, seventh: 7, sevenths: 7, eighth: 8, eighths: 8,
  ninth: 9, ninths: 9, tenth: 10, tenths: 10, eleventh: 11, elevenths: 11, twelfth: 12, twelfths: 12,
  hundredth: 100, hundredths: 100,
};
const DEN_RE = new RegExp(`\\b(\\d+) (${Object.keys(DEN).join("|")})\\b`, "g");

export function labText(raw: string): string {
  // Hindi/Gujarati numbers and words first ("पचास प्रतिशत" -> "50 percent").
  return wordsToDigits(stripDigitCommas(indicToLatin(raw.toLowerCase())).replace(/[,;]/g, " "))
    .replace(/\b(?:a|an) (half|third|quarter|fourth|fifth|sixth|eighth|tenth)\b/g, "1 $1")
    .replace(DEN_RE, (_, n: string, w: string) => `${n}/${DEN[w]}`)
    .replace(/\b(\d+) (?:over|upon) (\d+)\b/g, "$1/$2")
    .replace(/\s+/g, " ")
    .trim();
}
