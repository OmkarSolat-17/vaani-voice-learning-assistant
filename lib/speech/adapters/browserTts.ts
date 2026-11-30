import type { TtsEngine, TtsOptions, TtsHandlers } from "../types";

// Text-to-speech via the browser SpeechSynthesis API.
// Voices vary by browser/OS and can sound robotic; plan a neural-TTS swap
// behind this same interface once the prototype validates.
export class BrowserTtsEngine implements TtsEngine {
  readonly name = "browser-speech-synthesis";
  private synth: SpeechSynthesis | null = null;
  private current: SpeechSynthesisUtterance | null = null;

  constructor() {
    if (typeof window !== "undefined" && "speechSynthesis" in window) {
      this.synth = window.speechSynthesis;
    }
  }

  isSupported(): boolean {
    return typeof window !== "undefined" && !!this.synth;
  }

  speak(text: string, opts?: TtsOptions, handlers?: TtsHandlers): void {
    if (!this.isSupported() || !this.synth) {
      handlers?.onError?.(new Error("Speech synthesis is not supported in this browser."));
      return;
    }
    // Streaming mode queues sentences; single utterances cancel what's playing.
    if (!opts?.queue) this.synth.cancel();
    const u = new SpeechSynthesisUtterance(text);
    if (opts?.lang) u.lang = opts.lang;
    if (opts?.rate) u.rate = opts.rate;
    if (typeof opts?.volume === "number") u.volume = opts.volume;
    if (opts?.pitch) u.pitch = opts.pitch;
    if (opts?.voice) {
      const voices = this.synth.getVoices();
      const v = voices.find((x) => x.name === opts.voice) ?? voices.find((x) => x.lang === opts.lang);
      if (v) u.voice = v;
    }
    u.onend = () => handlers?.onEnd?.();
    u.onerror = (e: SpeechSynthesisErrorEvent) => {
      // Cancelling speech (interrupt, new utterance) fires these; they are
      // expected and must not surface as errors to the student.
      if (e?.error === "interrupted" || e?.error === "canceled") {
        handlers?.onEnd?.();
        return;
      }
      handlers?.onError?.(new Error(e?.error ?? "tts-error"));
    };
    this.current = u;
    this.synth.speak(u);
  }

  cancel(): void {
    if (this.synth) this.synth.cancel();
    this.current = null;
  }

  isSpeaking(): boolean {
    return Boolean(this.synth?.speaking);
  }

  pause(): void {
    this.synth?.pause();
  }

  resume(): void {
    this.synth?.resume();
  }

  isPaused(): boolean {
    return Boolean(this.synth?.paused);
  }
}
