// One source of truth for privacy wording, so the footer, progress page,
// settings and README can never drift apart or over-promise.
//
// Fact: in Chrome and Edge the Web Speech API sends microphone audio to the
// browser vendor's speech service (Google / Microsoft) to turn it into text.
// VaaNi itself never records, uploads or stores audio. Typing avoids speech
// recognition entirely.

export const PRIVACY_SHORT =
  "VaaNi keeps your progress only on this device and never stores recordings. When you use the microphone, your browser's speech service turns your voice into text.";

export const VOICE_PRIVACY_DETAILS: string[] = [
  "Progress, exam practice results and settings are stored only in this browser, on this device. There is no account.",
  "VaaNi never records, uploads or keeps your voice.",
  "Nothing goes to a teacher unless you choose Save file for my teacher on the Progress page and send that file yourself. It holds the name you type and your progress, never recordings or what you said.",
  "In a supervised pilot study, a researcher may turn on an anonymised study log (Pilot study tools). It uses a participant code, not a name, and keeps no recordings and nothing you said or typed. It is off unless turned on.",
  "When you press Speak, your browser does the speech recognition. In Chrome and Edge this sends the audio to Google or Microsoft to turn it into text; VaaNi only receives the text.",
  "With on-device speech (Settings, Speech recognition) the recognition happens on your phone and the audio never leaves it.",
  "If you prefer, type instead — everything works without the microphone.",
  "Questions you ask the AI tutor are sent as text to the tutor service configured by your school or teacher, without your name.",
];
