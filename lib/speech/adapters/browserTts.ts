import type { TtsEngine, TtsOptions, TtsHandlers } from "../types";

type VoiceLike = Pick<SpeechSynthesisVoice, "name" | "lang" | "default" | "localService">;

const langOf = (l: string) => l.replace("_", "-").toLowerCase();

/**
 * The voice to use for a language: the named voice, else an exact language
 * match (on-device voices first, since they work offline), else the same base
 * language ("hi" for "hi-IN"). Undefined when the device has none — then the
 * browser falls back to its default voice.
 */
export function pickVoice<V extends VoiceLike>(voices: V[], lang?: string, name?: string): V | undefined {
  if (name) {
    const v = voices.find((x) => x.name === name);
    if (v) return v;
  }
  if (!lang) return undefined;
  const want = langOf(lang);
  const base = want.split("-")[0];
  const rank = (v: V) => (v.localService ? 0 : 1) + (v.default ? 0 : 0.5);
  const exact = voices.filter((v) => langOf(v.lang) === want).sort((a, b) => rank(a) - rank(b));
  if (exact.length) return exact[0];
  return voices.filter((v) => langOf(v.lang).split("-")[0] === base).sort((a, b) => rank(a) - rank(b))[0];
}

/** Whether this device can speak the language (false when unknown). */
export function hasVoiceFor(lang: string): boolean {
  if (typeof window === "undefined" || !("speechSynthesis" in window)) return false;
  return pickVoice(window.speechSynthesis.getVoices(), lang) !== undefined;
}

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
    // Setting only u.lang leaves many Android and Windows browsers on their
    // English voice, which garbles Hindi. Pick a matching voice explicitly.
    const v = pickVoice(this.synth.getVoices(), opts?.lang, opts?.voice);
    if (v) u.voice = v;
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
