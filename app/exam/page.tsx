import type { Metadata } from "next";
import { listLessons } from "@/lib/lessons/loader";
import { ExamSession } from "@/components/Exam/ExamSession";

export const metadata: Metadata = { title: "Exam practice — VaaNi" };

export default function ExamPage() {
  const lessons = listLessons().map(({ id, topic, concepts, quiz, practice, misconceptions }) => ({ id, topic, concepts, quiz, practice, misconceptions }));
  return <ExamSession lessons={lessons} />;
}
