// Speak one line and resolve when it ends: used by the demo and the
// "Hear VaaNi" sample. Never hangs: if the browser never reports the end
// (no voice for the language, headless browser), a timer finishes the line.

import { getTtsEngine } from "@/lib/speech/tts";
import type { TtsEngine } from "@/lib/speech/types";
import { findClip, loadVoiceManifest } from "@/lib/voice/recorded";

let engine: TtsEngine | null = null;
const tts = () => (engine ??= getTtsEngine());

export interface LineOptions {
  lang: string;
  rate?: number;
  volume?: number;
  pitch?: number;
  /** Longest the line may take before moving on. */
  maxMs: number;
  /** When false, only wait (screen-reader mode speaks through the announcer). */
  speak?: boolean;
}

export function canSpeak(): boolean {
  return tts().isSupported();
}

/** Start loading the recorded voice early, so the first line can use it. */
export function warmVoice(): void {
  tts();
}

export async function speakLine(text: string, o: LineOptions, signal: AbortSignal): Promise<void> {
  // A recorded line can be longer than the estimate: wait for its real length.
  if (o.speak !== false) await Promise.race([loadVoiceManifest(), new Promise((r) => setTimeout(r, 400))]);
  const clip = o.speak === false ? undefined : findClip(text);
  const maxMs = clip ? Math.max(o.maxMs, clip.ms / (o.rate ?? 1) + 1500) : o.maxMs;
  return new Promise((resolve) => {
    if (signal.aborted) return resolve();
    let done = false;
    const finish = () => {
      if (done) return;
      done = true;
      clearTimeout(timer);
      signal.removeEventListener("abort", onAbort);
      resolve();
    };
    const onAbort = () => {
      tts().cancel();
      finish();
    };
    const timer = setTimeout(finish, maxMs);
    signal.addEventListener("abort", onAbort);
    if (o.speak === false || !tts().isSupported()) return;
    tts().speak(text, { lang: o.lang, rate: o.rate, volume: o.volume, pitch: o.pitch }, { onEnd: finish, onError: finish });
  });
}

export function wait(ms: number, signal: AbortSignal): Promise<void> {
  return new Promise((resolve) => {
    if (signal.aborted) return resolve();
    const t = setTimeout(done, ms);
    function done() {
      clearTimeout(t);
      signal.removeEventListener("abort", done);
      resolve();
    }
    signal.addEventListener("abort", done);
  });
}

export function stopSpeaking(): void {
  tts().cancel();
}
