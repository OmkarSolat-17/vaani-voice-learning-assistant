// Hindi and Gujarati input: what Chrome's hi-IN / gu-IN speech recognisers (and
// students typing in Devanagari or Gujarati script) actually produce. Turns
// native digits and number words into ASCII digits and maps answer phrases to
// the English forms the grader understands. Romanised Hindi number words are
// NOT converted ("do" is also English); recognisers write those as digits.
//
// Experimental: word lists need review by native speakers (see docs/LANGUAGES.md).

/** Spelling variants that recognisers mix: nuqta, chandrabindu, danda, ZWJ/ZWNJ. */
export function normIndic(s: string): string {
  return s
    .normalize("NFC")
    .replace(/[\u093C\u0ABC]/g, "") // nuqta (ज़ -> ज)
    .replace(/\u0901/g, "\u0902") // chandrabindu -> anusvara (हूँ -> हूं)
    .replace(/\u0A81/g, "\u0A82")
    .replace(/[\u0964\u0965]/g, " ") // । ॥
    .replace(/[\u200C\u200D]/g, "")
    .replace(/[\u0966-\u096F]/g, (d) => String(d.charCodeAt(0) - 0x0966)) // ०-९
    .replace(/[\u0AE6-\u0AEF]/g, (d) => String(d.charCodeAt(0) - 0x0ae6)); // ૦-૯
}

const HI_UNITS = [
  "शून्य", "एक", "दो", "तीन", "चार", "पांच", "छह", "सात", "आठ", "नौ",
  "दस", "ग्यारह", "बारह", "तेरह", "चौदह", "पंद्रह", "सोलह", "सत्रह", "अठारह", "उन्नीस",
  "बीस", "इक्कीस", "बाईस", "तेईस", "चौबीस", "पच्चीस", "छब्बीस", "सत्ताईस", "अट्ठाईस", "उनतीस",
  "तीस", "इकतीस", "बत्तीस", "तैंतीस", "चौंतीस", "पैंतीस", "छत्तीस", "सैंतीस", "अड़तीस", "उनतालीस",
  "चालीस", "इकतालीस", "बयालीस", "तैंतालीस", "चवालीस", "पैंतालीस", "छियालीस", "सैंतालीस", "अड़तालीस", "उनचास",
  "पचास", "इक्यावन", "बावन", "तिरपन", "चौवन", "पचपन", "छप्पन", "सत्तावन", "अट्ठावन", "उनसठ",
  "साठ", "इकसठ", "बासठ", "तिरसठ", "चौंसठ", "पैंसठ", "छियासठ", "सड़सठ", "अड़सठ", "उनहत्तर",
  "सत्तर", "इकहत्तर", "बहत्तर", "तिहत्तर", "चौहत्तर", "पचहत्तर", "छिहत्तर", "सतहत्तर", "अठहत्तर", "उन्यासी",
  "अस्सी", "इक्यासी", "बयासी", "तिरासी", "चौरासी", "पचासी", "छियासी", "सत्तासी", "अट्ठासी", "नवासी",
  "नब्बे", "इक्यानवे", "बानवे", "तिरानवे", "चौरानवे", "पचानवे", "छियानवे", "सत्तानवे", "अट्ठानवे", "निन्यानवे",
];

/** Gujarati: 0–20, the tens and common values only (needs native review before extending). */
const GU_WORDS: Record<string, number> = {
  "શૂન્ય": 0, "એક": 1, "બે": 2, "ત્રણ": 3, "ચાર": 4, "પાંચ": 5, "છ": 6, "સાત": 7, "આઠ": 8, "નવ": 9,
  "દસ": 10, "અગિયાર": 11, "બાર": 12, "તેર": 13, "ચૌદ": 14, "પંદર": 15, "સોળ": 16, "સત્તર": 17, "અઢાર": 18, "ઓગણીસ": 19,
  "વીસ": 20, "પચ્ચીસ": 25, "ત્રીસ": 30, "ચાલીસ": 40, "પચાસ": 50, "સાઠ": 60, "સિત્તેર": 70, "પંચોતેર": 75, "એંસી": 80, "નેવું": 90,
};

const UNIT_WORDS: Record<string, number> = { ...GU_WORDS };
HI_UNITS.forEach((w, i) => (UNIT_WORDS[normIndic(w)] = i));
Object.assign(UNIT_WORDS, { [normIndic("छः")]: 6, [normIndic("छे")]: 6, [normIndic("पाँच")]: 5 });

const HUNDRED = new Set(["सौ", "સો"]);
const SCALE_WORDS: Record<string, number> = {
  [normIndic("हज़ार")]: 1_000, "हजार": 1_000, "હજાર": 1_000,
  "लाख": 100_000, "લાખ": 100_000,
  [normIndic("करोड़")]: 10_000_000, "करोड": 10_000_000, "કરોડ": 10_000_000,
};
/** Whole-word values: half, one and a half, two and a half. */
const SPECIAL: Record<string, string> = {
  "आधा": "1/2", "आधी": "1/2", "અડધું": "1/2", "અડધો": "1/2",
  [normIndic("डेढ़")]: "1.5", "દોઢ": "1.5",
  [normIndic("ढाई")]: "2.5", "અઢી": "2.5",
  // quarter and three quarters, as the percentages lesson teaches them
  "પા": "1/4", "पाव": "1/4", "પોણું": "3/4", "પોણો": "3/4", "पौना": "3/4", "पौन": "3/4",
};
const POINT = new Set(["दशमलव", "દશાંશ", "पॉइंट", "पोइंट"]);

const isNum = (w: string) => w in UNIT_WORDS || HUNDRED.has(w) || w in SCALE_WORDS || /^\d+(?:\.\d+)?$/.test(w);

/** "दो लाख पचास हज़ार" -> "250000"; "शून्य दशमलव पांच" -> "0.5"; "ढाई लाख" -> "250000". */
export function indicNumbersToDigits(text: string): string {
  const t = normIndic(text).split(/\s+/).filter(Boolean);
  const out: string[] = [];
  let i = 0;
  while (i < t.length) {
    const w = t[i];
    if (w in SPECIAL && !(t[i + 1] in SCALE_WORDS) && !HUNDRED.has(t[i + 1] ?? "")) {
      out.push(SPECIAL[w]);
      i++;
      continue;
    }
    // "सौ" or "હજાર" on its own is a number at the start, or after a word ("દર સો માંથી 40").
    const native = w in UNIT_WORDS || w in SPECIAL || ((HUNDRED.has(w) || w in SCALE_WORDS) && !/^\d/.test(out.at(-1) ?? ""));
    const digitsThenScale = /^\d+(?:\.\d+)?$/.test(w) && (HUNDRED.has(t[i + 1] ?? "") || (t[i + 1] ?? "") in SCALE_WORDS);
    if (!native && !digitsThenScale) {
      out.push(w);
      i++;
      continue;
    }
    let total = 0;
    let current = 0;
    while (i < t.length && (isNum(t[i]) || t[i] in SPECIAL)) {
      const x = t[i];
      if (/^\d+(?:\.\d+)?$/.test(x)) {
        if (!(HUNDRED.has(t[i + 1] ?? "") || (t[i + 1] ?? "") in SCALE_WORDS) && (total || current)) break;
        current += Number(x);
      } else if (x in SPECIAL) current += Number(SPECIAL[x]);
      else if (x in UNIT_WORDS) current += UNIT_WORDS[x];
      else if (HUNDRED.has(x)) current = (current || 1) * 100;
      else {
        total += (current || 1) * SCALE_WORDS[x];
        current = 0;
      }
      i++;
    }
    let num = String(Math.round((total + current) * 1e6) / 1e6);
    if (POINT.has(t[i] ?? "")) {
      i++;
      let dec = "";
      while (i < t.length && (t[i] in UNIT_WORDS && UNIT_WORDS[t[i]] < 10 || /^\d$/.test(t[i]))) {
        dec += /^\d$/.test(t[i]) ? t[i] : String(UNIT_WORDS[t[i]]);
        i++;
      }
      if (dec) num = `${num.split(".")[0]}.${dec}`;
    }
    out.push(num);
  }
  return out.join(" ");
}

/** Answer phrases -> English the grader knows. Run after indicNumbersToDigits. */
const PHRASES: [RegExp, string][] = [
  // "100 में से 40" = 40 out of 100 (order is reversed in Hindi and Gujarati)
  [/(\d+(?:\.\d+)?)\s*(?:में से|मे से)\s*(\d+(?:\.\d+)?)/g, "$2 out of $1"],
  [/(\d+(?:\.\d+)?)\s*માંથી\s*(\d+(?:\.\d+)?)/g, "$2 out of $1"],
  [/(\d+)\s*(?:बटा|बटे|ભાગ્યા|બટા|બટે|બટ્ટા)\s*(\d+)/g, "$1/$2"],
  // "ત્રણ ચતુર્થાંશ" = 3/4, "एक चौथाई" = 1/4, "एक तिहाई" = 1/3
  [/(\d+)\s*(?:ચતુર્થાંશ|चौथाई|चतुर्थांश)/g, "$1/4"],
  [/(\d+)\s*(?:તૃતીયાંશ|तिहाई|तृतीयांश)/g, "$1/3"],
  // "100 માંથી" with nothing after, "દર 100 એ", "हर 100 में": out of / per hundred
  [/(?:^|\s)(?:દર|हर|प्रति)\s*100\s*(?:એ|પર|માં|માંથી|में|पर|में से)?(?=\s|$)/g, " per hundred "],
  [/(?:^|\s)100\s*(?:માંથી|में से|मे से)(?=\s*$)/g, " out of 100 "],
  // an answer that starts "ઓછા 3" or "ऋण 3" is minus 3
  [/^\s*(?:ઓછા|ऋण|ઋણ)\s+(?=\d)/, " minus "],
  [/(\d+)\s*(?:अनुपात|ઇઝ ટુ|का अनुपात)\s*(\d+)/g, "$1:$2"],
  [/(?:प्रतिशत|परसेंट|फीसदी|ટકા|પ્રતિશત|પરસેન્ટ)/g, " percent "],
  [/(?:रुपये|रुपए|रुपया|रुपयों|રૂપિયા|રૂપિયો)/g, " rupees "],
  [/(?:^|\s)(?:हां|हाँ|जी हां|जी|सही|ठीक है|બરાબર|હા|હાં|સાચું)(?=\s|$)/g, " yes "],
  [/(?:^|\s)(?:नहीं|नही|ना|गलत|ના|નહીં|નહિ|ખોટું)(?=\s|$)/g, " no "],
  [/(?:^|\s)(?:माइनस|माईनस|માઈનસ|માઇનસ)(?=\s|$)/g, " minus "],
  [/(?:^|\s)(?:बहुत सारे|बहुत से|अनेक|कई|ઘણા બધા|ઘણાં|ઘણા|અનેક)(?=\s|$)/g, " many "],
  [/(?:^|\s)(?:नीचे|નીચે)(?=\s|$)/g, " down "],
  [/(?:^|\s)(?:ऊपर|उपर|ઉપર)(?=\s|$)/g, " up "],
];

/** Full input normalisation for grading: digits, number words, phrases. */
export function indicToLatin(text: string): string {
  if (!/[\u0900-\u097F\u0A80-\u0AFF]/.test(text)) return text;
  // "સોમાંથી", "સોએ": split the hundred off so it is read as a number.
  let s = indicNumbersToDigits(text.replace(/સો(માંથી|એ|માં)(?=\s|$)/g, "સો $1"));
  for (const [re, to] of PHRASES) s = s.replace(re, to);
  return s.replace(/\s+/g, " ").trim();
}

export const hasIndicScript = (s: string) => /[\u0900-\u097F\u0A80-\u0AFF]/.test(s);

/**
 * The language to speak a text in, from its script: Devanagari → hi-IN,
 * Gujarati → gu-IN, otherwise undefined (use the student's setting). Mixed
 * text such as "प्रतिशत (percent)" goes to the Indian voice, which reads the
 * English words too.
 */
export function scriptLang(s: string): "hi-IN" | "gu-IN" | undefined {
  const gu = (s.match(/[\u0A80-\u0AFF]/g) ?? []).length;
  const hi = (s.match(/[\u0900-\u097F]/g) ?? []).length;
  if (!gu && !hi) return undefined;
  return gu > hi ? "gu-IN" : "hi-IN";
}
