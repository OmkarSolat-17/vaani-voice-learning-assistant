import type { TtsEngine } from "./types";
import { BrowserTtsEngine } from "./adapters/browserTts";

// Selects the TTS implementation. Default is the browser's SpeechSynthesis.
// Swap to neural TTS (Azure / Google / ElevenLabs) via a new adapter + case.
export function getTtsEngine(): TtsEngine {
  const provider = process.env.NEXT_PUBLIC_TTS_PROVIDER ?? "browser";
  switch (provider) {
    case "browser":
    default:
      return new BrowserTtsEngine();
  }
}
