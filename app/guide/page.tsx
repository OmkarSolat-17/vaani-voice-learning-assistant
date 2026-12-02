import type { Metadata } from "next";
import Link from "next/link";

export const metadata: Metadata = { title: "Try VaaNi in 3 steps — guide for judges and teachers" };

// A short, honest guide for judges, teachers and visitors: three steps, no
// account, and what has (and has not) been tested.
export default function GuidePage() {
  return (
    <div className="flex flex-col gap-6">
      <div className="flex flex-col gap-2">
        <h1 className="text-3xl font-bold">Try VaaNi in 3 steps</h1>
        <p className="text-lg">
          For judges, teachers and visitors. No account or test login is needed. Use Chrome or Edge on a computer or an
          Android phone, with the sound on. Headphones help.
        </p>
      </div>

      <ol className="flex flex-col gap-4">
        <li className="card flex flex-col gap-2">
          <h2 className="text-xl font-semibold">1. Hear a lesson (1 minute)</h2>
          <p>
            Press <strong>Try it now</strong>. VaaNi starts Understanding Percentages and talks you through it. Say or type{" "}
            <strong>next</strong> to move on. At the first question (&quot;what does 40 percent mean?&quot;) give a wrong
            answer first, like &quot;40 out of 10&quot;, to hear a gentle hint, then say &quot;40 out of 100&quot;. Listen
            for the sound cues: a soft &quot;your turn&quot; tone, and a bright chime for a right answer.
          </p>
          <p className="flex flex-wrap gap-2">
            <Link href="/learn/math-percentages?try=1" className="btn btn-primary">
              Try it now
            </Link>
            <Link href="/demo" className="btn">
              Or hear the 3-minute demo first
            </Link>
          </p>
        </li>
        <li className="card flex flex-col gap-2">
          <h2 className="text-xl font-semibold">2. Use it the way a blind student would (1 minute)</h2>
          <p>
            Close your eyes, or turn on a screen reader (NVDA, VoiceOver or TalkBack) and switch on{" "}
            <strong>Screen-reader mode</strong> in{" "}
            <Link href="/settings" className="link">
              Settings
            </Link>
            . Press <strong>Alt + Shift + M</strong> to talk. Try saying: <em>where am I</em>, <em>repeat</em>,{" "}
            <em>simpler</em>, <em>give me an example</em>, <em>why do we divide by 100?</em>, <em>Hindi mein samjhao</em>{" "}
            or <em>Gujarati ma samjavo</em>. Say <em>talk freely</em> to simply chat about the topic, and{" "}
            <em>back to the lesson</em> to carry on from the same place. Everything also works with the keyboard alone.
          </p>
        </li>
        <li className="card flex flex-col gap-2">
          <h2 className="text-xl font-semibold">3. See what is different (1 minute)</h2>
          <ul className="ml-5 list-disc space-y-1">
            <li>
              <Link href="/lab" className="link">
                Audio Maths Lab
              </Link>
              : hear numbers as pitch. Try &quot;go to minus 5&quot; on the number line, &quot;compare 3/4 and 2/3&quot;
              with the fraction pizza, or &quot;60 percent&quot; on the percentage bar.
            </li>
            <li>
              <strong>Works offline</strong>: open Settings, wait for &quot;Ready to use offline&quot;, turn on flight mode
              and open a lesson.
            </li>
            <li>
              <Link href="/read" className="link">
                Read a page
              </Link>
              : photograph a textbook page and hear it read and explained (only when the site has an AI key).
            </li>
            <li>
              <Link href="/progress" className="link">
                Progress
              </Link>
              : mastery in words, streaks, badges with their own sounds, certificates, and a weekly report for parents in
              Hindi or Gujarati.
            </li>
            <li>
              <Link href="/phone" className="link">
                Practise by phone
              </Link>
              : a simulator of the missed-call practice line for basic keypad phones.
            </li>
          </ul>
        </li>
      </ol>

      <section aria-labelledby="honest-heading" className="card flex flex-col gap-2">
        <h2 id="honest-heading" className="text-xl font-semibold">
          What has and has not been tested
        </h2>
        <ul className="ml-5 list-disc space-y-1">
          <li>
            Tested automatically on every change: a full lesson by keyboard alone, screen-reader mode, Hindi and Gujarati,
            offline use, a slow-phone check, and an accessibility scan (axe) of every page in three themes.
          </li>
          <li>
            <strong>Not yet tested with blind students or with real screen readers.</strong> A pilot with a school for the
            visually impaired is the next step.
          </li>
          <li>
            Lessons are drafts written by the VaaNi team, not yet reviewed by a teacher. Every lesson is explained in Hindi
            and Gujarati, and one (linear equations in two variables) can be done completely in either language, with
            questions and feedback too. All translations are drafts awaiting native-speaker review.
          </li>
        </ul>
        <p className="text-sm text-muted">
          For automated reviewers: VaaNi needs JavaScript. Text inside the page&apos;s script tags (such as
          &quot;meta&quot; and &quot;charSet&quot;) is data for the Next.js framework and is never shown to students.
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
