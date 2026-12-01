"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { getSttEngine } from "@/lib/speech/stt";
import { getTtsEngine } from "@/lib/speech/tts";
import type { SttAlternative, SttEngine, TtsEngine } from "@/lib/speech/types";
import { friendlySpeechError, friendlyTtsError } from "@/lib/speech/errors";
import { playEarcon } from "@/lib/audio/earcons";
import type { Announce } from "@/components/AccessibleUI/Announcer";
import { cachedOnDeviceStatus, decideRecognition, onDeviceStatus, type SpeechOnDevicePref } from "@/lib/speech/onDevice";

export interface VoiceOptions {
  /** BCP-47 language for both recognition and synthesis. */
  lang?: string;
  /** Speech rate for synthesis. */
  rate?: number;
  /** Synthesis volume, 0 – 1. */
  volume?: number;
  /** Play listening start/end earcons. */
  earcons?: boolean;
  /** On-device recognition preference (default "prefer"). */
  speechOnDevice?: SpeechOnDevicePref;
}

// Client hook that owns the speech engines and exposes a small, accessible
// voice API: start/stop listening, speak (queued or interrupting), pause,
// resume, interrupt. Only *state changes* are announced to screen readers —
// never every spoken sentence — so assistive tech is not flooded.
export function useVoice(announce: Announce, options: VoiceOptions = {}) {
  const sttRef = useRef<SttEngine | null>(null);
  const ttsRef = useRef<TtsEngine | null>(null);
  const optsRef = useRef(options);
  // Each cancel bumps the generation; callbacks from older (cancelled)
  // utterances are ignored so they cannot flip `speaking` off too early.
  const generation = useRef(0);
  const pending = useRef(0);

  const [listening, setListening] = useState(false);
  const [speaking, setSpeaking] = useState(false);
  const [paused, setPaused] = useState(false);
  const [supported, setSupported] = useState<boolean | null>(null);
  const [sttSupported, setSttSupported] = useState<boolean | null>(null);
  const [ttsSupported, setTtsSupported] = useState<boolean | null>(null);
  const [transcript, setTranscript] = useState("");
  // Final transcript plus a counter, so saying the same thing twice
  // ("next", "next") is still delivered as two separate events.
  const [finalResult, setFinalResult] = useState<{ text: string; id: number; alternatives?: SttAlternative[] } | null>(
    null,
  );
  const [error, setError] = useState<string | null>(null);
  /** True while listening on the device (no audio leaves it). */
  const [onDevice, setOnDevice] = useState(false);

  const announceRef = useRef(announce);
  useEffect(() => {
    optsRef.current = options;
    announceRef.current = announce;
  });

  useEffect(() => {
    const stt = getSttEngine();
    const tts = getTtsEngine();
    sttRef.current = stt;
    ttsRef.current = tts;
    // Client-only capability detection; runs after mount so the initial render
    // stays null (no hydration mismatch with the server-rendered markup).
    // eslint-disable-next-line react-hooks/set-state-in-effect
    setSupported(stt.isSupported() && tts.isSupported());
    setSttSupported(stt.isSupported());
    setTtsSupported(tts.isSupported());
    return () => {
      try {
        stt.stop();
        tts.cancel();
      } catch {
        /* noop */
      }
    };
  }, []);

  const startListening = useCallback(async () => {
    const stt = sttRef.current;
    if (!stt || !stt.isSupported()) {
      const msg = "Speech recognition is not supported in this browser. You can type instead.";
      setError(msg);
      announce(msg);
      return;
    }
    const lang = optsRef.current.lang ?? "en-IN";
    // Checked on the first press only (not on every page), then remembered.
    const status = cachedOnDeviceStatus(lang) ?? (await onDeviceStatus(lang));
    const how = decideRecognition(status, optsRef.current.speechOnDevice ?? "prefer");
    if ("blocked" in how) {
      setError(how.blocked);
      announce(how.blocked, { assertive: true });
      return;
    }
    setOnDevice(how.processLocally);
    // Don't let the tutor's own voice be transcribed as the student's answer.
    ttsRef.current?.cancel();
    generation.current++;
    pending.current = 0;
    setSpeaking(false);
    setError(null);
    setTranscript("");
    setListening(true);
    if (optsRef.current.earcons !== false) playEarcon("listenStart");
    announce(how.processLocally ? "Listening on this device." : "Listening.");
    stt.start(
      { lang, interimResults: true, processLocally: how.processLocally },
      {
        onResult: (r) => {
          setTranscript(r.transcript);
          if (r.isFinal) {
            setFinalResult((prev) => ({ text: r.transcript, id: (prev?.id ?? 0) + 1, alternatives: r.alternatives }));
            setListening(false);
            if (optsRef.current.earcons !== false) playEarcon("listenEnd");
          }
        },
        onError: (e) => {
          setListening(false);
          const friendly = friendlySpeechError(e.message, typeof navigator === "undefined" ? "" : navigator.userAgent);
          if (!friendly.show) return;
          setError(friendly.message);
          announce(friendly.message, { assertive: true });
        },
        onEnd: () => setListening(false),
      },
    );
  }, [announce]);

  const stopListening = useCallback(() => {
    sttRef.current?.stop();
    setListening(false);
    announce("Stopped listening.");
  }, [announce]);

  const speak = useCallback((text: string, opts?: { rate?: number; volume?: number; queue?: boolean; lang?: string }) => {
    const tts = ttsRef.current;
    if (!text.trim()) return;
    if (!tts || !tts.isSupported()) {
      setError("Speech synthesis is not supported in this browser. Turn on screen-reader mode in Settings.");
      return;
    }
    if (!opts?.queue) {
      generation.current++;
      pending.current = 0;
    }
    const gen = generation.current;
    pending.current++;
    setSpeaking(true);
    setPaused(false);
    const done = () => {
      if (gen !== generation.current) return;
      pending.current = Math.max(0, pending.current - 1);
      if (pending.current === 0) setSpeaking(false);
    };
    tts.speak(
      text,
      {
        lang: opts?.lang ?? optsRef.current.lang ?? "en-IN",
        rate: opts?.rate ?? optsRef.current.rate ?? 1,
        volume: opts?.volume ?? optsRef.current.volume ?? 1,
        queue: opts?.queue,
      },
      {
        onEnd: done,
        onError: (e) => {
          done();
          const friendly = friendlyTtsError(e.message);
          if (!friendly.show) return;
          setError(friendly.message);
          // Never lose the content: hand it to the screen-reader live region.
          announceRef.current(text);
        },
      },
    );
  }, []);

  const cancelSpeech = useCallback(() => {
    generation.current++;
    pending.current = 0;
    ttsRef.current?.cancel();
    setSpeaking(false);
    setPaused(false);
  }, []);

  const pauseSpeech = useCallback(() => {
    const tts = ttsRef.current;
    if (!tts?.pause) return;
    tts.pause();
    setPaused(true);
    announce("Paused.");
  }, [announce]);

  const resumeSpeech = useCallback(() => {
    const tts = ttsRef.current;
    if (!tts?.resume) return;
    tts.resume();
    setPaused(false);
    announce("Resumed.");
  }, [announce]);

  const clearError = useCallback(() => setError(null), []);

  return {
    listening,
    onDevice,
    speaking,
    paused,
    supported,
    sttSupported,
    ttsSupported,
    transcript,
    finalResult,
    /** @deprecated use finalResult (kept for older callers) */
    finalTranscript: finalResult?.text ?? "",
    error,
    clearError,
    startListening,
    stopListening,
    speak,
    cancelSpeech,
    pauseSpeech,
    resumeSpeech,
  };
}
