// Maths words in English, Hindi and Gujarati. Used to keep English terms
// linked in Hindi explanations ("प्रतिशत (percent)"), to understand topic
// names spoken in Hindi or Gujarati ("प्रतिशत खोलो"), and to match questions
// asked in Hindi against the lesson's English FAQ when no AI is available.
//
// Experimental: needs review by native speakers and maths teachers.

import { normIndic } from "./indic";

export interface Term {
  en: string;
  hi: string[];
  gu: string[];
  /** Romanised forms students type or en-IN recognisers return. */
  latin?: string[];
}

export const GLOSSARY: Term[] = [
  { en: "percent", hi: ["प्रतिशत", "परसेंट", "फीसदी"], gu: ["ટકા", "પ્રતિશત", "ટકાવારી"], latin: ["pratishat", "takaa", "taka", "takavari"] },
  { en: "percentage", hi: ["प्रतिशतता"], gu: ["ટકાવારી"], latin: [] },
  { en: "fraction", hi: ["भिन्न"], gu: ["અપૂર્ણાંક"], latin: ["bhinn", "bhinna", "apurnank"] },
  { en: "decimal", hi: ["दशमलव"], gu: ["દશાંશ"], latin: ["dashamlav", "dashansh"] },
  { en: "ratio", hi: ["अनुपात"], gu: ["ગુણોત્તર"], latin: ["anupaat", "anupat", "gunottar"] },
  { en: "proportion", hi: ["समानुपात"], gu: ["પ્રમાણ"], latin: ["samanupaat", "praman"] },
  { en: "profit", hi: ["लाभ", "मुनाफा", "फायदा"], gu: ["નફો"], latin: ["laabh", "labh", "munafa", "nafo"] },
  { en: "loss", hi: ["हानि", "नुकसान", "घाटा"], gu: ["ખોટ", "નુકસાન"], latin: ["haani", "nuksaan", "ghaata", "khot"] },
  { en: "discount", hi: ["छूट"], gu: ["વળતર", "ડિસ્કાઉન્ટ"], latin: ["chhoot", "chhut", "valtar"] },
  { en: "rational number", hi: ["परिमेय संख्या", "परिमेय"], gu: ["સંમેય સંખ્યા", "સંમેય"], latin: ["parimey", "sanmey"] },
  { en: "integer", hi: ["पूर्णांक"], gu: ["પૂર્ણાંક"], latin: ["purnank"] },
  { en: "negative", hi: ["ऋणात्मक", "ऋण"], gu: ["ઋણ"], latin: ["rinatmak"] },
  { en: "reciprocal", hi: ["व्युत्क्रम"], gu: ["વ્યસ્ત"], latin: ["vyutkram"] },
  { en: "equation", hi: ["समीकरण"], gu: ["સમીકરણ"], latin: ["samikaran"] },
  { en: "area", hi: ["क्षेत्रफल"], gu: ["ક્ષેત્રફળ"], latin: ["kshetrafal", "shetrafal"] },
  { en: "perimeter", hi: ["परिमाप", "परिधि"], gu: ["પરિમિતિ"], latin: ["parimap", "parimiti"] },
  { en: "volume", hi: ["आयतन"], gu: ["ઘનફળ"], latin: ["aaytan", "ghanfal"] },
  { en: "triangle", hi: ["त्रिभुज"], gu: ["ત્રિકોણ"], latin: ["tribhuj", "trikon"] },
  { en: "trapezium", hi: ["समलंब"], gu: ["સમલંબ"], latin: ["samlamb"] },
  { en: "cuboid", hi: ["घनाभ"], gu: ["લંબઘન"], latin: ["ghanabh"] },
  { en: "mensuration", hi: ["क्षेत्रमिति"], gu: ["માપન"], latin: ["kshetramiti"] },
  { en: "numerator", hi: ["अंश"], gu: ["અંશ"], latin: ["ansh"] },
  { en: "denominator", hi: ["हर"], gu: ["છેદ"], latin: ["chhed"] },
  { en: "equivalent", hi: ["तुल्य", "समतुल्य"], gu: ["સમાન", "સમતુલ્ય"], latin: ["tulya", "samtulya"] },
  { en: "divide", hi: ["भाग"], gu: ["ભાગાકાર"], latin: ["bhaag", "bhagakar"] },
  { en: "multiply", hi: ["गुणा"], gu: ["ગુણાકાર"], latin: ["guna", "gunakar"] },
  { en: "hundred", hi: ["सौ"], gu: ["સો"], latin: ["sau"] },
  { en: "cost price", hi: ["क्रय मूल्य"], gu: ["પડતર કિંમત"], latin: ["kray mulya", "padtar kimat"] },
  { en: "selling price", hi: ["विक्रय मूल्य"], gu: ["વેચાણ કિંમત"], latin: ["vikray mulya", "vechan kimat"] },
  { en: "simplest form", hi: ["सरलतम रूप"], gu: ["અતિસંક્ષિપ્ત સ્વરૂપ"], latin: ["saraltam roop"] },
  { en: "why", hi: ["क्यों", "क्यूं"], gu: ["શા માટે", "કેમ"], latin: ["kyon", "kyun", "kyu", "kem"] },
  { en: "how", hi: ["कैसे"], gu: ["કેવી રીતે"], latin: ["kaise", "kevi rite"] },
  { en: "what", hi: ["क्या"], gu: ["શું"], latin: ["kya", "shu"] },
  { en: "meaning", hi: ["मतलब", "अर्थ"], gu: ["અર્થ", "એટલે"], latin: ["matlab", "arth", "etle"] },
];

const LOOKUP: [RegExp, string][] = GLOSSARY.flatMap((t) =>
  [...t.hi, ...t.gu, ...(t.latin ?? [])]
    .sort((a, b) => b.length - a.length)
    .map((w) => [new RegExp(`(?:^|(?<=\\s))${normIndic(w).replace(/\s+/g, "\\s+")}(?=\\s|$|[?.,!])`, "giu"), t.en] as [RegExp, string]),
);

/** "प्रतिशत क्यों" -> "percent why": maths words to English, the rest unchanged. */
export function termsToEnglish(text: string): string {
  let s = normIndic(text.toLowerCase());
  for (const [re, en] of LOOKUP) s = s.replace(re, en);
  return s;
}

/** "प्रतिशत (percent)": the Hindi term with its English name, for explanations. */
export function linked(en: string, lang: "hi" | "gu" = "hi"): string {
  const t = GLOSSARY.find((x) => x.en === en);
  const local = t?.[lang][0];
  return local ? `${local} (${en})` : en;
}
