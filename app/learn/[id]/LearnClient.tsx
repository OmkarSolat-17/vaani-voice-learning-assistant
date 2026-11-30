"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import type { Lesson } from "@/lib/lessons/types";
import { useAnnouncer } from "@/components/AccessibleUI/Announcer";
import { VoiceControls } from "@/components/VoiceControls/VoiceControls";
import { useVoice } from "@/lib/speech/useVoice";
import { useTutor } from "@/lib/tutor/useTutor";
import { buildSystemPrompt } from "@/lib/tutor/prompts";
import { parseCommand } from "@/lib/tutor/commands";

// Phase 2 lesson view: accessible shell + voice loop + streaming LLM tutor.
// The student can drive the whole lesson hands-free (voice commands), with
// on-screen controls as an accessible fallback for low-vision / keyboard users.
export function LearnClient({ lesson }: { lesson: Lesson }) {
  const announce = useAnnouncer();
  const voice = useVoice(announce);
  const tutor = useTutor(buildSystemPrompt(lesson));
  const [started, setStarted] = useState(false);
  const ttsBuffer = useRef("");
  const lastHandled = useRef("");

  const welcome = `Welcome to ${lesson.topic}. ${lesson.sections[0]?.narration ?? ""} Ask me a question, or say repeat, simplify, or quiz me.`;

  // Stream tokens into TTS one sentence at a time for a natural, low-latency feel.
  const speakChunk = useCallback(
    (chunk: string) => {
      ttsBuffer.current += chunk;
      const m = ttsBuffer.current.match(/^(.*?[.!?])\s*([\s\S]*)$/);
      if (m && m[1].trim()) {
        voice.speak(m[1].trim(), { queue: true });
        ttsBuffer.current = m[2] || "";
      }
    },
    [voice],
  );

  const flushTts = useCallback(() => {
    const rest = ttsBuffer.current.trim();
    if (rest) voice.speak(rest, { queue: true });
    ttsBuffer.current = "";
  }, [voice]);

  const handleFinal = useCallback(
    async (transcript: string) => {
      const cmd = parseCommand(transcript);
      switch (cmd.kind) {
        case "repeat":
          voice.speak(tutor.repeat());
          break;
        case "simplify":
          await tutor.simplify(speakChunk);
          flushTts();
          break;
        case "stop":
          voice.cancelSpeech();
          break;
        case "quiz": {
          const q = lesson.quiz[0]?.prompt ?? "No quiz questions yet.";
          announce("Spoken quizzes arrive in Phase 4. First question: " + q);
          voice.speak(q);
          break;
        }
        case "question":
          await tutor.ask(cmd.text, speakChunk);
          flushTts();
          break;
      }
    },
    [voice, tutor, announce, lesson, speakChunk, flushTts],
  );

  // Route finalized speech to the tutor / commands (no echo loop).
  useEffect(() => {
    if (voice.finalTranscript && voice.finalTranscript !== lastHandled.current) {
      lastHandled.current = voice.finalTranscript;
      void handleFinal(voice.finalTranscript);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [voice.finalTranscript]);

  const startLesson = () => {
    setStarted(true);
    voice.speak(welcome);
  };

  const readAll = () => {
    const all = lesson.sections.map((s) => `${s.title}. ${s.narration}`).join(" ");
    voice.speak(all);
  };

  return (
    <>
      {voice.supported === false && (
        <p role="alert" className="mb-4 rounded bg-amber-100 p-3 text-amber-900">
          Speech recognition or synthesis is not supported in this browser. Try Chrome or Edge.
        </p>
      )}
      {tutor.error && (
        <p role="alert" className="mb-4 rounded bg-red-100 p-3 text-red-900">
          Tutor not available: {tutor.error}
        </p>
      )}
      {voice.error && !tutor.error && (
        <p role="alert" className="mb-4 rounded bg-red-100 p-3 text-red-900">
          {voice.error}
        </p>
      )}

      <h1 className="text-2xl font-bold">
        {lesson.subject}: {lesson.topic}
      </h1>
      <p className="mt-1 text-sm text-slate-500">Classes {lesson.classLevel}</p>

      {!started ? (
        <button
          type="button"
          onClick={startLesson}
          className="mt-6 rounded bg-blue-600 px-4 py-2 font-medium text-white focus:outline-none focus-visible:ring-2 focus-visible:ring-blue-300"
        >
          Start lesson
        </button>
      ) : (
        <div className="mt-6">
          <VoiceControls
            listening={voice.listening}
            speaking={voice.speaking}
            disabled={voice.supported === false || tutor.busy}
            onStart={voice.startListening}
            onStop={voice.stopListening}
            onInterrupt={voice.cancelSpeech}
            onRepeat={() => voice.speak(tutor.repeat())}
            onSimplify={async () => {
              await tutor.simplify(speakChunk);
              flushTts();
            }}
          />
          <p className="mt-3 text-sm text-slate-600" aria-live="off">
            {voice.listening
              ? "Listening…"
              : voice.speaking
                ? "Speaking…"
                : tutor.busy
                  ? "Thinking…"
                  : "Ready."}
          </p>
          {voice.transcript && (
            <p className="mt-2 rounded bg-white p-3 text-slate-800">
              <span className="font-semibold">You said:</span> {voice.transcript}
            </p>
          )}
        </div>
      )}

      <section className="mt-8" aria-label="Lesson content">
        <h2 className="text-lg font-semibold">Content</h2>
        <button
          type="button"
          onClick={readAll}
          className="mt-2 rounded bg-blue-600 px-4 py-2 font-medium text-white focus:outline-none focus-visible:ring-2 focus-visible:ring-blue-300"
        >
          Read the whole lesson
        </button>
        <ol className="mt-4 space-y-4">
          {lesson.sections.map((s) => (
            <li key={s.id} className="rounded bg-white p-4 shadow-sm">
              <h3 className="font-semibold">{s.title}</h3>
              <p className="mt-1 text-slate-700">{s.narration}</p>
              {s.examples && s.examples.length > 0 && (
                <ul className="mt-2 list-disc pl-5 text-slate-600">
                  {s.examples.map((ex, i) => (
                    <li key={i}>{ex}</li>
                  ))}
                </ul>
              )}
              <button
                type="button"
                onClick={() => voice.speak(`${s.title}. ${s.narration}`)}
                className="mt-2 text-sm text-blue-700 underline focus:outline-none focus-visible:ring-2 focus-visible:ring-blue-600"
              >
                Read this section
              </button>
            </li>
          ))}
        </ol>
      </section>

      <section className="mt-8" aria-label="Quiz">
        <h2 className="text-lg font-semibold">Practice quiz</h2>
        <p className="mt-1 text-sm text-slate-500">
          Interactive spoken quizzes arrive in Phase 4. Questions are already authored in the lesson content.
        </p>
        <ol className="mt-3 space-y-2">
          {lesson.quiz.map((q, i) => (
            <li key={q.id} className="rounded bg-white p-3 text-slate-800 shadow-sm">
              {i + 1}. {q.prompt}
            </li>
          ))}
        </ol>
      </section>
    </>
  );
}
