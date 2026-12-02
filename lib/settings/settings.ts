// Student preferences. Stored only on this device (localStorage) — no account,
// no server. Everything is sanitised on read so a corrupted or older value can
// never break the app.

/** localStorage key (shared by the client store and the pre-paint theme script). */
export const SETTINGS_STORAGE_KEY = "vaani-settings";

export type Theme = "light" | "dark" | "contrast";
export type TextSize = "normal" | "large" | "xlarge";
export type ShortcutKeys = "alt-shift" | "single";
/** prefer: recognise on this device when the language pack is installed. only: never send audio away. */
export type SpeechOnDevice = "prefer" | "only";

export interface Settings {
  /** Speech recognition + synthesis language (BCP-47). */
  lang: string;
  /** TTS rate, 0.6 – 1.6. */
  rate: number;
  /** App voice volume, 0.2 – 1 ("louder" / "quieter"). */
  volume: number;
  /** Speak tutor output aloud with the app's own voice. */
  autoSpeak: boolean;
  /**
   * Screen-reader mode: the app's voice is silenced and tutor output is sent
   * to an aria-live region instead, so NVDA / VoiceOver / TalkBack read it in
   * the student's own screen-reader voice and the two never talk over each other.
   */
  screenReaderMode: boolean;
  /** Short sound cues (listening, correct, try again…). */
  earcons: boolean;
  /** Vibration feedback on supported phones. */
  haptics: boolean;
  /** Keyboard shortcuts on/off (WCAG 2.1.4). */
  shortcuts: boolean;
  /** Alt+Shift chords (screen-reader safe, default) or bare letters. */
  shortcutKeys: ShortcutKeys;
  /** Experimental: start listening automatically after VaaNi finishes speaking. */
  handsFree: boolean;
  /** Say where you are (and what's next) when a page opens. */
  announcePages: boolean;
  theme: Theme;
  textSize: TextSize;
  /** Finished or skipped the first-run audio tour. */
  onboarded: boolean;
  /** Data saver: no AI requests, nothing saved in the background (answers come from the lesson). */
  dataSaver: boolean;
  /** On-device speech recognition preference (Chrome 139+). */
  speechOnDevice: SpeechOnDevice;
  /** Streaks, badges and weekly challenges: announce them after answers and lessons. */
  rewards: boolean;
  /** Play the natural recorded voice for lines that were recorded before deploying (browser voice for the rest). */
  recordedVoice: boolean;
}

export const DEFAULT_SETTINGS: Settings = {
  lang: "en-IN",
  rate: 1,
  volume: 1,
  autoSpeak: true,
  screenReaderMode: false,
  earcons: true,
  haptics: true,
  shortcuts: true,
  shortcutKeys: "alt-shift",
  handsFree: false,
  announcePages: true,
  theme: "dark",
  textSize: "normal",
  onboarded: false,
  dataSaver: false,
  speechOnDevice: "prefer",
  rewards: true,
  recordedVoice: true,
};

export const SUPPORTED_LANGS: { code: string; label: string; experimental?: boolean }[] = [
  { code: "en-IN", label: "English (India)" },
  { code: "en-US", label: "English (US)" },
  { code: "en-GB", label: "English (UK)" },
  { code: "hi-IN", label: "हिन्दी / Hinglish — speak in Hindi", experimental: true },
  { code: "gu-IN", label: "ગુજરાતી — speak in Gujarati", experimental: true },
];

export const RATE_MIN = 0.6;
export const RATE_MAX = 1.6;

const bool = (v: unknown, d: boolean) => (typeof v === "boolean" ? v : d);
const oneOf = <T extends string>(v: unknown, opts: readonly T[], d: T): T =>
  typeof v === "string" && (opts as readonly string[]).includes(v) ? (v as T) : d;

export function clampRate(r: number): number {
  if (!Number.isFinite(r)) return DEFAULT_SETTINGS.rate;
  return Math.round(Math.min(RATE_MAX, Math.max(RATE_MIN, r)) * 10) / 10;
}

export const VOLUME_MIN = 0.2;
export const VOLUME_MAX = 1;

export function clampVolume(v: number): number {
  if (!Number.isFinite(v)) return DEFAULT_SETTINGS.volume;
  return Math.round(Math.min(VOLUME_MAX, Math.max(VOLUME_MIN, v)) * 10) / 10;
}

/** Turn any stored value into a complete, valid Settings object. */
export function sanitizeSettings(raw: unknown): Settings {
  const r = (raw && typeof raw === "object" ? raw : {}) as Record<string, unknown>;
  const d = DEFAULT_SETTINGS;
  const screenReaderMode = bool(r.screenReaderMode, d.screenReaderMode);
  return {
    lang: oneOf(r.lang, SUPPORTED_LANGS.map((l) => l.code), d.lang),
    rate: clampRate(typeof r.rate === "number" ? r.rate : d.rate),
    volume: clampVolume(typeof r.volume === "number" ? r.volume : d.volume),
    // Screen-reader mode always silences the app voice.
    autoSpeak: screenReaderMode ? false : bool(r.autoSpeak, d.autoSpeak),
    screenReaderMode,
    earcons: bool(r.earcons, d.earcons),
    haptics: bool(r.haptics, d.haptics),
    shortcuts: bool(r.shortcuts, d.shortcuts),
    shortcutKeys: oneOf(r.shortcutKeys, ["alt-shift", "single"] as const, d.shortcutKeys),
    handsFree: bool(r.handsFree, d.handsFree),
    announcePages: bool(r.announcePages, d.announcePages),
    theme: oneOf(r.theme, ["light", "dark", "contrast"] as const, d.theme),
    textSize: oneOf(r.textSize, ["normal", "large", "xlarge"] as const, d.textSize),
    onboarded: bool(r.onboarded, d.onboarded),
    dataSaver: bool(r.dataSaver, d.dataSaver),
    speechOnDevice: oneOf(r.speechOnDevice, ["prefer", "only"] as const, d.speechOnDevice),
    rewards: bool(r.rewards, d.rewards),
    recordedVoice: bool(r.recordedVoice, d.recordedVoice),
  };
}
