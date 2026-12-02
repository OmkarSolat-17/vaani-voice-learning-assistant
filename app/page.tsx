import Link from "next/link";
import { listLessons } from "@/lib/lessons/loader";
import { toLessonMeta } from "@/lib/learning/recommend";
import { ContinueLearning } from "@/components/Home/ContinueLearning";
import { AudioTour } from "@/components/Onboarding/AudioTour";
import { RevisionCard } from "@/components/Home/RevisionCard";
import { strings } from "@/lib/i18n/strings";
import { groupBySubject, subjectInfo } from "@/lib/lessons/subjects";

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
  Mathematics: "Class 8 number sense to Class 10 quadratics and trigonometry. Hear graphs and solve equations out loud.",
  Science: "From the NCERT Curiosity book: forces, pressure, the nature of matter and electricity.",
  "Artificial Intelligence": "From CBSE subject 417: what AI is, how an AI project is built, how to judge a model, and how computers understand language.",
};

const FEATURES = [
  { title: "Explains out loud", text: "Every idea is told like a teacher would, with Indian examples: rupees, marks, cricket, monsoon winds." },
  { title: "Answers your questions", text: "Ask “why do we divide by 100?” by voice or keyboard. Answers come from the lesson." },
  { title: "Never stuck", text: "Say repeat, simpler, example, hint, go back or where am I, at any moment." },
  { title: "Works with screen readers", text: "Built for NVDA, JAWS, VoiceOver and TalkBack, keyboard only and offline. Explanations in English, Hindi and Gujarati." },
];

export default function Home() {
  const lessons = listLessons();
  const catalog = lessons.map(toLessonMeta);
  const topic = (id: string) => lessons.find((l) => l.id === id)?.topic ?? id;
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
          <p className="flex flex-wrap items-center gap-3">
            <Link href="/learn/math-percentages?try=1" className="btn btn-primary btn-lg" data-testid="try-now">
              Try it now: start a lesson
            </Link>
            <Link href="/guide" className="link">
              Judges and teachers: try VaaNi in 3 steps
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

      <section aria-labelledby="reader-heading" className="card lift relative flex flex-col gap-2 sm:flex-row sm:items-center sm:gap-5">
        <span
          aria-hidden="true"
          className="grid h-14 w-14 shrink-0 place-items-center rounded-2xl text-2xl text-accent-ink"
          style={{ background: "var(--accent-grad)" }}
        >
          📷
        </span>
        <div className="flex flex-col gap-1">
          <h2 id="reader-heading" className="text-2xl font-bold">
            <Link href="/read" className="text-ink no-underline after:absolute after:inset-0 after:rounded-[1.25rem] hover:underline">
              New: read any page with your camera
            </Link>
          </h2>
          <p className="text-muted">
            Photograph a textbook page or worksheet. VaaNi reads it aloud, describes diagrams in words, explains it and
            answers your questions, in English, Hindi or Gujarati.
          </p>
        </div>
      </section>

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
                <ol className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
                  {list.map((l, i) => (
                    <li key={l.id} className="card lift relative flex flex-col gap-3">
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
                      <p>{l.objectives[0]}</p>
                      {l.prerequisites.length ? (
                        <p className="text-sm text-muted">Builds on: {l.prerequisites.map(topic).join(", ")}</p>
                      ) : null}
                      <p className="mt-auto">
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

      <section aria-labelledby="how-heading" className="flex flex-col gap-4">
        <h2 id="how-heading" className="text-3xl font-bold">
          How to use VaaNi
        </h2>
        <ul className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
          {FEATURES.map((f, i) => (
            <li key={f.title} className="card flex flex-col gap-2">
              <span aria-hidden="true" className="text-saffron text-sm font-extrabold">
                0{i + 1}
              </span>
              <h3 className="text-lg font-bold">{f.title}</h3>
              <p className="text-muted">{f.text}</p>
            </li>
          ))}
        </ul>
        <p className="text-muted">
          Press Start, then listen. Say or type <strong className="text-ink">next</strong> to move on. Press{" "}
          <span className="kbd">Alt+Shift+?</span> in a lesson for keyboard shortcuts. Using a screen reader? Turn on
          screen-reader mode in{" "}
          <Link href="/settings" className="link">
            Settings
          </Link>{" "}
          so VaaNi speaks through your own screen-reader voice.
        </p>
      </section>
    </div>
  );
}
