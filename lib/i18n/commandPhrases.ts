// Hindi / Hinglish and Gujarati phrases for every lesson command, in Latin
// letters (how students type, and what en-IN recognisers often return) and in
// native script (what hi-IN / gu-IN recognisers return). Matching is on the
// whole utterance, like the English commands.
//
// Experimental: lists need review by native speakers (see docs/LANGUAGES.md).

import type { CommandKind } from "@/lib/tutor/commands";
import { normIndic } from "./indic";

export const INDIC_COMMANDS: Partial<Record<CommandKind, string[]>> = {
  next: [
    "aage", "aage badho", "aage chalo", "agla", "agla section", "chalo", "chalo aage", "theek hai aage",
    "आगे", "आगे बढ़ो", "आगे चलो", "अगला", "अगला भाग", "चलो", "चलो आगे",
    "aagal", "aagal vadho", "aagal chalo", "aagal vadhiye",
    "આગળ", "આગળ વધો", "આગળ ચાલો", "આગળ વધીએ", "ચાલો આગળ",
  ],
  repeat: [
    "phir se", "phir se bolo", "fir se", "fir se bolo", "dobara", "dobara bolo", "ek baar aur", "kya kaha",
    "फिर से", "फिर से बोलो", "दोबारा", "दोबारा बोलो", "एक बार और", "क्या कहा", "फिर से बोलिए",
    "pharithi", "pharithi bolo", "farithi", "farithi bolo", "fari bolo",
    "ફરીથી", "ફરીથી બોલો", "ફરી બોલો", "શું કહ્યું", "ફરી એક વાર",
  ],
  readQuestion: [
    "sawal phir se", "sawal dobara", "sawal phir se padho", "prashna fari vaancho",
    "सवाल फिर से", "सवाल दोबारा", "सवाल फिर से पढ़ो", "प्रश्न फिर से पढ़ो",
    "પ્રશ્ન ફરી વાંચો", "સવાલ ફરીથી",
  ],
  simplify: [
    "samajh nahi aaya", "samajh nahin aaya", "samjha nahi", "samjhi nahi", "aasaan karo", "asaan karo", "saral karo",
    "आसान भाषा में", "समझ नहीं आया", "समझ नही आया", "समझा नहीं", "समझी नहीं", "आसान करो", "सरल करो", "आसान भाषा में समझाओ",
    "samjanu nahi", "samjayu nahi", "samaj na padi", "saral rite samjavo",
    "સમજાયું નહીં", "સમજાયું નહિ", "સમજ ન પડી", "સરળ કરો", "સરળ રીતે સમજાવો",
  ],
  example: [
    "udaharan", "udaharan do", "example do", "misaal do", "ek example do", "udaharan aapo", "dakhlo aapo",
    "उदाहरण", "उदाहरण दो", "उदाहरण दीजिए", "एक उदाहरण दो", "मिसाल दो",
    "ઉદાહરણ", "ઉદાહરણ આપો", "દાખલો", "દાખલો આપો",
  ],
  hint: [
    "sanket", "sanket do", "hint do", "madad karo", "thodi madad",
    "संकेत", "संकेत दो", "मदद करो", "थोड़ी मदद", "हिंट दो",
    "sanket aapo", "madad karo",
    "સંકેત", "સંકેત આપો", "મદદ કરો", "થોડી મદદ",
  ],
  back: [
    "peeche", "peeche jao", "pichla", "wapas jao",
    "पीछे", "पीछे जाओ", "पिछला", "वापस जाओ", "पिछला भाग",
    "paachhal", "pachhal jao", "paachha jao",
    "પાછળ", "પાછળ જાઓ", "પાછા જાઓ",
  ],
  where: [
    "main kahan hoon", "hum kahan hain", "main kaha hu", "hu kya chhu",
    "मैं कहां हूं", "मैं कहाँ हूँ", "हम कहां हैं", "हम कहाँ हैं",
    "હું ક્યાં છું", "આપણે ક્યાં છીએ",
  ],
  pause: [
    "ruko", "ek minute", "ruk jao", "thobho", "ek minit",
    "रुको", "रुकिए", "रुक जाओ", "एक मिनट",
    "થોભો", "ઊભા રહો", "એક મિનિટ",
  ],
  resume: [
    "chalu karo", "jaari rakho", "chalu rakho",
    "चालू करो", "जारी रखो",
    "ચાલુ કરો", "ચાલુ રાખો",
  ],
  stop: [
    "band karo", "bas", "chup", "bandh karo",
    "बंद करो", "बस", "चुप", "बस करो",
    "બંધ કરો", "બસ",
  ],
  quiz: [
    "quiz shuru karo", "test lo", "mera test lo", "meri pariksha lo", "maari pariksha lo",
    "क्विज", "क्विज़ शुरू करो", "टेस्ट लो", "मेरा टेस्ट लो", "मेरी परीक्षा लो",
    "ક્વિઝ", "મારી પરીક્ષા લો", "ટેસ્ટ લો",
  ],
  help: [
    "madad", "main kya bol sakta hoon", "main kya bol sakti hoon", "hu shu boli shaku",
    "मदद", "मैं क्या बोल सकता हूं", "मैं क्या बोल सकती हूं", "क्या बोलूं",
    "મદદ", "હું શું બોલી શકું",
  ],
  slower: [
    "dheere", "dheere bolo", "dhime", "dhime bolo",
    "धीरे", "धीरे बोलो", "धीरे धीरे बोलो",
    "ધીમે", "ધીમે બોલો",
  ],
  faster: [
    "tez", "tez bolo", "jaldi bolo", "jaldi",
    "तेज", "तेज़ बोलो", "जल्दी बोलो",
    "ઝડપથી", "ઝડપથી બોલો", "જલ્દી બોલો",
  ],
  louder: [
    "zor se bolo", "awaaz badhao", "awaz badhao", "motethi bolo", "avaj vadharo",
    "ज़ोर से बोलो", "जोर से बोलो", "आवाज़ बढ़ाओ", "आवाज बढ़ाओ",
    "મોટેથી બોલો", "અવાજ વધારો",
  ],
  quieter: [
    "awaaz kam karo", "awaz kam karo", "dheemi awaaz", "avaj ochho karo",
    "आवाज़ कम करो", "आवाज कम करो", "धीमी आवाज़",
    "અવાજ ઓછો કરો",
  ],
  skip: [
    "chhodo", "pata nahi", "nahi pata", "mujhe nahi pata", "khabar nathi", "mane khabar nathi",
    "छोड़ो", "पता नहीं", "नहीं पता", "मुझे नहीं पता", "मालूम नहीं",
    "છોડો", "ખબર નથી", "મને ખબર નથી",
  ],
  more: [
    "aur sawal", "ek aur", "ek aur sawal", "aur abhyas", "biju", "bijo prashna",
    "और सवाल", "एक और", "एक और सवाल", "और अभ्यास",
    "બીજો પ્રશ્ન", "વધુ પ્રશ્ન", "વધુ અભ્યાસ",
  ],
  undo: [
    "wapas lo", "maine yeh nahi kaha", "maine ye nahi kaha", "galti ho gayi", "bhool thai gai",
    "वापस लो", "मैंने यह नहीं कहा", "मैंने ये नहीं कहा", "गलती हो गई",
    "મેં આવું નથી કહ્યું", "ભૂલ થઈ ગઈ",
  ],
  basics: [
    "shuru se samjhao", "buniyaad se", "paaya thi samjavo",
    "शुरू से समझाओ", "बुनियाद से समझाओ", "बुनियादी बातें",
    "પાયાથી સમજાવો", "શરૂઆતથી સમજાવો",
  ],
  spell: [
    "ek ek ank bolo", "ek ek karke bolo",
    "एक एक अंक बोलो", "एक एक करके बोलो",
    "એક એક અંક બોલો",
  ],
  inHindi: [
    "hindi mein samjhao", "hindi me samjhao", "hindi mein batao", "hindi me batao", "hindi mein", "hindi me", "in hindi", "explain in hindi", "hindi",
    "हिंदी में समझाओ", "हिंदी में बताओ", "हिंदी में", "हिन्दी में समझाओ", "हिन्दी में",
    "hindi ma samjavo", "hindi mein samjao", "hindi me samjao", "hindi ma samjao", "હિન્દીમાં સમજાવો",
  ],
  inGujarati: [
    "gujarati ma samjavo", "gujarati ma", "gujarati mein samjhao", "in gujarati", "explain in gujarati", "gujarati",
    "gujarati ma samjao", "gujarati ma samjhavo", "gujarati me samjao", "gujarati mein samjao", "gujarati me samjhao",
    "gujrati ma samjavo", "gujrati ma samjao", "gujrati",
    "ગુજરાતીમાં સમજાવો", "ગુજરાતીમાં", "ગુજરાતી માં સમજાવો", "गुजराती में समझाओ",
  ],
  inEnglish: [
    "english mein samjhao", "english me samjhao", "english mein", "english me", "in english", "explain in english", "english", "english ma samjavo",
    "english ma samjao", "english me samjao", "english mein samjao",
    "इंग्लिश में समझाओ", "अंग्रेजी में समझाओ", "इंग्लिश में", "અંગ્રેજીમાં સમજાવો", "ઇંગ્લિશમાં",
  ],
};

const LEADING = /^(?:(?:vaani|vani|वाणी|વાણી|zara|jara|ज़रा|जरा|kripya|कृपया|please|ji|जी)\s+)+/;
const TRAILING = /(?:\s+(?:na|ना|please|ji|जी|zara|ज़रा|जरा|plz|ne|ને))+$/;

const key = (s: string) => normIndic(s.toLowerCase()).replace(/\s+/g, " ").trim();

const INDEX = new Map<string, CommandKind>();
for (const [kind, list] of Object.entries(INDIC_COMMANDS) as [CommandKind, string[]][]) {
  for (const p of list) {
    const k = key(p);
    if (!INDEX.has(k)) INDEX.set(k, kind);
  }
}

/** Hindi/Hinglish/Gujarati command for a cleaned utterance, or null. */
export function matchIndicCommand(cleaned: string): CommandKind | null {
  const t = key(cleaned);
  return INDEX.get(t) ?? INDEX.get(t.replace(LEADING, "").replace(TRAILING, "").trim()) ?? null;
}

/** Hindi / Gujarati question words (anywhere in the utterance). */
export const INDIC_QUESTION =
  /(?:^|\s)(?:क्यों|क्यूं|कैसे|क्या मतलब|मतलब क्या|क्या होता|क्या है|किसे कहते|kyon|kyun|kyu|kaise|kya matlab|matlab kya|kya hota|kise kehte|શા માટે|કેમ|કેવી રીતે|એટલે શું|શું છે|શું હોય|kem|kevi rite|etle shu|shu chhe)(?=\s|$|\?)/;
