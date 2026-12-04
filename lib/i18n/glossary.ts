// Maths, science and AI words in English, Hindi and Gujarati. Used to keep English terms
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
  // Class 9 and 10 mathematics
  { en: "polynomial", hi: ["बहुपद"], gu: ["બહુપદી"], latin: ["bahupad", "bahupadi"] },
  { en: "mean", hi: ["माध्य", "औसत"], gu: ["મધ્યક", "સરેરાશ"], latin: ["madhya", "ausat", "madhyak", "sarerash"] },
  { en: "median", hi: ["माध्यिका"], gu: ["મધ્યસ્થ"], latin: ["madhyika", "madhyasth"] },
  { en: "mode", hi: ["बहुलक"], gu: ["બહુલક"], latin: ["bahulak"] },
  { en: "bar chart", hi: ["दंड आलेख"], gu: ["સ્તંભાલેખ"], latin: ["dand alekh", "stambhalekh"] },
  { en: "range", hi: ["परिसर"], gu: ["વિસ્તાર"], latin: ["parisar", "vistar"] },
  { en: "quadratic", hi: ["द्विघात", "द्विघाती"], gu: ["દ્વિઘાત"], latin: ["dvighat", "dwighat"] },
  { en: "trigonometry", hi: ["त्रिकोणमिति"], gu: ["ત્રિકોણમિતિ"], latin: ["trikonmiti"] },
  { en: "hypotenuse", hi: ["कर्ण"], gu: ["કર્ણ"], latin: ["karn", "karna"] },
  { en: "coordinate geometry", hi: ["निर्देशांक ज्यामिति"], gu: ["યામ ભૂમિતિ"], latin: ["nirdeshank jyamiti", "yaam bhumiti"] },
  { en: "coordinates", hi: ["निर्देशांक"], gu: ["યામ"], latin: ["nirdeshank"] },
  { en: "slope", hi: ["ढलान", "प्रवणता"], gu: ["ઢાળ"], latin: ["dhalan", "dhaal"] },
  { en: "axis", hi: ["अक्ष"], gu: ["અક્ષ"], latin: ["aksh"] },
  { en: "discriminant", hi: ["विविक्तकर"], gu: ["વિવેચક"], latin: ["vivikatkar"] },
  { en: "midpoint", hi: ["मध्य बिंदु"], gu: ["મધ્યબિંદુ"], latin: ["madhya bindu"] },
  // Science (Class 8, NCERT Curiosity)
  { en: "non-contact", hi: ["असंपर्क", "गैर संपर्क", "बिना संपर्क"], gu: ["બિન-સંપર્ક", "બિનસંપર્ક", "અસંપર્ક"], latin: ["asampark", "gair sampark", "bin sampark"] },
  { en: "contact", hi: ["संपर्क"], gu: ["સંપર્ક"], latin: ["sampark"] },
  { en: "force", hi: ["बल"], gu: ["બળ"], latin: ["bal"] },
  { en: "push", hi: ["धक्का", "धकेलना"], gu: ["ધક્કો", "ધકેલવું"], latin: ["dhakka", "dhakko"] },
  { en: "pull", hi: ["खिंचाव", "खींचना"], gu: ["ખેંચાણ", "ખેંચવું"], latin: ["khinchna", "khenchvu"] },
  { en: "friction", hi: ["घर्षण"], gu: ["ઘર્ષણ"], latin: ["gharshan"] },
  { en: "gravity", hi: ["गुरुत्वाकर्षण", "गुरुत्व"], gu: ["ગુરુત્વાકર્ષણ"], latin: ["gurutvakarshan"] },
  { en: "speed", hi: ["चाल", "गति"], gu: ["ઝડપ", "ગતિ"], latin: ["chaal", "gati", "jhadap"] },
  { en: "direction", hi: ["दिशा"], gu: ["દિશા"], latin: ["disha"] },
  { en: "shape", hi: ["आकार", "आकृति"], gu: ["આકાર"], latin: ["aakaar", "akar"] },
  { en: "pressure", hi: ["दाब", "दबाव"], gu: ["દબાણ"], latin: ["daab", "dabav", "dabaan"] },
  { en: "element", hi: ["तत्व", "तत्त्व"], gu: ["તત્વ"], latin: ["tatva", "tattva"] },
  { en: "compound", hi: ["यौगिक"], gu: ["સંયોજન"], latin: ["yaugik", "sanyojan"] },
  { en: "mixture", hi: ["मिश्रण"], gu: ["મિશ્રણ"], latin: ["mishran"] },
  { en: "filtration", hi: ["छानना", "निस्यंदन"], gu: ["ગાળણ"], latin: ["chhanna", "galan"] },
  { en: "evaporation", hi: ["वाष्पन", "वाष्पीकरण"], gu: ["બાષ્પીભવન"], latin: ["vashpan", "bashpibhavan"] },
  // Electricity: "electromagnet" before "magnet" and "electricity", "insulator" before "conductor".
  { en: "electromagnet", hi: ["विद्युत चुंबक", "विद्युत-चुंबक"], gu: ["વિદ્યુત ચુંબક", "વિદ્યુતચુંબક"], latin: ["vidyut chumbak"] },
  { en: "magnet", hi: ["चुंबक"], gu: ["ચુંબક"], latin: ["chumbak"] },
  { en: "electricity", hi: ["विद्युत", "बिजली"], gu: ["વીજળી", "વિદ્યુત"], latin: ["bijli", "vijli", "vidyut"] },
  { en: "circuit", hi: ["परिपथ", "सर्किट"], gu: ["પરિપથ", "સર્કિટ"], latin: ["paripath"] },
  { en: "insulator", hi: ["कुचालक", "विद्युतरोधी"], gu: ["અવાહક"], latin: ["kuchalak", "avahak"] },
  { en: "conductor", hi: ["चालक"], gu: ["વાહક"], latin: ["chalak", "vahak"] },
  { en: "fuse", hi: ["फ्यूज़", "फ्यूज"], gu: ["ફ્યૂઝ", "ફ્યુઝ"], latin: [] },
  // Artificial Intelligence (CBSE 417)
  { en: "artificial intelligence", hi: ["कृत्रिम बुद्धिमत्ता", "कृत्रिम बुद्धि"], gu: ["કૃત્રિમ બુદ્ધિ", "કૃત્રિમ બુદ્ધિમત્તા"], latin: ["kritrim buddhi"] },
  { en: "computer vision", hi: ["कंप्यूटर विज़न", "कंप्यूटर दृष्टि"], gu: ["કમ્પ્યુટર વિઝન"], latin: [] },
  { en: "natural language processing", hi: ["प्राकृतिक भाषा प्रसंस्करण"], gu: ["પ્રાકૃતિક ભાષા પ્રક્રિયા"], latin: [] },
  { en: "sentiment analysis", hi: ["भावना विश्लेषण", "सेंटिमेंट एनालिसिस"], gu: ["લાગણી વિશ્લેષણ", "સેન્ટિમેન્ટ એનાલિસિસ"], latin: [] },
  { en: "chatbot", hi: ["चैटबॉट", "चैटबोट"], gu: ["ચેટબૉટ", "ચેટબોટ"], latin: [] },
  { en: "stopwords", hi: ["स्टॉपवर्ड्स", "स्टॉप वर्ड्स"], gu: ["સ્ટોપવર્ડ્સ", "સ્ટૉપવર્ડ્સ"], latin: [] },
  { en: "stemming", hi: ["स्टेमिंग"], gu: ["સ્ટેમિંગ"], latin: [] },
  { en: "token", hi: ["टोकन"], gu: ["ટોકન"], latin: [] },
  { en: "bias", hi: ["पक्षपात", "पूर्वाग्रह"], gu: ["પક્ષપાત", "પૂર્વગ્રહ"], latin: ["pakshpaat"] },
  { en: "privacy", hi: ["निजता", "गोपनीयता"], gu: ["ગોપનીયતા"], latin: ["nijta"] },
  { en: "accuracy", hi: ["सटीकता", "शुद्धता"], gu: ["ચોકસાઈ"], latin: ["sateekta", "choksai"] },
  // Two-word terms before "data", so "ट्रेनिंग डेटा" becomes "training data", not "ट्रेनिंग data".
  { en: "training data", hi: ["ट्रेनिंग डेटा", "ट्रेनिंग डाटा", "प्रशिक्षण डेटा"], gu: ["ટ્રેનિંગ ડેટા"], latin: [] },
  { en: "testing data", hi: ["टेस्टिंग डेटा", "टेस्टिंग डाटा", "परीक्षण डेटा"], gu: ["ટેસ્ટિંગ ડેટા"], latin: [] },
  { en: "data", hi: ["डेटा", "डाटा"], gu: ["ડેટા"], latin: [] },
  { en: "true positive", hi: ["ट्रू पॉज़िटिव", "ट्रू पॉजिटिव"], gu: ["ટ્રુ પોઝિટિવ"], latin: [] },
  { en: "true negative", hi: ["ट्रू नेगेटिव"], gu: ["ટ્રુ નેગેટિવ"], latin: [] },
  { en: "false positive", hi: ["फ़ॉल्स पॉज़िटिव", "फॉल्स पॉजिटिव", "झूठा अलार्म"], gu: ["ફોલ્સ પોઝિટિવ"], latin: [] },
  { en: "false negative", hi: ["फ़ॉल्स नेगेटिव", "फॉल्स नेगेटिव"], gu: ["ફોલ્સ નેગેટિવ"], latin: [] },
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
