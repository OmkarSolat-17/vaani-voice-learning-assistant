import type { TtsEngine } from "./types";
import { BrowserTtsEngine } from "./adapters/browserTts";
import { RecordedTtsEngine } from "./adapters/recordedTts";
import { currentSettings } from "@/lib/settings/useSettings";

// Selects the TTS implementation: the natural recorded voice for lines that
// were recorded before deploying (docs/VOICE.md), the browser's
// SpeechSynthesis for everything else. With no recordings it is exactly the
// browser voice.
let shared: RecordedTtsEngine | null = null;

export function getTtsEngine(): TtsEngine {
  const provider = process.env.NEXT_PUBLIC_TTS_PROVIDER ?? "recorded";
  if (provider === "browser" || typeof window === "undefined") return new BrowserTtsEngine();
  // One shared engine, so two parts of a page never play clips over each other.
  shared ??= new RecordedTtsEngine(new BrowserTtsEngine(), { enabled: () => currentSettings().recordedVoice });
  return shared;
}

/** The shared recorded-voice engine, if the page has made one (Settings shows its status). */
export function recordedEngine(): RecordedTtsEngine | null {
  return shared;
}
