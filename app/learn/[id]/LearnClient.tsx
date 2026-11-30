"use client";

import { useEffect, useState } from "react";
import type { Lesson } from "@/lib/lessons/types";
import { useAnnouncer } from "@/components/AccessibleUI/Announcer";
import { VoiceControls } from "@/components/VoiceControls/VoiceControls";
import { useVoice } from "@/lib/speech/useVoice";

// Phase 1 lesson view: accessible shell + voice loop wired to the speech
// engines. The conversational tutor (LLM) and interactive quizzes arrive in
// Phases 2 and 4; for now, spoken input is echoed back so the voice pipeline
// can be validated end-to-end.
export function LearnClient({ lesson }: { lesson: Lesson }) {
  const announce = useAnnouncer();
  const voice = useVoice(announce);
  const [lastSpoken, setLastSpoken] = useState("");

  // Pre-LLM demo: echo finalized speech back to the user.
  useEffect(() => {
    if (voice.finalTranscript) {
      voice.speak("You said: " + voice.finalTranscript);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [voice.finalTranscript]);

  const readSection = (text: string) => {
    setLastSpoken(text);
    voice.speak(text);
  };

  const readAll = () => {
    const all = lesson.sections.map((s) => `${s.title}. ${s.narration}`).join(" ");
    setLastSpoken(all);
    voice.speak(all);
  };

  const repeat = () => {
    if (lastSpoken) voice.speak(lastSpoken);
  };

  return (
    <>
      {voice.supported === false && (
        <p role="alert" className="mb-4 rounded bg-amber-100 p-3 text-amber-900">
          Speech recognition or synthesis is not supported in this browser. Try Chrome or Edge.
        </p>
      )}
      {voice.error && (
        <p role="alert" className="mb-4 rounded bg-red-100 p-3 text-red-900">
          {voice.error}
        </p>
      )}

      <h1 className="text-2xl font-bold">
        {lesson.subject}: {lesson.topic}
      </h1>
      <p className="mt-1 text-sm text-slate-500">Classes {lesson.classLevel}</p>

      <div className="mt-6">
        <VoiceControls
          listening={voice.listening}
          speaking={voice.speaking}
          disabled={voice.supported === false}
          onStart={voice.startListening}
          onStop={voice.stopListening}
          onInterrupt={voice.cancelSpeech}
          onRepeat={repeat}
        />
        <p className="mt-3 text-sm text-slate-600" aria-live="off">
          {voice.listening ? "Listening…" : voice.speaking ? "Speaking…" : "Ready."}
        </p>
        {voice.transcript && (
          <p className="mt-2 rounded bg-white p-3 text-slate-800">
            <span className="font-semibold">You said:</span> {voice.transcript}
          </p>
        )}
      </div>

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
                onClick={() => readSection(`${s.title}. ${s.narration}`)}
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
