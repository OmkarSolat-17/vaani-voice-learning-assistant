"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { getProgressRepository, getStudentId, type LessonProgress } from "@/lib/progress/store";

export default function ProgressPage() {
  const [items, setItems] = useState<LessonProgress[]>([]);
  const [loaded, setLoaded] = useState(false);

  useEffect(() => {
    const repo = getProgressRepository();
    repo
      .list(getStudentId())
      .then((rows) => setItems(rows))
      .finally(() => setLoaded(true));
  }, []);

  return (
    <div>
      <h1 className="text-2xl font-bold">Your progress</h1>
      <p className="mt-2">
        <Link
          href="/"
          className="text-blue-700 underline focus:outline-none focus-visible:ring-2 focus-visible:ring-blue-600"
        >
          ← Back to lessons
        </Link>
      </p>

      {!loaded ? (
        <p className="mt-6 text-slate-600">Loading…</p>
      ) : items.length === 0 ? (
        <p className="mt-6 text-slate-600">
          You haven&apos;t completed any lessons yet. Start one from the home page.
        </p>
      ) : (
        <ul className="mt-6 space-y-4">
          {items.map((p) => {
            const correct = p.quizScores.filter((s) => s.correct).length;
            return (
              <li key={p.lessonId + p.studentId} className="rounded bg-white p-4 shadow-sm">
                <p className="font-semibold">{p.lessonId}</p>
                <p className="mt-1 text-slate-700">
                  Quiz: {correct} / {p.quizScores.length} correct
                </p>
                <p className="mt-1 text-sm text-slate-500">
                  Last visited: {new Date(p.lastVisited).toLocaleString()}
                </p>
                <Link
                  href={`/learn/${p.lessonId}`}
                  className="mt-2 inline-block text-blue-700 underline focus:outline-none focus-visible:ring-2 focus-visible:ring-blue-600"
                >
                  Review lesson
                </Link>
              </li>
            );
          })}
        </ul>
      )}
    </div>
  );
}
