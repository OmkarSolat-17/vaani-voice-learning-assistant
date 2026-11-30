// UI string catalogue. English is complete; Hindi covers the core navigation
// and home screen and is marked experimental until reviewed by a native
// speaker. Missing keys fall back to English, so a partial translation can
// never show a blank label.

const en = {
  appName: "VaaNi",
  tagline: "Learn by listening. Understand by speaking.",
  intro:
    "VaaNi is a voice-first maths tutor. It explains each idea out loud, checks your understanding with short questions, and answers anything you ask — by voice or keyboard.",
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
  progressLink: "Your progress",
  settingsLink: "Settings",
  loading: "Loading…",
} as const;

export type StringKey = keyof typeof en;
export type UiLang = "en" | "hi";

const hi: Partial<Record<StringKey, string>> = {
  tagline: "सुनकर सीखो। बोलकर समझो।",
  continueHeading: "पढ़ाई जारी रखें",
  continueAction: "जारी रखें",
  startAction: "शुरू करें",
  reviseAction: "दोहराएँ",
  lessonsHeading: "सभी पाठ",
  minutes: "मिनट",
  progressLink: "आपकी प्रगति",
  settingsLink: "सेटिंग्स",
  loading: "लोड हो रहा है…",
};

const catalogues: Record<UiLang, Partial<Record<StringKey, string>>> = { en, hi };

/** UI language from a BCP-47 speech language (e.g. "hi-IN" -> "hi"). */
export function uiLangFrom(lang: string | undefined): UiLang {
  return lang?.toLowerCase().startsWith("hi") ? "hi" : "en";
}

export function t(key: StringKey, lang: UiLang = "en"): string {
  return catalogues[lang][key] ?? en[key];
}

/** Back-compat: the English catalogue. */
export const strings = en;
