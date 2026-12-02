import type { Metadata } from "next";
import Link from "next/link";
import { listLessons } from "@/lib/lessons/loader";
import { reviewLabel } from "@/lib/lessons/reviewLabel";
import { groupBySubject } from "@/lib/lessons/subjects";

export const metadata: Metadata = { title: "For teachers and researchers — VaaNi" };

const REPO = "https://github.com/krishnakumarmaurya0897-dev/vaani-voice-learning-assistant";

// Everything a teacher, school or researcher needs, in one place, so the main
// menu can stay at five items for students.
export default function TeachersPage() {
  const lessons = listLessons();
  const groups = groupBySubject(lessons);
  const labels = lessons.map((l) => reviewLabel(l).state);
  const reviewed = labels.filter((s) => s === "reviewed").length;
  const checked = labels.filter((s) => s === "team-checked").length;

  return (
    <div className="flex flex-col gap-6">
      <div className="flex flex-col gap-2">
        <h1 className="text-3xl font-bold">For teachers and researchers</h1>
        <p className="text-lg">
          VaaNi is for students who learn by listening. This page gathers the tools for the adults around them: seeing what
          a class needs, checking lessons, and running a careful pilot. Students never need this page.
        </p>
      </div>

      <section aria-labelledby="try-heading" className="card flex flex-col gap-2">
        <h2 id="try-heading" className="text-xl font-semibold">
          See it in 3 minutes
        </h2>
        <p>
          Asha is a Class 9 student who is blind and studies in Gujarati medium. Hear her three moments: a graph she
          hears, a mistake caught while she solves out loud, and the same lesson in Gujarati. Then try a lesson yourself.
        </p>
        <p className="flex flex-wrap gap-2">
          <Link href="/demo" className="btn btn-primary">
            Play Asha&apos;s demo
          </Link>
          <Link href="/guide" className="btn">
            Try VaaNi in 3 steps
          </Link>
        </p>
      </section>

      <section aria-labelledby="class-heading" className="card flex flex-col gap-2">
        <h2 id="class-heading" className="text-xl font-semibold">
          Your class
        </h2>
        <p>
          Each student saves a share file from their Progress page and sends it to you, for example on WhatsApp. The{" "}
          <Link href="/teacher" className="link">
            Teacher view
          </Link>{" "}
          opens many files at once and lists the ideas the class most needs to revise, with the usual mistake and the
          section to teach again. It saves a spreadsheet (CSV). Files are read in your browser; nothing is uploaded.
        </p>
        <p>
          <strong>No smartphone?</strong> Students can{" "}
          <Link href="/phone" className="link">
            practise maths on any phone
          </Link>{" "}
          through a missed-call practice line, once a school sets it up (it needs a phone number from a provider).
        </p>
      </section>

      <section aria-labelledby="lessons-heading" className="card flex flex-col gap-3">
        <h2 id="lessons-heading" className="text-xl font-semibold">
          Check the lessons
        </h2>
        <p>
          All {lessons.length} lessons are drafts written by the VaaNi team. {checked} of them have been checked by the
          team (every answer worked out again, every line read for sense). {reviewed === 0 ? "No lesson" : `${reviewed}`}{" "}
          {reviewed <= 1 ? "has" : "have"} been reviewed by a teacher yet. A lesson only says &quot;reviewed&quot; after a
          named teacher signs it off.
        </p>
        <p>
          <Link href="/author" className="link">
            Lesson authoring and review
          </Link>
          : listen to any lesson line by line, print a review sheet, and check a new or edited lesson for words that do not
          work by ear (such as &quot;look at the graph&quot;) and for answers that would be marked wrong.
        </p>
        <details className="rounded-xl border border-line p-3">
          <summary className="cursor-pointer font-semibold">Review status of every lesson</summary>
          <div className="mt-2 flex flex-col gap-3">
            {groups.map(([subject, list]) => (
              <div key={subject}>
                <h3 className="font-semibold">{subject}</h3>
                <ul className="ml-5 list-disc">
                  {list.map((l) => (
                    <li key={l.id}>
                      {l.topic}: {reviewLabel(l).short}
                      {reviewLabel(l).state === "draft" ? ", team check not recorded yet" : ""}
                    </li>
                  ))}
                </ul>
              </div>
            ))}
          </div>
        </details>
      </section>

      <section aria-labelledby="pilot-heading" className="card flex flex-col gap-2">
        <h2 id="pilot-heading" className="text-xl font-semibold">
          Research and pilots
        </h2>
        <p>
          <Link href="/pilot" className="link">
            Pilot study tools
          </Link>
          : an optional, anonymised study log for a supervised session. It uses a participant code, never a name, and keeps
          no words the student said. The project includes a consent form in English, Hindi and Gujarati, an observation
          sheet and a letter for schools.
        </p>
      </section>

      <section aria-labelledby="help-heading" className="card flex flex-col gap-2">
        <h2 id="help-heading" className="text-xl font-semibold">
          Help us make it right
        </h2>
        <p>
          VaaNi has <strong>not yet been tested with blind students or with real screen readers</strong>. We are looking
          for teachers of the visually impaired, maths and science teachers who can review a lesson, and native Hindi and
          Gujarati speakers who can check the translations. A 30-minute session with 3 to 5 students tells us more than
          any automated test.
        </p>
        <p>
          The tester kit, the pilot protocol and the review steps are in the project&apos;s documents (TESTERS, PILOT and
          REVIEW in the{" "}
          <a href={REPO} className="link">
            VaaNi code repository on GitHub
          </a>
          ).
        </p>
      </section>

      <p>
        How VaaNi handles children&apos;s data:{" "}
        <Link href="/privacy" className="link">
          Privacy
        </Link>
        .
      </p>
    </div>
  );
}
