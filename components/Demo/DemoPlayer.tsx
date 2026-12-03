"use client";

import Link from "next/link";
import { useCallback, useEffect, useRef, useState } from "react";
import { useAnnouncer } from "@/components/AccessibleUI/Announcer";
import { useSettings } from "@/lib/settings/useSettings";
import { playSounds, stopSounds } from "@/lib/lab/player";
import { soundsLength } from "@/lib/lab/sonify";
import { estimateMs, type DemoMoment, type DemoSpeaker } from "@/lib/demo/script";
import { speakLine, stopSpeaking, wait, warmVoice } from "@/lib/demo/speakLine";
import { hasVoiceFor } from "@/lib/speech/adapters/browserTts";
import { findClip, loadVoiceManifest } from "@/lib/voice/recorded";

const WHO: Record<DemoSpeaker, string> = { asha: "Asha", vaani: "VaaNi", guide: "Demo" };

interface Line {
  id: number;
  who: DemoSpeaker;
  text: string;
  lang: string;
}

// Plays Asha's three moments one line at a time: Asha's lines in a higher
// voice, VaaNi's lines (with Audio Graph sounds) in the normal voice. In
// screen-reader mode each line goes to the screen reader instead.
export function DemoPlayer({ moments, totalSeconds }: { moments: DemoMoment[]; totalSeconds: number }) {
  const announce = useAnnouncer();
  const [settings] = useSettings();
  const [lines, setLines] = useState<Line[]>([]);
  const [playing, setPlaying] = useState<number | "all" | null>(null);
  const [now, setNow] = useState<string>("");
  const abort = useRef<AbortController | null>(null);
  const settingsRef = useRef(settings);
  useEffect(() => {
    settingsRef.current = settings;
  });

  const stop = useCallback(
    (say = true) => {
      abort.current?.abort();
      abort.current = null;
      stopSounds();
      stopSpeaking();
      setPlaying(null);
      setNow("");
      if (say) announce("Demo stopped.");
    },
    [announce],
  );

  useEffect(() => () => stop(false), [stop]);
  useEffect(() => warmVoice(), []);

  const play = useCallback(
    async (which: number | "all") => {
      stop(false);
      const ctl = new AbortController();
      abort.current = ctl;
      setPlaying(which);
      setLines([]);
      // ?fast=1 runs the script quickly (automated checks, a quick look).
      const fast = new URLSearchParams(window.location.search).get("fast") === "1";
      const list = which === "all" ? moments : [moments[which]];
      let id = 0;
      for (const m of list) {
        if (ctl.signal.aborted) return;
        setNow(m.title);
        // A device without a Gujarati voice would read Moment 3 silently or in
        // an English voice. Say so, rather than leave a judge in silence.
        // Recorded clips don't need a device voice; an empty voice list means
        // "not loaded yet", so no warning then.
        const guSteps = m.steps.filter((st) => st.lang === "gu-IN");
        if (guSteps.length && !fast) await Promise.race([loadVoiceManifest(), wait(400, ctl.signal)]);
        const noGu =
          !fast &&
          settingsRef.current.autoSpeak &&
          !settingsRef.current.screenReaderMode &&
          guSteps.some((st) => !findClip(st.text)) &&
          "speechSynthesis" in window &&
          window.speechSynthesis.getVoices().length > 0 &&
          !hasVoiceFor("gu-IN");
        if (noGu) {
          const note = "This device has no Gujarati voice, so read the Gujarati lines on screen. The English meaning is shown in brackets.";
          setLines((l) => [...l, { id: ++id, who: "guide", text: note, lang: "en-IN" }]);
          await speakLine(note, { lang: "en-IN", rate: settingsRef.current.rate, volume: settingsRef.current.volume, pitch: 0.9, maxMs: 12000, speak: true }, ctl.signal);
        }
        for (const step of m.steps) {
          if (ctl.signal.aborted) return;
          const s = settingsRef.current;
          setLines((l) => [...l, { id: ++id, who: step.who, text: step.shown ?? step.text, lang: step.lang }]);
          if (fast) {
            await wait(60, ctl.signal);
            continue;
          }
          if (step.sounds) {
            playSounds(step.sounds, s.volume);
            await wait(soundsLength(step.sounds) + 150, ctl.signal);
          }
          const voiced = s.autoSpeak && !s.screenReaderMode;
          if (!voiced) announce(`${WHO[step.who]}: ${step.text}`);
          await speakLine(
            step.text,
            {
              lang: step.lang,
              rate: s.rate,
              volume: s.volume,
              pitch: step.who === "asha" ? 1.35 : step.who === "guide" ? 0.9 : 1,
              maxMs: estimateMs({ ...step, sounds: undefined }, s.rate) * 2 + 2000,
              speak: voiced,
            },
            ctl.signal,
          );
          // Without our own voice, give the screen reader time to read the line.
          if (!voiced) await wait(estimateMs({ ...step, sounds: undefined }, s.rate), ctl.signal);
          await wait(250, ctl.signal);
        }
      }
      if (ctl.signal.aborted) return;
      abort.current = null;
      setPlaying(null);
      setNow("");
      setLines((l) => [...l, { id: ++id, who: "guide", text: "Demo finished. Try any moment yourself with the links below.", lang: "en-IN" }]);
      announce("Demo finished.");
    },
    [announce, moments, stop],
  );

  // Escape stops the demo from anywhere on the page.
  useEffect(() => {
    if (playing === null) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") stop();
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [playing, stop]);

  const minutes = Math.max(1, Math.round(totalSeconds / 60));

  return (
    <div className="flex flex-col gap-6">
      <div className="card flex flex-col gap-3" data-testid="demo-controls">
        <p className="flex flex-wrap items-center gap-3">
          {playing === null ? (
            <button type="button" className="btn btn-primary btn-lg" onClick={() => void play("all")} data-testid="demo-play-all">
              Play all three moments (about {minutes} minutes)
            </button>
          ) : (
            <button type="button" className="btn btn-primary btn-lg" onClick={() => stop()} data-testid="demo-stop">
              Stop the demo
            </button>
          )}
        </p>
        <p className="text-sm text-muted">
          Sound on; headphones help, because the graph moves from your left ear to your right. Press Escape to stop.
          {settings.screenReaderMode ? " Screen-reader mode is on, so each line is sent to your screen reader." : ""}
        </p>
        {now ? (
          <p className="font-semibold" data-testid="demo-now">
            Playing: {now}
          </p>
        ) : null}
      </div>

      <ol className="grid gap-4 lg:grid-cols-3">
        {moments.map((m, i) => (
          <li key={m.id} className="card flex flex-col gap-2" data-testid={`demo-moment-${m.id}`}>
            <h2 className="text-xl font-bold">{m.title}</h2>
            <p className="text-muted">{m.summary}</p>
            <p className="mt-auto flex flex-wrap gap-2">
              <button
                type="button"
                className="btn"
                onClick={() => void play(i)}
                disabled={playing !== null}
                aria-label={`Play ${m.title}`}
              >
                Play
              </button>
              <Link href={m.tryHref} className="btn">
                {m.tryLabel}
              </Link>
            </p>
          </li>
        ))}
      </ol>

      <section aria-labelledby="demo-transcript-heading" className="card flex flex-col gap-2">
        <h2 id="demo-transcript-heading" className="text-xl font-bold">
          What was said
        </h2>
        {lines.length === 0 ? (
          <p className="text-muted">Press Play. Every line appears here as it is spoken.</p>
        ) : (
          <ol className="flex flex-col gap-2" data-testid="demo-transcript">
            {lines.map((l) => (
              <li key={l.id} className={l.who === "asha" ? "pl-6" : ""}>
                <strong className={l.who === "vaani" ? "text-accent" : l.who === "asha" ? "text-saffron" : "text-muted"}>
                  {WHO[l.who]}:
                </strong>{" "}
                <span lang={l.lang.split("-")[0]}>{l.text}</span>
              </li>
            ))}
          </ol>
        )}
      </section>
    </div>
  );
}
