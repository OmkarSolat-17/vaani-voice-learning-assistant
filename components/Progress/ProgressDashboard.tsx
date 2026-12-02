"use client";

import { clearExamHistory } from "@/lib/exam/exam";
import { allCards, dueCards, isFading, nextDue, revisionInvite } from "@/lib/learning/revision";
import Link from "next/link";
import { useCallback, useEffect, useRef, useState } from "react";
import { useAnnouncer } from "@/components/AccessibleUI/Announcer";
import { describeMastery, emptyMastery, lessonMastery } from "@/lib/learning/mastery";
import { recommendNext, type LessonMeta } from "@/lib/learning/recommend";
import { PRIVACY_SHORT } from "@/lib/privacy/notice";
import { getProgressRepository, getStudentId, type LessonProgress } from "@/lib/progress/store";
import { WeeklyReport } from "./WeeklyReport";
import { ShareWithTeacher } from "./ShareWithTeacher";
import { RewardsPanel } from "./RewardsPanel";

// Progress as plain, accessible text: a summary sentence, then one section
// per lesson with every concept's status in words (never colour alone).
export function ProgressDashboard({ catalog }: { catalog: LessonMeta[] }) {
  const announce = useAnnouncer();
  const [items, setItems] = useState<LessonProgress[] | null>(null);
  const [persistent, setPersistent] = useState(true);
  const [confirming, setConfirming] = useState(false);
  // Revision state is computed when data loads (never read the clock in render).
  const [revision, setRevision] = useState<{ due: number; dueKeys: string[]; fading: string[]; next: string | null }>({
    due: 0,
    dueKeys: [],
    fading: [],
    next: null,
  });
  const headingRef = useRef<HTMLHeadingElement>(null);

  const load = useCallback(() => {
    const repo = getProgressRepository();
    repo
      .list(getStudentId())
      .then((all) => {
        const rows = all.filter((r) => catalog.some((l) => l.id === r.lessonId));
        setItems(rows);
        const now = new Date().toISOString();
        const cards = allCards(catalog, rows, now);
        const key = (c: { lessonId: string; conceptId: string }) => `${c.lessonId}/${c.conceptId}`;
        const due = dueCards(catalog, rows, now, 99);
        setRevision({
          due: due.length,
          dueKeys: due.map(key),
          fading: cards
            .filter((c) => isFading(c, rows.find((r) => r.lessonId === c.lessonId)?.concepts[c.conceptId]?.status === "mastered", now))
            .map(key),
          next: nextDue(catalog, rows, now),
        });
      })
      .catch(() => setItems([]))
      .finally(() => setPersistent(repo.persistent));
  }, [catalog]);

  useEffect(load, [load]);
  // Never stay on the placeholder: if storage does not answer in 4 seconds, show the empty state.
  useEffect(() => {
    const t = window.setTimeout(() => setItems((v) => v ?? []), 4000);
    return () => window.clearTimeout(t);
  }, []);

  const clearAll = async () => {
    await getProgressRepository().clear(getStudentId());
    clearExamHistory();
    setConfirming(false);
    setItems([]);
    announce("All progress has been cleared.");
    headingRef.current?.focus();
  };

  const rows = items ?? [];
  const lessonOf = (id: string) => catalog.find((l) => l.id === id);
  const revise = rows.flatMap((p) => {
    const l = lessonOf(p.lessonId);
    if (!l) return [];
    return l.concepts
      .filter((c) => p.concepts[c.id]?.status === "needs-revision")
      .map((c) => ({ lesson: l, concept: c }));
  });
  const totals = rows.reduce(
    (acc, p) => {
      const l = lessonOf(p.lessonId);
      if (!l) return acc;
      const m = lessonMastery(l, p.concepts);
      return { mastered: acc.mastered + m.mastered, completed: acc.completed + (p.completed ? 1 : 0) };
    },
    { mastered: 0, completed: 0 },
  );
  const allConcepts = catalog.reduce((n, l) => n + l.concepts.length, 0);
  const rec = items ? recommendNext(catalog, rows) : null;

  return (
    <div className="flex flex-col gap-6">
      <h1 ref={headingRef} tabIndex={-1} className="text-3xl font-bold">
        Your progress
      </h1>

      {!persistent ? (
        <p role="status" className="card border-warn bg-warn-soft">
          This browser isn&apos;t letting VaaNi store progress, so only this visit is shown.
        </p>
      ) : null}

      {items === null ? (
        <div className="card flex flex-col gap-3" data-testid="progress-loading">
          <p>Your progress is kept only in this browser, so it appears here once the page has loaded.</p>
          <p>
            No progress yet?{" "}
            <Link href="/" className="link">
              Start your first lesson
            </Link>
            .
          </p>
        </div>
      ) : rows.length === 0 ? (
        <div className="card flex flex-col gap-3">
          <p>You haven&apos;t started any lessons yet.</p>
          <p>
            <Link href="/" className="btn btn-primary">
              Choose a lesson
            </Link>
          </p>
        </div>
      ) : (
        <>
          <section aria-labelledby="overview-heading" className="card flex flex-col gap-2" data-testid="progress-overview">
            <h2 id="overview-heading" className="text-xl font-semibold">
              Overview
            </h2>
            <p className="text-lg">
              You have mastered {totals.mastered} of {allConcepts} concepts and completed {totals.completed} of{" "}
              {catalog.length} lessons.
            </p>
            {rec ? (
              <p>
                <strong>Suggested next:</strong> {rec.reason}{" "}
                <Link href={`/learn/${rec.lessonId}`} className="link">
                  Go to {lessonOf(rec.lessonId)?.topic}
                </Link>
              </p>
            ) : null}
          </section>

          <RewardsPanel />
          <WeeklyReport catalog={catalog} rows={rows} />
          <ShareWithTeacher catalog={catalog} rows={rows} />

          <section aria-labelledby="revise-heading" className="card">
            <h2 id="revise-heading" className="text-xl font-semibold">
              To revise
            </h2>
            <p className="mt-2" data-testid="revision-status">
              {revisionInvite(revision.due)}{" "}
              {revision.due > 0 ? (
                <Link href="/revise" className="link">
                  Start revision
                </Link>
              ) : null}
            </p>
            {revise.length === 0 ? (
              <p className="mt-2">Nothing needs revision right now. Well done!</p>
            ) : (
              <ul className="mt-2 flex flex-col gap-2">
                {revise.map(({ lesson, concept }) => (
                  <li key={lesson.id + concept.id}>
                    <Link href={`/learn/${lesson.id}`} className="link">
                      {concept.title}
                    </Link>{" "}
                    <span className="text-muted">in {lesson.topic}</span>
                  </li>
                ))}
              </ul>
            )}
          </section>

          {rows.map((p) => {
            const l = lessonOf(p.lessonId)!;
            const m = lessonMastery(l, p.concepts);
            const correct = p.quizScores.filter((s) => s.correct).length;
            const headingId = `lesson-${l.id}`;
            return (
              <section key={l.id} aria-labelledby={headingId} className="card flex flex-col gap-2">
                <h2 id={headingId} className="text-xl font-semibold">
                  {l.topic}
                </h2>
                <p>
                  {p.completed ? "Completed" : "In progress"} · {m.mastered} of {m.total} concepts mastered · understanding{" "}
                  {m.percent}%
                  {p.quizScores.length ? ` · quiz ${correct} of ${p.quizScores.length} correct` : ""}
                  {p.pretest ? ` · warm-up ${p.pretest.correct} of ${p.pretest.total}` : ""}
                </p>
                <ul className="flex flex-col gap-1">
                  {l.concepts.map((c) => {
                    const cm = p.concepts[c.id] ?? emptyMastery(c.id);
                    return (
                      <li key={c.id}>
                        <span className="font-semibold">{c.title}</span> —{" "}
                        {cm.attempts === 0 ? "Not started yet." : describeMastery(cm)}
                        {revision.fading.includes(`${l.id}/${c.id}`)
                          ? " Fading: not revised for a while, revise soon."
                          : revision.dueKeys.includes(`${l.id}/${c.id}`)
                            ? " Revision due."
                            : ""}
                      </li>
                    );
                  })}
                </ul>
                <p className="text-sm text-muted">
                  Last studied <time dateTime={p.lastVisited}>{new Date(p.lastVisited).toLocaleString("en-IN")}</time>
                </p>
                <p>
                  <Link href={`/learn/${l.id}`} className="btn">
                    {p.completed ? "Review" : "Continue"} {l.topic}
                  </Link>
                </p>
              </section>
            );
          })}

          <section aria-labelledby="data-heading" className="card flex flex-col gap-2">
            <h2 id="data-heading" className="text-xl font-semibold">
              Your data
            </h2>
            <p>{PRIVACY_SHORT}</p>
            {confirming ? (
              <div role="group" aria-label="Confirm clearing progress" className="flex flex-wrap items-center gap-2">
                <p className="font-semibold">Clear all progress? This cannot be undone.</p>
                <button type="button" className="btn border-bad text-bad" onClick={clearAll}>
                  Yes, clear everything
                </button>
                <button type="button" className="btn" onClick={() => setConfirming(false)} autoFocus>
                  Cancel
                </button>
              </div>
            ) : (
              <p>
                <button type="button" className="btn" onClick={() => setConfirming(true)}>
                  Clear my progress
                </button>
              </p>
            )}
          </section>
        </>
      )}
    </div>
  );
}
