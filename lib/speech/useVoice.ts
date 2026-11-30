"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { getSttEngine } from "@/lib/speech/stt";
import { getTtsEngine } from "@/lib/speech/tts";
import type { SttEngine, TtsEngine } from "@/lib/speech/types";
import { friendlySpeechError } from "@/lib/speech/errors";

// Client hook that owns the speech engines and exposes a small, accessible
// voice API: start/stop listening, speak, interrupt. Status changes are
// pushed to the Announcer so screen readers stay informed.
export function useVoice(announce: (m: string) => void) {
  const sttRef = useRef<SttEngine | null>(null);
  const ttsRef = useRef<TtsEngine | null>(null);

  const [listening, setListening] = useState(false);
  const [speaking, setSpeaking] = useState(false);
  const [supported, setSupported] = useState<boolean | null>(null);
  const [transcript, setTranscript] = useState("");
  const [finalTranscript, setFinalTranscript] = useState("");
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    const stt = getSttEngine();
    const tts = getTtsEngine();
    sttRef.current = stt;
    ttsRef.current = tts;
    // Client-only capability detection; runs after mount so the initial render
    // stays null (no hydration mismatch with the server-rendered markup).
    // eslint-disable-next-line react-hooks/set-state-in-effect
    setSupported(stt.isSupported() && tts.isSupported());
    return () => {
      try {
        stt.stop();
        tts.cancel();
      } catch {
        /* noop */
      }
    };
  }, []);

  const startListening = useCallback(() => {
    const stt = sttRef.current;
    if (!stt || !stt.isSupported()) {
      setError("Speech recognition is not supported in this browser.");
      return;
    }
    setError(null);
    setTranscript("");
    setListening(true);
    announce("Listening.");
    stt.start(
      { lang: "en-US", interimResults: true },
      {
        onResult: (r) => {
          setTranscript(r.transcript);
          if (r.isFinal) {
            setFinalTranscript(r.transcript);
            setListening(false);
            announce("Heard: " + r.transcript);
          }
        },
        onError: (e) => {
          setListening(false);
          const friendly = friendlySpeechError(e.message);
          if (!friendly.show) return;
          setError(friendly.message);
          announce(friendly.message);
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

  const speak = useCallback(
    (text: string, opts?: { rate?: number; queue?: boolean }) => {
      const tts = ttsRef.current;
      if (!tts || !tts.isSupported()) {
        setError("Speech synthesis is not supported in this browser.");
        return;
      }
      setError(null);
      setSpeaking(true);
      announce("Speaking.");
      tts.speak(
        text,
        { lang: "en-US", rate: opts?.rate ?? 1, queue: opts?.queue },
        {
          onEnd: () => setSpeaking(false),
          onError: (e) => {
            setSpeaking(false);
            setError(e.message);
          },
        },
      );
    },
    [announce],
  );

  const cancelSpeech = useCallback(() => {
    ttsRef.current?.cancel();
    setSpeaking(false);
    announce("Stopped speaking.");
  }, [announce]);

  return {
    listening,
    speaking,
    supported,
    transcript,
    finalTranscript,
    error,
    startListening,
    stopListening,
    speak,
    cancelSpeech,
  };
}
