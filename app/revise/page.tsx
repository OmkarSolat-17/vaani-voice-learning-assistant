import type { Metadata } from "next";
import { listLessons } from "@/lib/lessons/loader";
import { toLessonMeta } from "@/lib/learning/recommend";
import { RevisionSession } from "@/components/Revision/RevisionSession";

export const metadata: Metadata = { title: "Daily revision — VaaNi" };

export default function RevisePage() {
  const lessons = listLessons();
  return (
    <RevisionSession
      catalog={lessons.map(toLessonMeta)}
      misconceptions={Object.fromEntries(lessons.map((l) => [l.id, l.misconceptions]))}
    />
  );
}
