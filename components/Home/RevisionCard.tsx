"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import type { LessonMeta } from "@/lib/learning/recommend";
import { dueCards, revisionInvite } from "@/lib/learning/revision";
import { getProgressRepository, getStudentId } from "@/lib/progress/store";

// "You have 3 quick revision questions today. About 2 minutes." Shown only
// when something is due.
export function RevisionCard({ catalog }: { catalog: LessonMeta[] }) {
  const [count, setCount] = useState(0);
  useEffect(() => {
    let alive = true;
    getProgressRepository()
      .list(getStudentId())
      .then((rows) => alive && setCount(dueCards(catalog, rows, new Date().toISOString()).length))
      .catch(() => undefined);
    return () => {
      alive = false;
    };
  }, [catalog]);

  if (count === 0) return null;
  return (
    <section aria-labelledby="revision-heading" className="card flex flex-col gap-3" data-testid="revision-card">
      <h2 id="revision-heading" className="text-xl font-semibold">
        Daily revision
      </h2>
      <p className="text-lg">{revisionInvite(count)}</p>
      <p>
        <Link href="/revise" className="btn">
          Start revision
        </Link>
      </p>
    </section>
  );
}
