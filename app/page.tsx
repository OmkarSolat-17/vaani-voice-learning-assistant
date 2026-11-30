import Link from "next/link";
import { getLesson, listLessonIds } from "@/lib/lessons/loader";

export default function Home() {
  const ids = listLessonIds();
  return (
    <>
      <h1 className="text-3xl font-bold">VaaNi</h1>
      <p className="mt-2 text-lg text-slate-700">Learn by listening. Understand by speaking.</p>
      <p className="mt-2">
        <Link
          href="/progress"
          className="text-blue-700 underline focus:outline-none focus-visible:ring-2 focus-visible:ring-blue-600"
        >
          View your progress
        </Link>
      </p>

      <h2 className="mt-8 text-xl font-semibold">Lessons</h2>
      {ids.length === 0 ? (
        <p className="mt-2 text-slate-600">No lessons available yet.</p>
      ) : (
        <ul className="mt-3 space-y-3">
          {ids.map((id) => {
            const lesson = getLesson(id);
            if (!lesson) return null;
            return (
              <li key={id}>
                <Link
                  href={`/learn/${id}`}
                  className="rounded px-1 text-blue-700 underline focus:outline-none focus-visible:ring-2 focus-visible:ring-blue-600"
                >
                  {lesson.subject}: {lesson.topic}
                </Link>
                <p className="text-sm text-slate-500">Classes {lesson.classLevel}</p>
              </li>
            );
          })}
        </ul>
      )}
    </>
  );
}
