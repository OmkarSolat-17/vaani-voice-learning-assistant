import { dueCards } from "@/lib/learning/revision";
import type { LessonMeta } from "@/lib/learning/recommend";
import type { LessonProgressV2 } from "@/lib/progress/model";

// Weekly progress report for a parent or teacher, in English, Hindi or
// Gujarati: short sentences meant to be heard (read aloud on this device or
// by the parent's phone) as much as read. Built on the device from local
// progress: nothing is sent anywhere unless the student shares it.
//
// "This week" = concepts whose latest practice was in the last 7 days (the
// progress record keeps the latest attempt time, not every attempt).

export type ReportLang = "en" | "hi" | "gu";
export const REPORT_LANGS: { id: ReportLang; label: string; bcp47: string }[] = [
  { id: "en", label: "English", bcp47: "en-IN" },
  { id: "hi", label: "हिंदी", bcp47: "hi-IN" },
  { id: "gu", label: "ગુજરાતી", bcp47: "gu-IN" },
];

const WEEK_MS = 7 * 24 * 60 * 60 * 1000;

const TOPIC: Record<string, Record<ReportLang, string>> = {
  "math-fractions-decimals": { en: "Fractions and Decimals", hi: "भिन्न और दशमलव", gu: "અપૂર્ણાંક અને દશાંશ" },
  "math-percentages": { en: "Percentages", hi: "प्रतिशत", gu: "ટકાવારી" },
  "math-ratio-proportion": { en: "Ratio and Proportion", hi: "अनुपात और समानुपात", gu: "ગુણોત્તર અને પ્રમાણ" },
  "math-profit-loss-discount": { en: "Profit, Loss and Discount", hi: "लाभ, हानि और छूट", gu: "નફો, ખોટ અને વળતર" },
  "math-rational-numbers": { en: "Rational Numbers", hi: "परिमेय संख्याएँ", gu: "સંમેય સંખ્યાઓ" },
  "math-linear-equations": { en: "Linear Equations", hi: "रैखिक समीकरण", gu: "સુરેખ સમીકરણ" },
  "math-mensuration": { en: "Area and Volume", hi: "क्षेत्रफल और आयतन", gu: "ક્ષેત્રફળ અને ઘનફળ" },
  "math-linear-two-variables": { en: "Linear Equations in Two Variables", hi: "दो चर वाले रैखिक समीकरण", gu: "બે ચલવાળાં સુરેખ સમીકરણો" },
  "math-coordinate-geometry": { en: "Coordinate Geometry", hi: "निर्देशांक ज्यामिति", gu: "યામ ભૂમિતિ" },
  "math-polynomials": { en: "Polynomials", hi: "बहुपद", gu: "બહુપદીઓ" },
  "math-statistics": { en: "Statistics", hi: "सांख्यिकी", gu: "આંકડાશાસ્ત્ર" },
  "math-quadratic-equations": { en: "Quadratic Equations", hi: "द्विघात समीकरण", gu: "દ્વિઘાત સમીકરણો" },
  "math-trigonometry": { en: "Introduction to Trigonometry", hi: "त्रिकोणमिति का परिचय", gu: "ત્રિકોણમિતિનો પરિચય" },
  "sci-forces": { en: "Forces", hi: "बल", gu: "બળ" },
  "sci-pressure": { en: "Pressure, Winds and Storms", hi: "दाब, पवन और तूफ़ान", gu: "દબાણ, પવન અને વાવાઝોડાં" },
  "sci-matter": { en: "Elements, Compounds and Mixtures", hi: "तत्व, यौगिक और मिश्रण", gu: "તત્ત્વ, સંયોજન અને મિશ્રણ" },
  "ai-what-is-ai": { en: "What is AI", hi: "AI क्या है", gu: "AI શું છે" },
  "ai-project-cycle": { en: "The AI Project Cycle", hi: "AI प्रोजेक्ट चक्र", gu: "AI પ્રોજેક્ટ ચક્ર" },
  "ai-evaluation": { en: "Evaluating an AI Model", hi: "AI मॉडल का मूल्यांकन", gu: "AI મોડેલનું મૂલ્યાંકન" },
  "sci-electricity": { en: "Electricity: Heating and Magnetic Effects", hi: "विद्युत: ऊष्मीय और चुंबकीय प्रभाव", gu: "વીજળી: ઉષ્મીય અને ચુંબકીય અસરો" },
  "ai-nlp": { en: "Natural Language Processing", hi: "प्राकृतिक भाषा प्रसंस्करण", gu: "પ્રાકૃતિક ભાષા પ્રક્રિયા" },
};

type Words = {
  title: (who: string, date: string) => string;
  child: string;
  none: string;
  studied: (topics: string, n: number) => string;
  mastered: (m: number, t: number) => string;
  newlyMastered: (list: string) => string;
  revise: (list: string) => string;
  noRevise: string;
  due: (n: number) => string;
  warmup: (topic: string, before: number, total: number, now: number) => string;
  tipActive: string;
  tipIdle: string;
  sign: string;
  and: string;
};

const W: Record<ReportLang, Words> = {
  en: {
    title: (who, date) => `VaaNi weekly report for ${who}, week ending ${date}.`,
    child: "your child",
    none: "No maths practice was done in VaaNi this week.",
    studied: (topics, n) => `This week: practised ${n} ${n === 1 ? "concept" : "concepts"} in ${topics}.`,
    mastered: (m, t) => `Mastered so far: ${m} of ${t} concepts.`,
    newlyMastered: (list) => `Strong now: ${list}.`,
    revise: (list) => `Needs more practice: ${list}.`,
    noRevise: "Nothing needs extra practice right now.",
    due: (n) => `${n} ${n === 1 ? "concept is" : "concepts are"} due for revision.`,
    warmup: (topic, b, t, now) => `${topic}: warm-up score ${b} of ${t}, understanding now ${now} percent.`,
    tipActive: "Please praise the effort, and ask for 10 minutes of revision each day.",
    tipIdle: "Please encourage 10 minutes of practice each day. A daily revision is waiting in the app.",
    sign: "Sent from VaaNi, the voice maths tutor.",
    and: "and",
  },
  hi: {
    title: (who, date) => `${who} की वाणी साप्ताहिक रिपोर्ट, ${date} तक का सप्ताह।`,
    child: "आपके बच्चे",
    none: "इस सप्ताह वाणी पर गणित का अभ्यास नहीं हुआ।",
    studied: (topics, n) => `इस सप्ताह: ${topics} में ${n} ${n === 1 ? "विषय" : "विषयों"} का अभ्यास किया।`,
    mastered: (m, t) => `अब तक ${t} में से ${m} ${m === 1 ? "विषय पक्का हो गया है" : "विषय पक्के हो गए हैं"}।`,
    newlyMastered: (list) => `अब अच्छी पकड़: ${list}।`,
    revise: (list) => `और अभ्यास चाहिए: ${list}।`,
    noRevise: "अभी किसी विषय में अतिरिक्त अभ्यास की ज़रूरत नहीं है।",
    due: (n) => `${n} ${n === 1 ? "विषय" : "विषयों"} का दोहराना बाकी है।`,
    warmup: (topic, b, t, now) => `${topic}: शुरुआती जाँच में ${t} में से ${b}, अब समझ ${now} प्रतिशत।`,
    tipActive: "कृपया मेहनत की तारीफ़ कीजिए, और रोज़ 10 मिनट दोहराने को कहिए।",
    tipIdle: "कृपया रोज़ 10 मिनट अभ्यास के लिए प्रोत्साहित कीजिए। ऐप में आज का दोहराना तैयार है।",
    sign: "वाणी, आवाज़ से गणित सिखाने वाले ऐप से भेजा गया।",
    and: "और",
  },
  gu: {
    title: (who, date) => `${who} માટે વાણી સાપ્તાહિક અહેવાલ, ${date} સુધીનું અઠવાડિયું.`,
    child: "તમારા બાળક",
    none: "આ અઠવાડિયે વાણી પર ગણિતનો અભ્યાસ થયો નથી.",
    studied: (topics, n) => `આ અઠવાડિયે: ${topics}માં ${n} ${n === 1 ? "વિષયનો" : "વિષયોનો"} અભ્યાસ કર્યો.`,
    mastered: (m, t) => `અત્યાર સુધી ${t}માંથી ${m} ${m === 1 ? "વિષય પાકો થયો છે" : "વિષયો પાકા થયા છે"}.`,
    newlyMastered: (list) => `હવે સારી પકડ: ${list}.`,
    revise: (list) => `વધુ અભ્યાસની જરૂર: ${list}.`,
    noRevise: "હાલમાં કોઈ વિષયમાં વધારાના અભ્યાસની જરૂર નથી.",
    due: (n) => `${n} ${n === 1 ? "વિષયનું" : "વિષયોનું"} પુનરાવર્તન બાકી છે.`,
    warmup: (topic, b, t, now) => `${topic}: શરૂઆતની કસોટીમાં ${t}માંથી ${b}, હવે સમજ ${now} ટકા.`,
    tipActive: "કૃપા કરીને મહેનતની પ્રશંસા કરો, અને રોજ 10 મિનિટ પુનરાવર્તન કરવા કહો.",
    tipIdle: "કૃપા કરીને રોજ 10 મિનિટ અભ્યાસ માટે પ્રોત્સાહન આપો. એપમાં આજનું પુનરાવર્તન તૈયાર છે.",
    sign: "વાણી, અવાજથી ગણિત શીખવતી એપ પરથી મોકલેલ.",
    and: "અને",
  },
};

export interface WeeklyReport {
  lang: ReportLang;
  bcp47: string;
  lines: string[];
  text: string;
  /** Concepts practised in the last 7 days. */
  practised: number;
}

function list(items: string[], and: string): string {
  if (items.length <= 1) return items.join("");
  return `${items.slice(0, -1).join(", ")} ${and} ${items.at(-1)}`;
}

const MAX_LISTED = 4;

export function weeklyReport(
  catalog: LessonMeta[],
  rows: LessonProgressV2[],
  opts: { now: string; lang: ReportLang; name?: string },
): WeeklyReport {
  const w = W[opts.lang];
  const now = Date.parse(opts.now);
  const since = now - WEEK_MS;
  const inWeek = (iso?: string) => !!iso && Date.parse(iso) > since && Date.parse(iso) <= now;
  const date = new Date(now).toLocaleDateString(`${opts.lang}-IN`, { day: "numeric", month: "long", year: "numeric", timeZone: "Asia/Kolkata" });
  const who = opts.name?.trim().slice(0, 40) || w.child;
  const topic = (id: string) => TOPIC[id]?.[opts.lang] ?? catalog.find((l) => l.id === id)?.topic ?? id;

  const known = rows.filter((r) => catalog.some((l) => l.id === r.lessonId));
  const practisedTopics: string[] = [];
  const strong: string[] = [];
  const weak: string[] = [];
  let practised = 0;
  let mastered = 0;
  for (const r of known) {
    const lesson = catalog.find((l) => l.id === r.lessonId)!;
    let here = 0;
    for (const c of lesson.concepts) {
      const m = r.concepts[c.id];
      if (!m) continue;
      if (m.status === "mastered") mastered++;
      if (m.status === "needs-revision") weak.push(c.title);
      if (inWeek(m.lastAttemptAt)) {
        here++;
        if (m.status === "mastered") strong.push(c.title);
      }
    }
    if (here) practisedTopics.push(topic(r.lessonId));
    practised += here;
  }
  const total = catalog.reduce((n, l) => n + l.concepts.length, 0);
  const due = dueCards(catalog, known, opts.now, 99).length;

  const lines = [w.title(who, date)];
  lines.push(practised ? w.studied(list(practisedTopics, w.and), practised) : w.none);
  lines.push(w.mastered(mastered, total));
  if (strong.length) lines.push(w.newlyMastered(list(strong.slice(0, MAX_LISTED), w.and)));
  lines.push(weak.length ? w.revise(list(weak.slice(0, MAX_LISTED), w.and)) : w.noRevise);
  for (const r of known) {
    if (!r.pretest || !inWeek(r.pretest.at)) continue;
    const lesson = catalog.find((l) => l.id === r.lessonId)!;
    const states = lesson.concepts.map((c) => r.concepts[c.id]?.score ?? 0);
    const understanding = Math.round(states.reduce((a, b) => a + b, 0) / Math.max(1, states.length));
    lines.push(w.warmup(topic(r.lessonId), r.pretest.correct, r.pretest.total, understanding));
  }
  if (due) lines.push(w.due(due));
  lines.push(practised ? w.tipActive : w.tipIdle);
  lines.push(w.sign);

  const lang = REPORT_LANGS.find((l) => l.id === opts.lang)!;
  return { lang: opts.lang, bcp47: lang.bcp47, lines, text: lines.join("\n"), practised };
}
