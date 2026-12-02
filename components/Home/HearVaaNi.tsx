"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { useSettings } from "@/lib/settings/useSettings";
import { canSpeak, speakLine, stopSpeaking, wait, warmVoice } from "@/lib/demo/speakLine";
import { SAMPLE } from "@/lib/demo/sample";

export { SAMPLE };

// A button on the home page that lets anyone hear VaaNi before starting.
// It always uses the app's voice: the visitor asked to hear it.
export function HearVaaNi() {
  const [settings] = useSettings();
  const [playing, setPlaying] = useState(false);
  const [line, setLine] = useState<string | null>(null);
  const [noVoice, setNoVoice] = useState(false);
  const abort = useRef<AbortController | null>(null);

  const stop = useCallback(() => {
    abort.current?.abort();
    abort.current = null;
    stopSpeaking();
    setPlaying(false);
    setLine(null);
  }, []);
  useEffect(() => () => abort.current?.abort(), []);
  useEffect(() => warmVoice(), []);

  const play = async () => {
    if (!canSpeak()) {
      setNoVoice(true);
      return;
    }
    stop();
    const ctl = new AbortController();
    abort.current = ctl;
    setPlaying(true);
    for (const l of SAMPLE) {
      if (ctl.signal.aborted) return;
      setLine(l.text);
      await speakLine(l.text, { lang: l.lang, rate: settings.rate, volume: settings.volume, maxMs: 9000 }, ctl.signal);
      await wait(200, ctl.signal);
    }
    if (ctl.signal.aborted) return;
    abort.current = null;
    setPlaying(false);
    setLine(null);
  };

  return (
    <span className="inline-flex flex-col gap-1">
      <button
        type="button"
        className="btn btn-lg"
        onClick={() => (playing ? stop() : void play())}
        data-testid="hear-vaani"
      >
        <span aria-hidden="true">{playing ? "■ " : "▶ "}</span>
        {playing ? "Stop VaaNi" : "Hear VaaNi (15 seconds)"}
      </button>
      {line ? (
        <span className="max-w-xs text-sm text-muted" aria-hidden="true">
          {line}
        </span>
      ) : null}
      {noVoice ? (
        <span className="text-sm" role="status">
          This browser has no voice for speaking. Try Chrome or Edge.
        </span>
      ) : null}
    </span>
  );
}
