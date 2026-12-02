"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { recommendNext, type LessonMeta, type Recommendation } from "@/lib/learning/recommend";
import { getProgressRepository, getStudentId } from "@/lib/progress/store";
import { useSettings } from "@/lib/settings/useSettings";
import { t, uiLangFrom } from "@/lib/i18n/strings";

const ACTION: Record<Recommendation["kind"], "continueAction" | "startAction" | "reviseAction" | "reviewAction"> = {
  continue: "continueAction",
  start: "startAction",
  revise: "reviseAction",
  review: "reviewAction",
  done: "reviewAction",
};

// Rule-based "what next?" card. The reason is written to be read aloud, so a
// screen-reader user hears exactly why this lesson is suggested.
export function ContinueLearning({ catalog }: { catalog: LessonMeta[] }) {
  const [settings] = useSettings();
  const lang = uiLangFrom(settings.lang);
  // Starts with the first-visit suggestion (also what is shown before JavaScript
  // runs), then updates from progress saved on this device.
  const [rec, setRec] = useState<Recommendation | null>(() => recommendNext(catalog, []));

  useEffect(() => {
    let alive = true;
    getProgressRepository()
      .list(getStudentId())
      .then((rows) => alive && setRec(recommendNext(catalog, rows)))
      .catch(() => alive && setRec(recommendNext(catalog, [])));
    return () => {
      alive = false;
    };
  }, [catalog]);

  const lesson = rec ? catalog.find((l) => l.id === rec.lessonId) : undefined;

  return (
    <section aria-labelledby="continue-heading" className="card flex flex-col gap-3 border-2 border-accent" style={{ background: "linear-gradient(135deg, var(--accent-soft), var(--surface) 70%)" }} data-testid="continue-card">
      <h2 id="continue-heading" className="text-2xl font-bold" lang={lang}>
        {t("continueHeading", lang)}
      </h2>
      {!rec || !lesson ? (
        <p lang={lang}>{t("noLessons", lang)}</p>
      ) : (
        <>
          <p className="text-lg">{rec.reason}</p>
          <p>
            <Link href={`/learn/${lesson.id}`} className="btn btn-primary btn-lg">
              {t(ACTION[rec.kind], lang)}: {lesson.topic}
            </Link>
          </p>
        </>
      )}
    </section>
  );
}
