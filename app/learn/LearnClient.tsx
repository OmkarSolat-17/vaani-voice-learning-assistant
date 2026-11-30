"use client";
import React, { useState, useEffect, useCallback } from "react";
import { AnnouncerProvider, useAnnouncer } from "@/components/AccessibleUI/Announcer";
import { VoiceControls } from "@/components/VoiceControls/Controls";
import { useVoice } from "@/lib/speech/useVoice";
import { Quiz } from "@/components/Quiz/Quiz";
import { getProgressRepository, getStudentId } from "@/lib/progress/store";

/**
 * LearnClient renders the lesson flow and launches the quiz at the end.
 * It receives a fully typed lesson object (as defined in the JSON files).
 */
export function LearnClient({ lesson }: { lesson: any }) {
  const announce = useAnnouncer();
  const { startListening, stopListening, listening, speak, cancelSpeech } = useVoice(announce);

  const [sectionIdx, setSectionIdx] = useState(0);
  const [showQuiz, setShowQuiz] = useState(false);
  const [quizResults, setQuizResults] = useState<Array<{ id: string; correct: boolean }>>([]n);

  // Helper to speak a lesson section and advance when done.
  const speakSection = useCallback(async (idx: number) => {
    const sec = lesson.sections[idx];
    if (!sec) return;
    // Simple speak of the narration (no streaming LLM for demo).
    await speak(sec.narration, { queue: true });
    // After speaking, advance to next section automatically.
    setSectionIdx((c) => c + 1);
  }, [lesson, speak]);

  // When we reach the end of sections, show the quiz.
  useEffect(() => {
    if (sectionIdx >= lesson.sections.length) {
      setShowQuiz(true);
    } else {
      // Speak the next section.
      speakSection(sectionIdx);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [sectionIdx, lesson.sections.length]);

  const handleQuizComplete = async (results: Array<{ id: string; correct: boolean }>) => {
    setQuizResults(results);
    // Persist progress.
    const repo = getProgressRepository();
    const studentId = getStudentId();
    await repo.save({
      lessonId: lesson.id,
      studentId,
      completedSections: lesson.sections.map((s: any) => s.id),
      quizScores: results.map((r) => ({ questionId: r.id, correct: r.correct })),
      lastVisited: new Date().toISOString(),
      updatedAt: new Date().toISOString(),
    });
    announce("Lesson and quiz completed. Progress saved.");
  };

  if (showQuiz) {
    return (
      <AnnouncerProvider>
        <Quiz items={lesson.quiz} onComplete={handleQuizComplete} />
        {quizResults.length > 0 && (
          <div className="mt-4 p-2 border-t">
            <h4 className="font-medium">Quiz Summary</h4>
            <ul>
              {quizResults.map((r) => (
                <li key={r.id}>
                  Question {r.id}: {r.correct ? "✅ Correct" : "❌ Incorrect"}
                </li>
              ))}
            </ul>
          </div>
        )}
      </AnnouncerProvider>
    );
  }

  // Lesson rendering – simple title and current section text.
  const currentSec = lesson.sections[sectionIdx];
  return (
    <AnnouncerProvider>
      <main className="prose mx-auto max-w-2xl py-8">
        <h1>{lesson.topic}</h1>
        <section className="mt-6">
          <h2>{currentSec?.title}</h2>
          <p>{currentSec?.narration}</p>
          {currentSec?.examples?.length > 0 && (
            <ul>
              {currentSec.examples.map((ex: string, i: number) => (
                <li key={i}>{ex}</li>
              ))}
            </ul>
          )}
        </section>
        <VoiceControls
          listening={listening}
          onStart={startListening}
          onStop={stopListening}
          onInterrupt={cancelSpeech}
          onRepeat={() => speak(currentSec?.narration ?? "")}
          onSimplify={() => {
            // Simple fallback: ask LLM to rephrase – omitted for MVP.
            announce("Simplify command not implemented in demo.");
          }}
        />
      </main>
    </AnnouncerProvider>
  );
}
