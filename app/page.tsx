import Link from "next/link";
import { listLessons } from "@/lib/lessons/loader";
import { toLessonMeta } from "@/lib/learning/recommend";
import { ContinueLearning } from "@/components/Home/ContinueLearning";
import { AudioTour } from "@/components/Onboarding/AudioTour";
import { RevisionCard } from "@/components/Home/RevisionCard";
import { strings } from "@/lib/i18n/strings";
import { groupBySubject, subjectInfo } from "@/lib/lessons/subjects";
import { HearVaaNi } from "@/components/Home/HearVaaNi";

// A glyph per lesson for the card tile (decorative; the title says it all).
const GLYPH: Record<string, string> = {
  "math-fractions-decimals": "½",
  "math-percentages": "%",
  "math-ratio-proportion": "a:b",
  "math-profit-loss-discount": "₹",
  "math-rational-numbers": "±",
  "math-linear-equations": "x=",
  "math-mensuration": "□",
  "math-linear-two-variables": "y=",
  "math-coordinate-geometry": "⌖",
  "math-polynomials": "x²",
  "math-statistics": "▁▃▅",
  "math-quadratic-equations": "∪",
  "math-trigonometry": "△",
  "sci-forces": "→←",
  "sci-pressure": "≋",
  "sci-matter": "⚛",
  "sci-electricity": "⚡",
  "ai-what-is-ai": "AI",
  "ai-project-cycle": "↻",
  "ai-evaluation": "✓✗",
  "ai-nlp": "💬",
};

// One short line per subject, under its heading.
const SUBJECT_BLURB: Record<string, string> = {
  Mathematics: "Class 8 number sense to Class 10 quadratics and trigonometry. Hear graphs and bar charts, and solve equations out loud.",
  Science: "From the NCERT Curiosity book: forces, pressure, the nature of matter and electricity.",
  "Artificial Intelligence": "From CBSE subject 417: what AI is, how an AI project is built, how to judge a model, and how computers understand language.",
};

const MORE = [
  { href: "/lab", title: "Audio Maths Lab", text: "Hear graphs as sound, solve equations out loud step by step, and play with fractions by ear." },
  { href: "/read", title: "Read a page", text: "Photograph a textbook page; VaaNi reads it aloud, describes diagrams and explains it." },
  { href: "/revise", title: "Daily revision", text: "A few spoken questions a day on ideas that are due, so nothing is forgotten." },
  { href: "/exam", title: "Exam practice", text: "A spoken paper with extra time, no hints and answers read back before you hand in." },
];
export default function Home() {
  const lessons = listLessons();
  const catalog = lessons.map(toLessonMeta);
  const ideas = lessons.reduce((t, l) => t + l.concepts.length, 0);
  const groups = groupBySubject(lessons);

  return (
    <div className="wide-page flex flex-col gap-10">
      <header className="grid items-center gap-6 md:grid-cols-[minmax(0,1fr)_auto]">
        <div className="flex flex-col gap-4">
          <p className="chip w-fit">For students who learn by listening · Classes 8–10</p>
          <h1 className="text-5xl font-extrabold sm:text-6xl">{strings.appName}</h1>
          <p className="gradient-text text-2xl font-bold sm:text-3xl">{strings.tagline}</p>
          <p className="max-w-2xl text-lg text-muted">{strings.intro}</p>
          <div className="flex flex-wrap items-start gap-3">
            <Link href="/learn/math-percentages?try=1" className="btn btn-primary btn-lg" data-testid="try-now">
              Try it now: start a lesson
            </Link>
            <HearVaaNi />
          </div>
          <p className="flex flex-wrap gap-x-5 gap-y-1">
            <Link href="/demo" className="link" data-testid="demo-link">
              Judges: watch Asha&apos;s 3-minute demo
            </Link>
            <Link href="/guide" className="link">
              Try VaaNi yourself in 3 steps
            </Link>
          </p>
          <ul className="flex flex-wrap gap-2 text-sm" aria-label="At a glance">
            <li className="chip chip-teal">{groups.length} subjects</li>
            <li className="chip chip-teal">{lessons.length} lessons</li>
            <li className="chip chip-teal">{ideas} ideas</li>
            <li className="chip chip-teal">Voice or keyboard</li>
            <li className="chip chip-teal">Works offline</li>
            <li className="chip chip-teal">English · हिन्दी · ગુજરાતી</li>
          </ul>
        </div>
        <div className="hidden md:block" aria-hidden="true">
          <div className="orb-stage" style={{ width: "16rem", height: "16rem" }}>
            <span className="orb-ring-static" style={{ inset: "3.4rem" }} />
            <span className="orb-ring-static" style={{ inset: "2.2rem", opacity: 0.6 }} />
            <span className="orb-ring-static" style={{ inset: "1rem", opacity: 0.35 }} />
            <span className="orb-ring-static" style={{ inset: "-0.2rem", opacity: 0.18 }} />
            <span className="orb" style={{ width: "8rem", height: "8rem" }} />
          </div>
        </div>
      </header>

      <AudioTour />

      <div className="flex flex-col gap-5 lg:flex-row lg:[&>*]:flex-1">
        <ContinueLearning catalog={catalog} />
        <RevisionCard catalog={catalog} />
      </div>

      <section aria-labelledby="lessons-heading" className="flex flex-col gap-4">
        <div className="flex flex-col gap-1">
          <h2 id="lessons-heading" className="text-3xl font-bold">
            {strings.lessonsHeading}
          </h2>
          <p className="text-muted">Lessons are grouped by subject, in the recommended order. Each one builds on the ones before it.</p>
        </div>
        {lessons.length === 0 ? (
          <p>{strings.noLessons}</p>
        ) : (
          groups.map(([subject, list]) => {
            const info = subjectInfo(subject);
            const hid = `subject-${info?.slug ?? "other"}`;
            return (
              <section key={subject} aria-labelledby={hid} className="flex flex-col gap-3">
                <div className="flex flex-wrap items-baseline gap-x-3 gap-y-1">
                  <h3 id={hid} className="text-2xl font-bold">
                    {subject}
                  </h3>
                  <p className="text-sm text-muted">
                    {list.length} lessons{info ? ` · ${info.classes}` : ""}
                  </p>
                </div>
                {SUBJECT_BLURB[subject] ? <p className="text-muted">{SUBJECT_BLURB[subject]}</p> : null}
                <ol className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
                  {list.map((l, i) => (
                    <li key={l.id} className="card lift relative flex flex-col gap-2 !py-4">
                      <div className="flex items-start gap-3">
                        <span
                          aria-hidden="true"
                          className="grid h-12 w-12 shrink-0 place-items-center rounded-2xl text-lg font-extrabold text-accent-ink"
                          style={{ background: "var(--accent-grad)" }}
                        >
                          {GLYPH[l.id] ?? i + 1}
                        </span>
                        <div className="flex min-w-0 flex-col gap-0.5">
                          <h4 className="text-lg font-bold leading-snug">
                            {/* The whole card is clickable through this link's stretched area. */}
                            <Link href={`/learn/${l.id}`} className="text-ink no-underline after:absolute after:inset-0 after:rounded-[1.25rem] hover:underline">
                              <span className="sr-only">
                                {subject} lesson {i + 1}:{" "}
                              </span>
                              {l.topic}
                            </Link>
                          </h4>
                          <p className="text-sm text-muted">
                            Class {l.classLevel} · about {l.estimatedMinutes} {strings.minutes} · {l.concepts.length} {strings.concepts}
                          </p>
                        </div>
                      </div>
                      <p className="mt-auto text-sm">
                        {l.status === "reviewed" && l.review ? (
                          <span className="chip chip-teal">
                            Reviewed by {l.review.reviewer}, {l.review.role}, on {l.review.date}.
                          </span>
                        ) : l.authorCheck ? (
                          <span className="text-accent text-sm font-semibold" data-testid="team-checked">
                            <span aria-hidden="true">✓ </span>
                            {strings.teamCheckedNote}
                          </span>
                        ) : (
                          <span className="text-saffron text-sm font-semibold">
                            <span aria-hidden="true">● </span>
                            {strings.draftNote}
                          </span>
                        )}
                      </p>
                    </li>
                  ))}
                </ol>
              </section>
            );
          })
        )}
      </section>

      <section aria-labelledby="more-heading" className="flex flex-col gap-4">
        <h2 id="more-heading" className="text-3xl font-bold">
          More ways to learn
        </h2>
        <ul className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
          {MORE.map((m) => (
            <li key={m.href} className="card lift relative flex flex-col gap-1 !py-4">
              <h3 className="text-lg font-bold">
                <Link href={m.href} className="text-ink no-underline after:absolute after:inset-0 after:rounded-[1.25rem] hover:underline">
                  {m.title}
                </Link>
              </h3>
              <p className="text-sm text-muted">{m.text}</p>
            </li>
          ))}
        </ul>
        <p className="text-muted">
          In a lesson, say or type <strong className="text-ink">next</strong>, <strong className="text-ink">repeat</strong>,{" "}
          <strong className="text-ink">simpler</strong>, <strong className="text-ink">why</strong> or{" "}
          <strong className="text-ink">where am I</strong> at any moment; press <span className="kbd">Alt+Shift+?</span> for
          keyboard shortcuts. Using NVDA, JAWS, VoiceOver or TalkBack? Turn on screen-reader mode in{" "}
          <Link href="/settings" className="link">
            Settings
          </Link>{" "}
          so VaaNi speaks through your own screen-reader voice.
        </p>
      </section>
    </div>
  );
}
