"use client";

import Link from "next/link";
import { useCallback, useEffect, useRef, useState } from "react";
import { useAnnouncer } from "@/components/AccessibleUI/Announcer";
import { useVoice } from "@/lib/speech/useVoice";
import { currentSettings, useSettings } from "@/lib/settings/useSettings";
import { playEarcon, vibrate, type Earcon } from "@/lib/audio/earcons";
import { shrinkPhoto } from "@/lib/reader/shrink";
import type { ReaderLang, ReaderMode, ReaderResult } from "@/lib/reader/reader";

// Textbook camera reader. Built for a student who cannot see the screen:
// two large buttons, everything spoken, focus moved to each new result, and
// spoken advice when the photo is blurred or cut off.

const LANGS: { code: ReaderLang; label: string }[] = [
  { code: "en-IN", label: "English" },
  { code: "hi-IN", label: "हिन्दी (Hindi)" },
  { code: "gu-IN", label: "ગુજરાતી (Gujarati)" },
];

export const TIPS =
  "Put the page on a table in good light. Hold the phone flat, about one ruler's length above the page, with the camera facing down. Keep the whole page in view, hold still, and take the photo. If the photo is not clear, VaaNi will tell you how to move the phone.";

/** The server gives up after 45 s; the page waits a little longer, then says so. */
const READ_LIMIT_MS = 55_000;
const STILL_MS = 15_000;

const BUSY: Record<ReaderMode, string> = {
  read: "Reading the page. This takes a few seconds.",
  explain: "Working out an explanation.",
  ask: "Looking for the answer on the page.",
};

interface Turn {
  id: number;
  question: string;
  answer: string;
}

let turnId = 0;

const defaultLang = (lang: string): ReaderLang => (lang.startsWith("hi") ? "hi-IN" : lang.startsWith("gu") ? "gu-IN" : "en-IN");

export function PageReader() {
  const announce = useAnnouncer();
  const [settings] = useSettings();
  const voice = useVoice(announce, {
    lang: settings.lang,
    rate: settings.rate,
    volume: settings.volume,
    earcons: settings.earcons,
    speechOnDevice: settings.speechOnDevice,
  });
  const [chosenLang, setChosenLang] = useState<ReaderLang | null>(null);
  const lang = chosenLang ?? defaultLang(settings.lang);
  const [photo, setPhoto] = useState<string | null>(null);
  const [busy, setBusy] = useState<ReaderMode | null>(null);
  const [result, setResult] = useState<ReaderResult | null>(null);
  const [explanation, setExplanation] = useState<string | null>(null);
  const [problem, setProblem] = useState<string | null>(null);
  const [turns, setTurns] = useState<Turn[]>([]);
  const [question, setQuestion] = useState("");
  const cameraRef = useRef<HTMLInputElement>(null);
  const fileRef = useRef<HTMLInputElement>(null);
  const resultRef = useRef<HTMLHeadingElement>(null);
  const problemRef = useRef<HTMLParagraphElement>(null);
  const explainRef = useRef<HTMLHeadingElement>(null);
  const lastSpoken = useRef("");

  const cue = (e: Earcon) => {
    const s = currentSettings();
    if (s.earcons) playEarcon(e);
    if (s.haptics) vibrate(e);
  };

  /** Speak through VaaNi's voice, or the screen reader in screen-reader mode. */
  const say = useCallback(
    (text: string, speakLang: string = "en-IN") => {
      if (!text) return;
      lastSpoken.current = text;
      const s = currentSettings();
      if (s.autoSpeak && !s.screenReaderMode && voice.ttsSupported !== false) voice.speak(text, { lang: speakLang });
      else announce(text);
    },
    [announce, voice],
  );

  const focusSoon = (el: React.RefObject<HTMLElement | null>) => setTimeout(() => el.current?.focus(), 0);

  const send = useCallback(
    async (mode: ReaderMode, image: string, q?: string): Promise<ReaderResult | null> => {
      if (typeof navigator !== "undefined" && !navigator.onLine) {
        const msg = "You are offline. The camera reader needs the internet. Lessons and practice still work offline.";
        setProblem(msg);
        say(msg);
        focusSoon(problemRef);
        return null;
      }
      setBusy(mode);
      setProblem(null);
      cue("thinking");
      announce(BUSY[mode]);
      // Reassure every 15 seconds, and never wait for ever: a listener cannot see a spinner.
      const still = setInterval(() => announce("Still working on it, please wait."), STILL_MS);
      try {
        const res = await fetch("/api/read", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ image, mode, lang, question: q }),
          signal: AbortSignal.timeout(READ_LIMIT_MS),
        });
        const data = (await res.json().catch(() => null)) as (ReaderResult & { message?: string }) | null;
        if (!res.ok || !data || typeof data.speech !== "string") {
          const msg = data?.message ?? "I could not read the photo just now. Please try again in a minute.";
          setProblem(msg);
          cue("notice");
          say(msg);
          focusSoon(problemRef);
          return null;
        }
        return data;
      } catch (e) {
        const msg =
          (e as Error)?.name === "TimeoutError"
            ? "Reading the photo took too long. Please try again, perhaps with a smaller or clearer photo."
            : "The connection dropped while reading the photo. Please try again.";
        setProblem(msg);
        say(msg);
        focusSoon(problemRef);
        return null;
      } finally {
        clearInterval(still);
        setBusy(null);
      }
    },
    [announce, lang, say],
  );

  const speakResult = (r: ReaderResult, mode: ReaderMode) => {
    // In read mode the page is read in its own printed language; the voice
    // picks a matching voice by script (lib/speech), so pass the student's
    // language only for explanations and answers.
    const speakLang = mode === "read" ? "en-IN" : lang;
    const parts = [r.quality !== "good" ? r.guidance : "", r.title ? `${r.title}.` : "", r.speech].filter(Boolean);
    say(parts.join(" "), speakLang);
  };

  const onPhoto = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = "";
    if (!file) return;
    voice.cancelSpeech();
    setResult(null);
    setExplanation(null);
    setTurns([]);
    let image: string;
    try {
      image = await shrinkPhoto(file);
    } catch {
      const msg = "That file could not be opened as a photo. Please try another one.";
      setProblem(msg);
      say(msg);
      focusSoon(problemRef);
      return;
    }
    setPhoto(image);
    const r = await send("read", image);
    if (!r) return;
    setResult(r);
    cue(r.quality === "good" ? "complete" : "notice");
    focusSoon(resultRef);
    speakResult(r, "read");
  };

  const explain = async () => {
    if (!photo) return;
    voice.cancelSpeech();
    const r = await send("explain", photo);
    if (!r) return;
    setExplanation(r.speech);
    cue("complete");
    focusSoon(explainRef);
    speakResult({ ...r, title: "" }, "explain");
  };

  const ask = async (text: string) => {
    const q = text.trim();
    if (!photo || !q) return;
    voice.cancelSpeech();
    const r = await send("ask", photo, q);
    if (!r) return;
    setTurns((t) => [...t, { id: ++turnId, question: q, answer: r.speech }]);
    setQuestion("");
    cue("complete");
    say(r.speech, lang);
  };

  // A spoken question is asked straight away.
  const askRef = useRef(ask);
  useEffect(() => {
    askRef.current = ask;
  });
  const lastResult = useRef(0);
  useEffect(() => {
    const r = voice.finalResult;
    if (r && r.id !== lastResult.current) {
      lastResult.current = r.id;
      void askRef.current(r.text);
    }
  }, [voice.finalResult]);

  const reset = () => {
    voice.cancelSpeech();
    setPhoto(null);
    setResult(null);
    setExplanation(null);
    setTurns([]);
    setProblem(null);
    cameraRef.current?.focus();
  };

  return (
    <div className="flex flex-col gap-6">
      <header className="flex flex-col gap-3">
        <p className="chip w-fit">New · needs the internet</p>
        <h1 className="text-4xl font-extrabold">Read a page</h1>
        <p className="max-w-3xl text-lg text-muted">
          Take a photo of a page from your textbook or a worksheet. VaaNi reads it aloud, describes diagrams and tables in
          words, explains it simply, and answers your questions about it.
        </p>
      </header>

      <section aria-labelledby="take-heading" className="card flex flex-col gap-4">
        <h2 id="take-heading" className="text-2xl font-bold">
          1. Take a photo
        </h2>
        <p>{TIPS}</p>
        <div className="flex flex-wrap gap-3">
          <button
            type="button"
            className="btn btn-primary btn-lg"
            onClick={() => cameraRef.current?.click()}
            disabled={busy !== null}
            data-testid="reader-camera"
          >
            Take a photo of a page
          </button>
          <button type="button" className="btn btn-lg" onClick={() => fileRef.current?.click()} disabled={busy !== null}>
            Choose a saved photo
          </button>
          <button type="button" className="btn btn-teal" onClick={() => say(TIPS)}>
            Listen to the tips
          </button>
        </div>
        {/* Hidden file inputs: the buttons above open them. capture opens the back camera on phones. */}
        <input
          ref={cameraRef}
          type="file"
          accept="image/*"
          capture="environment"
          className="sr-only"
          tabIndex={-1}
          aria-hidden="true"
          onChange={onPhoto}
          data-testid="reader-camera-input"
        />
        <input ref={fileRef} type="file" accept="image/*" className="sr-only" tabIndex={-1} aria-hidden="true" onChange={onPhoto} />
        <label className="flex max-w-xs flex-col gap-1">
          <span className="font-semibold">Explain and answer in</span>
          <select className="field" value={lang} onChange={(e) => setChosenLang(e.target.value as ReaderLang)} data-testid="reader-lang">
            {LANGS.map((l) => (
              <option key={l.code} value={l.code}>
                {l.label}
              </option>
            ))}
          </select>
        </label>
        <p className="text-sm text-muted">
          Privacy: the photo is sent to the AI service set up for this copy of VaaNi (for example Google Gemini) to be read.
          VaaNi does not save it. Do not photograph faces, phone numbers or addresses.
        </p>
      </section>

      <p role="status" className="sr-only">
        {busy ? BUSY[busy] : ""}
      </p>
      {busy ? (
        <p className="card flex items-center gap-3" aria-hidden="true">
          <span className="text-2xl">⏳</span>
          {BUSY[busy]}
        </p>
      ) : null}

      {problem ? (
        <p ref={problemRef} tabIndex={-1} className="card border-warn bg-warn-soft" data-testid="reader-problem">
          {problem}
        </p>
      ) : null}

      {result ? (
        <section aria-labelledby="result-heading" className="card flex flex-col gap-4" data-testid="reader-result">
          <h2 id="result-heading" ref={resultRef} tabIndex={-1} className="text-2xl font-bold">
            2. {result.title || "The page"}
          </h2>
          {result.quality !== "good" && result.guidance ? (
            <p className="rounded-xl border border-warn bg-warn-soft p-3" data-testid="reader-guidance">
              <strong>Photo tip:</strong> {result.guidance}
            </p>
          ) : null}
          <div className="flex flex-col gap-2 whitespace-pre-line text-lg leading-relaxed" data-testid="reader-speech">
            {result.speech}
          </div>
          <div className="flex flex-wrap gap-3">
            <button type="button" className="btn btn-teal" onClick={() => speakResult(result, "read")}>
              Read it again
            </button>
            <button type="button" className="btn" onClick={() => voice.cancelSpeech()}>
              Stop
            </button>
            <button type="button" className="btn btn-saffron" onClick={explain} disabled={busy !== null}>
              Explain this page
            </button>
            <button type="button" className="btn" onClick={reset}>
              Take another photo
            </button>
          </div>
          {photo ? (
            // For a sighted helper checking what was photographed.
            // eslint-disable-next-line @next/next/no-img-element -- a local data URL, not a remote image
            <img src={photo} alt="The photo you took" className="max-h-64 w-fit rounded-xl border border-line" />
          ) : null}
        </section>
      ) : null}

      {explanation ? (
        <section aria-labelledby="explain-heading" className="card flex flex-col gap-3" data-testid="reader-explanation">
          <h2 id="explain-heading" ref={explainRef} tabIndex={-1} className="text-2xl font-bold">
            Explanation
          </h2>
          <div className="whitespace-pre-line text-lg leading-relaxed" lang={lang}>
            {explanation}
          </div>
        </section>
      ) : null}

      {result ? (
        <section aria-labelledby="ask-heading" className="card flex flex-col gap-3">
          <h2 id="ask-heading" className="text-2xl font-bold">
            3. Ask about this page
          </h2>
          <form
            className="flex flex-wrap items-end gap-3"
            onSubmit={(e) => {
              e.preventDefault();
              void ask(question);
            }}
          >
            <label className="flex min-w-[16rem] flex-1 flex-col gap-1">
              <span className="font-semibold">Your question</span>
              <input
                className="field"
                value={question}
                onChange={(e) => setQuestion(e.target.value)}
                placeholder="For example: what does the table show?"
                data-testid="reader-question"
              />
            </label>
            <button type="submit" className="btn btn-primary" disabled={busy !== null || !question.trim()}>
              Ask
            </button>
            {voice.sttSupported ? (
              <button
                type="button"
                className="btn btn-speak"
                aria-pressed={voice.listening}
                onClick={() => (voice.listening ? voice.stopListening() : voice.startListening())}
              >
                {voice.listening ? "Stop listening" : "Speak your question"}
              </button>
            ) : null}
          </form>
          {turns.length ? (
            <ol className="flex flex-col gap-3" aria-label="Questions and answers" data-testid="reader-answers">
              {turns.map((t) => (
                <li key={t.id} className="rounded-xl border border-line p-3">
                  <p className="font-semibold">You asked: {t.question}</p>
                  <p className="mt-1 whitespace-pre-line" lang={lang}>
                    {t.answer}
                  </p>
                </li>
              ))}
            </ol>
          ) : null}
        </section>
      ) : null}

      <p className="text-muted">
        VaaNi can misread a page, especially handwriting or a blurred photo. For an exam, check with your teacher.{" "}
        <Link href="/" className="link">
          Back to lessons
        </Link>
      </p>
    </div>
  );
}
