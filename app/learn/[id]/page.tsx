import { notFound } from "next/navigation";
import { getLesson, listLessonIds, listLessons } from "@/lib/lessons/loader";
import { toLessonMeta } from "@/lib/learning/recommend";
import { refreshersFor } from "@/lib/learning/repair";
import { getTranslation } from "@/lib/lessons/translations";
import { LearnClient } from "./LearnClient";

// Opt out of Next 16 "instant" route optimization: this page reads dynamic
// params and is statically generated via generateStaticParams, so a blocking
// route is correct and avoids the Suspense-around-params warning.
export const instant = false;

// Pre-render the known lessons so this dynamic route builds statically.
export function generateStaticParams() {
  return listLessonIds().map((id) => ({ id }));
}

export default async function LearnPage({
  params,
}: {
  params: { id: string } | Promise<{ id: string }>;
}) {
  const { id } = await params;
  const lesson = getLesson(id);
  if (!lesson) notFound();
  const all = listLessons();
  const hi = getTranslation(id, "hi-IN");
  const gu = getTranslation(id, "gu-IN");
  return (
    <LearnClient
      lesson={lesson}
      catalog={all.map(toLessonMeta)}
      refreshers={refreshersFor(lesson, all)}
      translations={{ ...(hi ? { "hi-IN": hi } : {}), ...(gu ? { "gu-IN": gu } : {}) }}
    />
  );
}
