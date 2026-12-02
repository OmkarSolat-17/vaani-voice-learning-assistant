import type { TtsEngine, TtsHandlers, TtsOptions } from "./types";
import { BrowserTtsEngine } from "./adapters/browserTts";
import { currentSettings } from "@/lib/settings/useSettings";
import { clipCount, loadVoiceManifest } from "@/lib/voice/recorded";

// Selects the TTS implementation: the natural recorded voice for lines that
// were recorded before deploying (docs/VOICE.md), the browser's
// SpeechSynthesis for everything else.
//
// The recorded-voice player loads only when this site really has clips, so
// pages stay light while there are none: until then this is exactly the
// browser voice.
class LazyRecordedTts implements TtsEngine {
  readonly name = "recorded-voice";
  private browser = new BrowserTtsEngine();
  private real: TtsEngine | null = null;

  constructor() {
    void loadVoiceManifest().then((m) => {
      if (!clipCount(m)) return;
      return import("./adapters/recordedTts").then(({ RecordedTtsEngine }) => {
        this.real = new RecordedTtsEngine(this.browser, {
          enabled: () => currentSettings().recordedVoice,
          loadManifest: async () => m,
        });
      });
    });
  }

  private get e(): TtsEngine {
    return this.real ?? this.browser;
  }
  isSupported(): boolean {
    return this.browser.isSupported() || this.real !== null;
  }
  speak(text: string, opts?: TtsOptions, handlers?: TtsHandlers): void {
    this.e.speak(text, opts, handlers);
  }
  cancel(): void {
    // The recorded engine also stops the browser voice it wraps.
    this.e.cancel();
  }
  isSpeaking(): boolean {
    return this.e.isSpeaking();
  }
  pause(): void {
    this.e.pause?.();
  }
  resume(): void {
    this.e.resume?.();
  }
  isPaused(): boolean {
    return !!this.e.isPaused?.();
  }
}

let shared: TtsEngine | null = null;

export function getTtsEngine(): TtsEngine {
  const provider = process.env.NEXT_PUBLIC_TTS_PROVIDER ?? "recorded";
  if (provider === "browser" || typeof window === "undefined") return new BrowserTtsEngine();
  // One shared engine, so two parts of a page never play clips over each other.
  shared ??= new LazyRecordedTts();
  return shared;
}
