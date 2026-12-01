/* eslint-disable @typescript-eslint/no-explicit-any */
import type { SttEngine, SttOptions, SttHandlers } from "../types";

// Speech recognition via the browser Web Speech API.
// Note: effectively Chrome/Edge-only and ships audio to the browser vendor.
// A Phase 1 validation spike must confirm Indian-English quality; if it fails,
// add a Whisper/Deepgram/Azure adapter and select it in stt.ts.
export class BrowserSttEngine implements SttEngine {
  readonly name = "browser-web-speech";
  private recognition: any = null;

  isSupported(): boolean {
    if (typeof window === "undefined") return false;
    return Boolean(
      (window as any).SpeechRecognition || (window as any).webkitSpeechRecognition,
    );
  }

  start(opts: SttOptions, handlers: SttHandlers): void {
    if (!this.isSupported()) {
      handlers.onError(new Error("SpeechRecognition is not supported in this browser."));
      return;
    }
    const SR = (window as any).SpeechRecognition || (window as any).webkitSpeechRecognition;
    const rec = new SR();
    rec.lang = opts.lang ?? "en-US";
    rec.continuous = opts.continuous ?? false;
    rec.interimResults = opts.interimResults ?? true;
    // Several hypotheses let VaaNi notice "25" vs "2.5" and ask before grading.
    rec.maxAlternatives = opts.maxAlternatives ?? 3;
    if (opts.processLocally && "processLocally" in rec) rec.processLocally = true;

    rec.onresult = (event: any) => {
      let transcript = "";
      let isFinal = true;
      for (let i = event.resultIndex; i < event.results.length; i++) {
        const res = event.results[i];
        transcript += res[0].transcript;
        if (!res.isFinal) isFinal = false;
      }
      let alternatives: { transcript: string; confidence: number }[] | undefined;
      const last = event.results[event.results.length - 1];
      if (isFinal && last && event.results.length - event.resultIndex === 1) {
        alternatives = [];
        for (let k = 0; k < last.length; k++) {
          alternatives.push({ transcript: String(last[k].transcript).trim(), confidence: Number(last[k].confidence) || 0 });
        }
      }
      handlers.onResult({ transcript: transcript.trim(), isFinal, alternatives });
    };
    rec.onerror = (e: any) => handlers.onError(new Error(e?.error ?? "speech-error"));
    rec.onend = () => handlers.onEnd();

    this.recognition = rec;
    rec.start();
  }

  stop(): void {
    this.recognition?.stop();
    this.recognition = null;
  }
}
