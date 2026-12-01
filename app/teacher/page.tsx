import type { Metadata } from "next";
import { listLessons } from "@/lib/lessons/loader";
import { toTeacherLesson } from "@/lib/teacher/share";
import { TeacherView } from "@/components/Teacher/TeacherView";

export const metadata: Metadata = { title: "Teacher view — VaaNi" };

export default function TeacherPage() {
  return <TeacherView catalog={listLessons().map(toTeacherLesson)} />;
}
