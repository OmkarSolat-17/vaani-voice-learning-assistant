import type { SttEngine } from "./types";
import { BrowserSttEngine } from "./adapters/browserStt";

// Selects the STT implementation. Default is the browser's Web Speech API.
// Add cases here (e.g. "whisper", "deepgram", "azure") when dedicated
// services are introduced — no app code changes required.
export function getSttEngine(): SttEngine {
  const provider = process.env.NEXT_PUBLIC_STT_PROVIDER ?? "browser";
  switch (provider) {
    case "browser":
    default:
      return new BrowserSttEngine();
  }
}
