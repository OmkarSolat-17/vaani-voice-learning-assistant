"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import type { Lesson } from "@/lib/lessons/types";
import { useAnnouncer } from "@/components/AccessibleUI/Announcer";
import { VoiceControls } from "@/components/VoiceControls/VoiceControls";
import { useVoice } from "@/lib/speech/useVoice";
import { useTutor } from "@/lib/tutor/useTutor";
import { parseCommand } from "@/lib/tutor/commands";
import { evaluateAnswer } from "@/lib/quiz/evaluate";
import { getProgressRepository, getStudentId } from "@/lib/progress/store";
import { newProgress } from "@/lib/progress/model";
import { takeSentences } from "@/lib/speech/sentences";
import { startFlow, nextStep, gotoQuiz, phaseLabel, type LessonStep } from "@/lib/lessons/flow";

// Phase 3/4 lesson view: walks the student through the lesson step by step and
// runs an interactive spoken quiz, all by voice. On-screen controls remain an
// accessible fallback.
export function LearnClient({ lesson }: { lesson: Lesson }) {
  const announce = useAnnouncer();
  const voice = useVoice(announce);
  const tutor = useTutor(lesson);
  const [step, setStep] = useState<LessonStep>({ kind: "welcome" });
  const [scores, setScores] = useState<{ questionId: string; correct: boolean }[]>([]);
  const [started, setStarted] = useState(false);
  const ttsBuffer = useRef("");
  const lastHandled = useRef("");

  const welcome = `Welcome to ${lesson.topic}. Let's learn it section by section. Say next to continue, or ask me a question anytime.`;

  // Stream tokens into TTS one sentence at a time for a natural, low-latency feel.
  const speakChunk = useCallback(
    (chunk: string) => {
      ttsBuffer.current += chunk;
      const { sentences, rest } = takeSentences(ttsBuffer.current);
      sentences.forEach((sentence) => voice.speak(sentence, { queue: true }));
      ttsBuffer.current = rest;
    },
    [voice],
  );

  const flushTts = useCallback(() => {
    const rest = ttsBuffer.current.trim();
    if (rest) voice.speak(rest, { queue: true });
    ttsBuffer.current = "";
  }, [voice]);

  // Persist lesson completion (sections done + quiz scores) to IndexedDB.
  const saveProgress = useCallback(
    (finalScores: { questionId: string; correct: boolean }[]) => {
      const now = new Date().toISOString();
      getProgressRepository()
        .save({
          ...newProgress(lesson.id, getStudentId(), now),
          position: { kind: "summary" },
          completed: true,
          completedSections: lesson.sections.map((s) => s.id),
          quizScores: finalScores,
        })
        .then(() => announce("Your progress has been saved."))
        .catch(() => announce("Could not save progress on this device."));
    },
    [lesson, announce],
  );

  // Speak the content for the current step.
  const presentStep = useCallback(
    (s: LessonStep) => {
      switch (s.kind) {
        case "welcome":
          voice.speak(welcome);
          break;
        case "section": {
          const sec = lesson.sections[s.index];
          voice.speak(`${sec.title}. ${sec.narration}`);
          announce(`Section ${s.index + 1} of ${lesson.sections.length}: ${sec.title}`);
          break;
        }
        case "practice": {
          const p = lesson.practice?.[s.index];
          voice.speak(`Practice. ${p?.prompt ?? ""} Try it, then tell me your answer or ask for help.`);
          break;
        }
        case "quiz": {
          const q = lesson.quiz[s.index];
          voice.speak(`Question ${s.index + 1} of ${lesson.quiz.length}. ${q?.prompt ?? ""}`);
          announce(`Question ${s.index + 1} of ${lesson.quiz.length}`);
          break;
        }
        case "summary": {
          const correct = scores.filter((x) => x.correct).length;
          voice.speak(
            `That's the end of the lesson. You answered ${correct} out of ${lesson.quiz.length} quiz questions correctly. Well done!`,
          );
          break;
        }
      }
    },
    [voice, announce, lesson, welcome, scores],
  );

  // Evaluate a spoken quiz answer, give feedback, and advance.
  const answerQuiz = useCallback(
    async (text: string) => {
      if (step.kind !== "quiz") return;
      const q = lesson.quiz[step.index];
      if (!q) return;
      const res = evaluateAnswer(q, text);
      const newScores = [...scores, { questionId: q.id, correct: res.correct }];
      setScores(newScores);
      voice.speak(res.feedback);
      const nxt = nextStep(step, lesson);
      setStep(nxt);
      if (nxt.kind === "summary") {
        const correct = newScores.filter((x) => x.correct).length;
        voice.speak(
          `That's the end of the lesson. You answered ${correct} out of ${lesson.quiz.length} quiz questions correctly. Well done!`,
        );
        announce(`Lesson complete: ${correct} of ${lesson.quiz.length} correct.`);
        saveProgress(newScores);
      } else {
        presentStep(nxt);
      }
    },
    [lesson, step, scores, voice, presentStep, announce, saveProgress],
  );

  const advance = useCallback(() => {
    const nxt = nextStep(step, lesson);
    setStep(nxt);
    presentStep(nxt);
  }, [step, lesson, presentStep]);

  const handleFinal = useCallback(
    async (transcript: string) => {
      const cmd = parseCommand(transcript);
      switch (cmd.kind) {
        case "repeat":
          presentStep(step);
          break;
        case "quiz":
          if (step.kind !== "quiz") {
            const nxt = gotoQuiz();
            setStep(nxt);
            presentStep(nxt);
          }
          break;
        case "stop":
          voice.cancelSpeech();
          break;
        case "simplify":
          await tutor.ask("simplify", {}, speakChunk);
          flushTts();
          break;
        case "next":
          advance();
          break;
        case "question":
          if (step.kind === "quiz") {
            await answerQuiz(cmd.text);
          } else {
            await tutor.ask("ask", { text: cmd.text }, speakChunk);
            flushTts();
          }
          break;
      }
    },
    [step, voice, tutor, presentStep, advance, answerQuiz, speakChunk, flushTts],
  );

  // Route finalized speech to the flow / tutor (no echo loop).
  useEffect(() => {
    if (voice.finalTranscript && voice.finalTranscript !== lastHandled.current) {
      lastHandled.current = voice.finalTranscript;
      void handleFinal(voice.finalTranscript);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [voice.finalTranscript]);

  const startLesson = () => {
    setStarted(true);
    setScores([]);
    const first = startFlow();
    setStep(first);
    presentStep(first);
  };

  const correctCount = scores.filter((s) => s.correct).length;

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
          <p className="font-semibold" aria-live="off">
            {phaseLabel(step, lesson)}
            {lesson.quiz.length > 0 && `  •  Score: ${correctCount}/${lesson.quiz.length}`}
          </p>
          <VoiceControls
            answering={step.kind === "quiz"}
            speaking={voice.speaking}
            paused={voice.paused}
            disabled={voice.supported === false || tutor.busy}
            rate={1}
            showQuiz={step.kind !== "quiz"}
            onNext={advance}
            onRepeat={() => presentStep(step)}
            onSimplify={async () => {
              await tutor.ask("simplify", {}, speakChunk);
              flushTts();
            }}
            onExample={() => undefined}
            onHint={() => undefined}
            onPauseResume={voice.paused ? voice.resumeSpeech : voice.pauseSpeech}
            onStop={voice.cancelSpeech}
            onQuiz={() => undefined}
            onSlower={() => undefined}
            onFaster={() => undefined}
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
        <ol className="mt-4 space-y-4">
          {lesson.sections.map((s, i) => (
            <li
              key={s.id}
              className={`rounded bg-white p-4 shadow-sm ${step.kind === "section" && step.index === i ? "ring-2 ring-blue-500" : ""}`}
            >
              <h3 className="font-semibold">{s.title}</h3>
              <p className="mt-1 text-slate-700">{s.narration}</p>
              {s.examples && s.examples.length > 0 && (
                <ul className="mt-2 list-disc pl-5 text-slate-600">
                  {s.examples.map((ex, i) => (
                    <li key={i}>{ex}</li>
                  ))}
                </ul>
              )}
            </li>
          ))}
        </ol>
      </section>
    </>
  );
}
