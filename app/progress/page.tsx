import type { Metadata } from "next";
import { listLessons } from "@/lib/lessons/loader";
import { toLessonMeta } from "@/lib/learning/recommend";
import { ProgressDashboard } from "@/components/Progress/ProgressDashboard";

export const metadata: Metadata = { title: "Your progress — VaaNi" };

export default function ProgressPage() {
  return <ProgressDashboard catalog={listLessons().map(toLessonMeta)} />;
}
