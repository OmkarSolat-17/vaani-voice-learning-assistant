"use client";

import { useCallback, useEffect, useRef, useState, type KeyboardEvent } from "react";
import { useAnnouncer } from "@/components/AccessibleUI/Announcer";
import { TranscriptLog, type TranscriptEntry } from "@/components/Learn/TranscriptLog";
import { useVoice } from "@/lib/speech/useVoice";
import { useSettings } from "@/lib/settings/useSettings";
import { callTurn, startCall, type CallInput, type Turn } from "@/lib/phone/ivr";

let entryId = 0;

const KEYS = ["1", "2", "3", "4", "5", "6", "7", "8", "9", "*", "0", "#"] as const;
const keyName = (k: string) => (k === "*" ? "star" : k === "#" ? "hash" : k);
const typedWords = (s: string) => s.split("").map(keyName).join(" ");

// Try the phone line in the browser: the same call logic as the real line
// (lib/phone/ivr.ts), with an on-screen keypad. Works offline.
export function PhoneSimulator() {
  const announce = useAnnouncer();
  const [settings] = useSettings();
  const voice = useVoice(announce, {
    lang: settings.lang,
    rate: settings.rate,
    volume: settings.volume,
    earcons: settings.earcons,
    speechOnDevice: settings.speechOnDevice,
  });
  const [turn, setTurn] = useState<Turn | null>(null);
  const [typed, setTyped] = useState("");
  const [entries, setEntries] = useState<TranscriptEntry[]>([]);
  const settingsRef = useRef(settings);
  useEffect(() => {
    settingsRef.current = settings;
  });
  const keypadRef = useRef<HTMLDivElement>(null);
  const [focusKeypad, setFocusKeypad] = useState(false);
  useEffect(() => {
    if (!focusKeypad || !keypadRef.current) return;
    keypadRef.current.querySelector("button")?.focus();
    setFocusKeypad(false);
  }, [focusKeypad, turn]);

  const play = useCallback(
    (t: Turn, student?: string) => {
      setTurn(t);
      setTyped("");
      setEntries((e) =>
        [
          ...e,
          ...(student ? [{ id: ++entryId, role: "student" as const, text: student }] : []),
          ...t.say.map((l) => ({
            id: ++entryId,
            role: "tutor" as const,
            text: l.text,
            lang: l.lang === "hi-IN" ? "hi" : undefined,
          })),
          ...(t.gather ? [] : [{ id: ++entryId, role: "system" as const, text: "Call ended.", tone: "notice" as const }]),
        ].slice(-60),
      );
      const s = settingsRef.current;
      if (s.autoSpeak && !s.screenReaderMode && voice.ttsSupported !== false) {
        t.say.forEach((l, i) => voice.speak(l.text, { lang: l.lang, queue: i > 0 }));
      } else {
        announce(t.say.map((l) => l.text).join(" "));
      }
    },
    [announce, voice],
  );

  const call = () => {
    setEntries([]);
    play(startCall(Math.floor(Math.random() * 2 ** 31)));
    setFocusKeypad(true);
  };

  const send = useCallback(
    (input: CallInput, said: string) => {
      if (!turn?.gather) return;
      voice.cancelSpeech();
      play(callTurn(turn.state, input), said);
    },
    [turn, play, voice],
  );

  const press = useCallback(
    (k: string) => {
      if (!turn?.gather) return;
      if (turn.gather === "key") return send({ digits: k }, `Pressed ${keyName(k)}`);
      if (k === "#") return send({ digits: typed }, typed ? `Typed ${typedWords(typed)}, then hash` : "Pressed hash");
      if (typed.length < 12) setTyped((s) => s + k);
    },
    [turn, typed, send],
  );

  const onKeyDown = (e: KeyboardEvent<HTMLDivElement>) => {
    if (e.altKey || e.ctrlKey || e.metaKey) return;
    if (/^[0-9*#]$/.test(e.key)) {
      e.preventDefault();
      press(e.key);
    } else if (e.key === "Backspace" && typed) {
      e.preventDefault();
      setTyped((s) => s.slice(0, -1));
    }
  };

  const live = !!turn?.gather;

  return (
    <section aria-labelledby="sim-heading" className="card flex flex-col gap-4" data-testid="phone-sim">
      <h2 id="sim-heading" className="text-xl font-semibold">
        Try it here
      </h2>
      <p>
        This works exactly like the phone line, with the keypad on screen. You can also type the keys 0 to 9, star and hash on your
        keyboard while the keypad has focus.
      </p>
      <div className="flex flex-wrap gap-2">
        <button type="button" className="btn btn-primary" onClick={call} data-testid="phone-call">
          {turn ? "Call again" : "Start practice call"}
        </button>
        {live && (
          <>
            <button type="button" className="btn" onClick={() => send({ silence: true }, "(silence)")}>
              Stay silent
            </button>
            <button
              type="button"
              className="btn"
              onClick={() => {
                voice.cancelSpeech();
                play({ ...turn!, say: [...turn!.say], gather: null });
              }}
            >
              Hang up
            </button>
          </>
        )}
      </div>
      {live && (
        <>
          <p className="text-lg" data-testid="phone-typed">
            {turn!.gather === "key" ? "Press one key." : typed ? `Typed: ${typed}` : "Type your answer, then press hash."}
          </p>
          <div
            ref={keypadRef}
            role="group"
            aria-label="Phone keypad"
            onKeyDown={onKeyDown}
            className="grid max-w-xs grid-cols-3 gap-2"
            data-testid="phone-keypad"
          >
            {KEYS.map((k) => (
              <button
                key={k}
                type="button"
                className="btn text-2xl"
                aria-label={keyName(k)}
                onClick={() => press(k)}
                data-key={k}
              >
                {k}
              </button>
            ))}
          </div>
        </>
      )}
      <TranscriptLog entries={entries} />
    </section>
  );
}
