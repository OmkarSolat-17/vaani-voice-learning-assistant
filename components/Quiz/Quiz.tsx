"use client";
import React, { useState } from "react";
import { Announcer } from "@/components/AccessibleUI/Announcer";
import { useVoice } from "@/lib/speech/useVoice";
import { evaluateAnswer, QuizItem } from "@/lib/quiz/evaluate";

/**
 * Quiz component for a lesson.
 * Props:
 *   - items: array of QuizItem objects from the lesson JSON.
 *   - onComplete?: (results: { id: string; correct: boolean }[]) => void;
 */
export function Quiz({
  items,
  onComplete,
}: {
  items: QuizItem[];
  onComplete?: (results: { id: string; correct: boolean }[]) => void;
}) {
  const [current, setCurrent] = useState(0);
  const [answers, setAnswers] = useState<{ id: string; correct: boolean }[]>([]);
  const [awaiting, setAwaiting] = useState(false);
  const { startListening, stopListening, listening, speak, cancelSpeech } = useVoice(
    (msg) => console.log("Announce:", msg),
  );

  const handleStart = () => {
    setAwaiting(true);
    startListening();
  };

  // Called when the voice hook reports a final transcript via finalTranscript.
  // For simplicity we listen to the `listening` flag turning false after a final
  // result – the hook sets `listening` to false when onResult with isFinal.
  // We'll poll `listening` via effect.
  React.useEffect(() => {
    if (!listening && awaiting) {
      // The STT hook will have placed the final transcript in its state –
      // however we don't have direct access here. To keep the component
      // simple, we request the user to click a button after they have spoken.
      // In a full implementation we'd expose `finalTranscript` from the hook.
    }
  }, [listening, awaiting]);

  // For this MVP we provide a manual submit field to capture the answer.
  const [textAnswer, setTextAnswer] = useState("");

  const submitAnswer = () => {
    const item = items[current];
    const result = evaluateAnswer(item, textAnswer);
    setAnswers((prev) => [...prev, { id: item.id, correct: result.correct }]);
    // Speak feedback
    speak(result.feedback);
    // Move to next question after feedback finishes (no exact sync here).
    setCurrent((c) => c + 1);
    setTextAnswer("");
    setAwaiting(false);
    if (current + 1 >= items.length && onComplete) {
      onComplete([...answers, { id: item.id, correct: result.correct }]);
    }
  };

  if (current >= items.length) {
    return <p>Quiz completed. Thank you!</p>;
  }

  const quizItem = items[current];

  return (
    <div className="mt-6">
      <h3 className="text-lg font-medium mb-2">Quiz: {quizItem.title ?? `Question ${current + 1}`}</h3>
      <p className="mb-4">{quizItem.prompt}</p>
      <Announcer>{quizItem.prompt}</Announcer>
      <div className="flex items-center gap-2 mb-2">
        <input
          type="text"
          placeholder="Speak or type your answer…"
          value={textAnswer}
          onChange={(e) => setTextAnswer(e.target.value)}
          className="border rounded px-2 py-1 flex-1"
        />
        <button className="btn" onClick={handleStart} disabled={listening}>
          {listening ? "Listening…" : "Start Listening"}
        </button>
        <button className="btn" onClick={stopListening} disabled={!listening}>
          Stop
        </button>
      </div>
      <button className="btn" onClick={submitAnswer} disabled={textAnswer.trim() === ""}>
        Submit Answer
      </button>
    </div>
  );
}
