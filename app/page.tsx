import Link from "next/link";
import { listLessons } from "@/lib/lessons/loader";
import { toLessonMeta } from "@/lib/learning/recommend";
import { ContinueLearning } from "@/components/Home/ContinueLearning";
import { AudioTour } from "@/components/Onboarding/AudioTour";
import { RevisionCard } from "@/components/Home/RevisionCard";
import { strings } from "@/lib/i18n/strings";

export default function Home() {
  const lessons = listLessons();
  const catalog = lessons.map(toLessonMeta);
  const topic = (id: string) => lessons.find((l) => l.id === id)?.topic ?? id;

  return (
    <div className="flex flex-col gap-8">
      <header className="flex flex-col gap-2">
        <h1 className="text-4xl font-bold">{strings.appName}</h1>
        <p className="text-xl font-semibold text-accent">{strings.tagline}</p>
        <p className="max-w-2xl text-lg text-muted">{strings.intro}</p>
      </header>

      <AudioTour />

      <ContinueLearning catalog={catalog} />

      <RevisionCard catalog={catalog} />

      <section aria-labelledby="lessons-heading" className="flex flex-col gap-3">
        <h2 id="lessons-heading" className="text-2xl font-semibold">
          {strings.lessonsHeading}
        </h2>
        <p className="text-muted">Lessons are listed in the recommended order. Each one builds on the ones before it.</p>
        {lessons.length === 0 ? (
          <p>{strings.noLessons}</p>
        ) : (
          <ol className="grid gap-3 sm:grid-cols-2">
            {lessons.map((l, i) => (
              <li key={l.id} className="card flex flex-col gap-2">
                <h3 className="text-lg font-semibold">
                  <Link href={`/learn/${l.id}`} className="link">
                    <span className="sr-only">Lesson {i + 1}: </span>
                    {l.topic}
                  </Link>
                </h3>
                <p className="text-sm text-muted">
                  {l.subject} · Class {l.classLevel} · about {l.estimatedMinutes} {strings.minutes} · {l.concepts.length}{" "}
                  {strings.concepts}
                </p>
                <p>{l.objectives[0]}</p>
                {l.prerequisites.length ? (
                  <p className="text-sm text-muted">Builds on: {l.prerequisites.map(topic).join(", ")}</p>
                ) : null}
                {l.status === "reviewed" && l.review ? (
                  <p className="text-sm text-muted">
                    Reviewed by {l.review.reviewer}, {l.review.role}, on {l.review.date}.
                  </p>
                ) : (
                  <p className="text-sm text-warn">{strings.draftNote}</p>
                )}
              </li>
            ))}
          </ol>
        )}
      </section>

      <section aria-labelledby="how-heading" className="card">
        <h2 id="how-heading" className="text-xl font-semibold">
          How to use VaaNi
        </h2>
        <ul className="ml-5 mt-2 list-disc space-y-1">
          <li>Press Start, then listen. Say or type <strong>next</strong> to move on.</li>
          <li>
            Ask anything, like <em>“why do we divide by 100?”</em> — VaaNi answers from the lesson and then checks you
            understood.
          </li>
          <li>
            Say <strong>simplify</strong>, <strong>example</strong>, <strong>repeat</strong>, <strong>go back</strong>,{" "}
            <strong>where am I</strong> or <strong>quiz me</strong>. Press <span className="kbd">Alt+Shift+?</span> in a
            lesson for keyboard shortcuts.
          </li>
          <li>
            Using a screen reader? Turn on screen-reader mode in{" "}
            <Link href="/settings" className="link">
              Settings
            </Link>{" "}
            so VaaNi speaks through your own screen-reader voice.
          </li>
        </ul>
      </section>
    </div>
  );
}
