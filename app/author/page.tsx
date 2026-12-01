import type { Metadata } from "next";
import { listLessons } from "@/lib/lessons/loader";
import { LessonAuthor } from "@/components/Author/LessonAuthor";

export const metadata: Metadata = { title: "Lesson authoring — VaaNi" };

// For teachers and lesson authors: check a lesson and hear it with the real voice.
export default function AuthorPage() {
  return <LessonAuthor lessons={listLessons()} />;
}
