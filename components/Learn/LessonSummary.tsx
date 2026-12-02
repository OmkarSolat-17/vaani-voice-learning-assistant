"use client";

// The end of a lesson: quiz score, ideas worth revising, the next lesson and
// the certificate. Loaded only when a lesson reaches its summary.

import Link from "next/link";
import type { Lesson } from "@/lib/lessons/types";
import type { useLearningSession } from "@/lib/learning/useLearningSession";
import { useRewards } from "@/lib/motivation/store";
import { latestCompletion, type CertLang } from "@/lib/motivation/rewards";
import { downloadText } from "@/lib/teacher/download";

export default function LessonSummary({
  summary,
  lesson,
  onRevise,
}: {
  summary: NonNullable<ReturnType<typeof useLearningSession>["summary"]>;
  lesson: Lesson;
  onRevise: (conceptId: string) => void;
}) {
  const weak = lesson.concepts.filter((c) => summary.needsRevision.includes(c.id));
  const rec = summary.recommendation;
  return (
    <div className="flex flex-col gap-3" data-testid="summary">
      {summary.improvement ? (
        <p className="rounded-lg border-2 border-ok bg-ok-soft p-3" data-testid="improvement">
          {summary.improvement}
        </p>
      ) : null}
      <p className="text-lg">
        Quiz: <strong>{summary.correct}</strong> of {summary.total} correct. Concepts mastered: {summary.mastered} of{" "}
        {summary.concepts}.
      </p>
      {weak.length ? (
        <div>
          <h3 className="font-semibold">Worth revising</h3>
          <ul className="mt-1 flex flex-wrap gap-2">
            {weak.map((c) => (
              <li key={c.id}>
                <button type="button" className="btn" onClick={() => onRevise(c.id)}>
                  Revise {c.title}
                </button>
              </li>
            ))}
          </ul>
        </div>
      ) : null}
      {rec ? (
        <div className="rounded-lg bg-accent-soft p-3">
          <p>{rec.reason}</p>
          {rec.lessonId !== lesson.id ? (
            <Link href={`/learn/${rec.lessonId}`} className="btn btn-primary mt-2">
              Go to next lesson
            </Link>
          ) : null}
        </div>
      ) : null}
      <LessonCertificate lessonId={lesson.id} />
      <Link href="/progress" className="link">
        See all your progress, streaks and badges
      </Link>
    </div>
  );
}

/** Download this lesson's certificate (in the explanation language) right after the quiz. */
function LessonCertificate({ lessonId }: { lessonId: string }) {
  const log = useRewards();
  const done = latestCompletion(log, lessonId);
  if (!done) return null;
  // The certificate writer loads only when a certificate is saved (keeps lessons light).
  const save = (lang: CertLang) =>
    void import("@/lib/motivation/certificate").then(({ certificateHtml }) =>
      downloadText(`vaani-certificate-${lessonId}.html`, certificateHtml(done, log.name, lang), "text/html"),
    );
  return (
    <div className="flex flex-wrap items-center gap-2" data-testid="lesson-certificate">
      <button type="button" className="btn" onClick={() => save("en")}>
        Download certificate
      </button>
      <button type="button" className="btn" onClick={() => save("hi")}>
        Certificate in Hindi
      </button>
      <button type="button" className="btn" onClick={() => save("gu")}>
        Certificate in Gujarati
      </button>
    </div>
  );
}
