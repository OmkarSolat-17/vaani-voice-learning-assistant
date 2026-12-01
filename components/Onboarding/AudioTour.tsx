"use client";

import Link from "next/link";
import { useCallback, useEffect, useRef, useState, useSyncExternalStore } from "react";
import { useAnnouncer } from "@/components/AccessibleUI/Announcer";
import { useVoice } from "@/lib/speech/useVoice";
import { useSettings } from "@/lib/settings/useSettings";
import { clampRate } from "@/lib/settings/settings";
import { micPermissionSteps } from "@/lib/speech/errors";
import { shortcutLabel } from "@/lib/a11y/shortcuts";
import { TOUR, type TourStepId } from "@/lib/onboarding/tour";

const noop = () => () => {};

// First-run audio tour: one minute, spoken, with a real microphone check and
// help when the microphone is blocked. Shown on the home page until finished
// or skipped; it can be replayed from Settings.
export function AudioTour() {
  // Only after hydration: avoids flashing the card for returning students.
  const hydrated = useSyncExternalStore(noop, () => true, () => false);
  const announce = useAnnouncer();
  const [settings, updateSettings] = useSettings();
  const voice = useVoice(announce, {
    lang: settings.lang,
    rate: settings.rate,
    volume: settings.volume,
    earcons: settings.earcons,
    speechOnDevice: settings.speechOnDevice,
  });
  const [step, setStep] = useState<TourStepId | "offer">("offer");
  const [heard, setHeard] = useState<string | null>(null);
  const headingRef = useRef<HTMLHeadingElement>(null);
  const settingsRef = useRef(settings);
  useEffect(() => {
    settingsRef.current = settings;
  });

  const say = useCallback(
    (text: string, opts: { rate?: number } = {}) => {
      const s = settingsRef.current;
      if (s.autoSpeak && !s.screenReaderMode && voice.ttsSupported !== false) voice.speak(text, opts);
      else announce(text);
    },
    [announce, voice],
  );

  const go = useCallback(
    (id: TourStepId) => {
      setStep(id);
      setHeard(null);
      say(TOUR[id].speech(settingsRef.current.shortcutKeys));
    },
    [say],
  );

  // Move focus to each new step so screen readers start reading it.
  useEffect(() => {
    if (step !== "offer") headingRef.current?.focus();
  }, [step]);

  // Microphone check: anything recognised means it works.
  const lastResult = useRef(0);
  useEffect(() => {
    const r = voice.finalResult;
    if (!r || r.id === lastResult.current || step !== "mic") return;
    lastResult.current = r.id;
    const msg = `I heard: ${r.text}. Your microphone works!`;
    setHeard(r.text);
    say(msg);
  }, [voice.finalResult, step, say]);

  const finish = () => {
    voice.cancelSpeech();
    updateSettings({ onboarded: true });
    announce("Tour finished.");
  };

  if (!hydrated || settings.onboarded) return null;

  if (step === "offer") {
    return (
      <section aria-labelledby="tour-offer" className="card flex flex-col gap-3 border-2 border-accent" data-testid="audio-tour">
        <h2 id="tour-offer" className="text-xl font-semibold">
          New to VaaNi? Take the one-minute audio tour
        </h2>
        <p>VaaNi will talk you through setting your voice speed, checking your microphone, and the three commands you need.</p>
        <div className="flex flex-wrap gap-2">
          <button type="button" className="btn btn-primary btn-lg" onClick={() => go("voice")}>
            Start the audio tour
          </button>
          <button type="button" className="btn" onClick={finish}>
            Skip, I know VaaNi
          </button>
        </div>
      </section>
    );
  }

  const blocked = voice.error && /blocked/i.test(voice.error);
  const ua = typeof navigator === "undefined" ? "" : navigator.userAgent;
  const index = (["voice", "mic", "keys", "done"] as const).indexOf(step) + 1;

  return (
    <section aria-labelledby="tour-heading" className="card flex flex-col gap-3 border-2 border-accent" data-testid="audio-tour">
      <h2 id="tour-heading" ref={headingRef} tabIndex={-1} className="text-xl font-semibold">
        Audio tour, step {index} of 4: {TOUR[step].title}
      </h2>
      <p data-testid="tour-text">{TOUR[step].speech(settings.shortcutKeys)}</p>

      {step === "voice" ? (
        <div className="flex flex-wrap gap-2">
          {[
            ["Slower", -0.1],
            ["Faster", 0.1],
          ].map(([label, d]) => (
            <button
              key={label}
              type="button"
              className="btn"
              onClick={() => {
                const rate = clampRate(settingsRef.current.rate + (d as number));
                updateSettings({ rate });
                say(`Speed ${rate.toFixed(1)}. Is this better?`, { rate });
              }}
            >
              {label}
            </button>
          ))}
          <button type="button" className="btn btn-primary" onClick={() => go("mic")}>
            That&apos;s fine, next
          </button>
          <button
            type="button"
            className="btn"
            onClick={() => {
              voice.cancelSpeech();
              updateSettings({ screenReaderMode: true });
              settingsRef.current = { ...settingsRef.current, screenReaderMode: true, autoSpeak: false };
              announce("Screen-reader mode on. VaaNi will speak through your screen reader.");
              go("mic");
            }}
          >
            I use a screen reader
          </button>
        </div>
      ) : null}

      {step === "mic" ? (
        <div className="flex flex-col gap-3">
          {voice.sttSupported === false ? (
            <p role="status">
              This browser can&apos;t recognise speech. Everything in VaaNi also works by typing. Chrome and Edge support
              talking.
            </p>
          ) : (
            <div className="flex flex-wrap gap-2">
              <button
                type="button"
                className="btn btn-primary"
                aria-pressed={voice.listening}
                onClick={() => (voice.listening ? voice.stopListening() : voice.startListening())}
              >
                {voice.listening ? "Listening… say hello VaaNi" : "Test microphone"}
              </button>
            </div>
          )}
          {heard ? (
            <p role="status" className="font-semibold">
              Heard: {heard}. Your microphone works.
            </p>
          ) : null}
          {blocked ? (
            <div role="alert" className="flex flex-col gap-2">
              <p className="font-semibold">The microphone is blocked. Here is how to allow it:</p>
              <ol className="list-decimal pl-6">
                {micPermissionSteps(ua).map((s) => (
                  <li key={s}>{s}</li>
                ))}
              </ol>
            </div>
          ) : null}
          <div className="flex flex-wrap gap-2">
            <button type="button" className="btn" onClick={() => go("keys")}>
              {heard ? "Next" : "Skip, I'll type instead"}
            </button>
          </div>
        </div>
      ) : null}

      {step === "keys" ? (
        <div className="flex flex-wrap gap-2">
          <button type="button" className="btn btn-primary" onClick={() => go("done")}>
            Next
          </button>
          <button type="button" className="btn" onClick={() => say(TOUR.keys.speech(settings.shortcutKeys))}>
            Say it again
          </button>
        </div>
      ) : null}

      {step === "done" ? (
        <div className="flex flex-wrap gap-2">
          <button
            type="button"
            className="btn btn-primary"
            onClick={() => {
              finish();
              // The tour card goes away; land on the Continue button.
              setTimeout(() => document.querySelector<HTMLElement>("[data-testid=continue-card] a")?.focus(), 50);
            }}
          >
            Go to my first lesson
          </button>
          <button type="button" className="btn" onClick={finish}>
            Finish tour
          </button>
        </div>
      ) : null}

      <p className="text-sm text-muted">
        You can replay this tour any time from{" "}
        <Link href="/settings" className="link">
          Settings
        </Link>
        . Press {shortcutLabel("toggleMic", settings.shortcutKeys)} on any page to talk.
      </p>
    </section>
  );
}
