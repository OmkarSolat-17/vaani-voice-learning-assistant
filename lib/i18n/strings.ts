// UI string catalogue. English is complete; Hindi and Gujarati cover the core
// navigation and home screen and are experimental until reviewed by native
// speakers (docs/LANGUAGES.md). Missing keys fall back to English, so a partial translation can
// never show a blank label.

const en = {
  appName: "VaaNi",
  tagline: "Learn by listening. Understand by speaking.",
  intro:
    "VaaNi is a voice-first tutor for mathematics, science and AI. It explains each idea out loud, checks your understanding with short questions, and answers anything you ask — by voice or keyboard.",
  continueHeading: "Continue learning",
  continueAction: "Continue",
  startAction: "Start",
  reviseAction: "Revise",
  reviewAction: "Review",
  lessonsHeading: "All lessons",
  noLessons: "No lessons available yet.",
  minutes: "minutes",
  concepts: "concepts",
  draftNote: "Draft content — awaiting teacher review.",
  teamCheckedNote: "Checked by the VaaNi team · teacher review pending",
  progressLink: "Your progress",
  settingsLink: "Settings",
  loading: "Loading…",
} as const;

export type StringKey = keyof typeof en;
export type UiLang = "en" | "hi" | "gu";

const hi: Partial<Record<StringKey, string>> = {
  tagline: "सुनकर सीखो। बोलकर समझो।",
  continueHeading: "पढ़ाई जारी रखें",
  continueAction: "जारी रखें",
  startAction: "शुरू करें",
  reviseAction: "दोहराएँ",
  lessonsHeading: "सभी पाठ",
  reviewAction: "देखें",
  noLessons: "अभी कोई पाठ नहीं है।",
  minutes: "मिनट",
  concepts: "विचार",
  draftNote: "ड्राफ्ट सामग्री — शिक्षक की जाँच बाकी है।",
  teamCheckedNote: "VaaNi टीम ने जाँचा · शिक्षक की जाँच बाकी है",
  progressLink: "आपकी प्रगति",
  settingsLink: "सेटिंग्स",
  loading: "लोड हो रहा है…",
};

const gu: Partial<Record<StringKey, string>> = {
  tagline: "સાંભળીને શીખો. બોલીને સમજો.",
  continueHeading: "અભ્યાસ ચાલુ રાખો",
  continueAction: "ચાલુ રાખો",
  startAction: "શરૂ કરો",
  reviseAction: "પુનરાવર્તન કરો",
  reviewAction: "જુઓ",
  lessonsHeading: "બધા પાઠ",
  noLessons: "હજી કોઈ પાઠ નથી.",
  minutes: "મિનિટ",
  concepts: "વિચારો",
  draftNote: "ડ્રાફ્ટ સામગ્રી — શિક્ષકની તપાસ બાકી છે.",
  teamCheckedNote: "VaaNi ટીમે તપાસ્યું · શિક્ષકની તપાસ બાકી છે",
  progressLink: "તમારી પ્રગતિ",
  settingsLink: "સેટિંગ્સ",
  loading: "લોડ થઈ રહ્યું છે…",
};

const catalogues: Record<UiLang, Partial<Record<StringKey, string>>> = { en, hi, gu };

/** UI language from a BCP-47 speech language (e.g. "hi-IN" -> "hi"). */
export function uiLangFrom(lang: string | undefined): UiLang {
  const l = lang?.toLowerCase() ?? "";
  return l.startsWith("hi") ? "hi" : l.startsWith("gu") ? "gu" : "en";
}

export function t(key: StringKey, lang: UiLang = "en"): string {
  return catalogues[lang][key] ?? en[key];
}

/** Back-compat: the English catalogue. */
export const strings = en;
