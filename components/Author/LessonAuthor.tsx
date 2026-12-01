"use client";

import { useMemo, useRef, useState } from "react";
import { useAnnouncer } from "@/components/AccessibleUI/Announcer";
import type { LessonV2 } from "@/lib/lessons/schema";
import { checkLesson, type CheckReport } from "@/lib/authoring/check";
import { lessonListeningMinutes, listeningSeconds, type EarIssue } from "@/lib/authoring/earLint";
import { getTtsEngine } from "@/lib/speech/tts";
import { useSettings } from "@/lib/settings/useSettings";

type Source = { kind: "lesson"; id: string } | { kind: "draft"; raw: unknown; name: string };

// Lesson authoring kit in the browser: the same checks as `npm run
// lesson:check`, plus a listen preview with the student's real voice, so
// authors write for the ear.
export function LessonAuthor({ lessons }: { lessons: LessonV2[] }) {
  const announce = useAnnouncer();
  const [settings] = useSettings();
  const [source, setSource] = useState<Source>({ kind: "lesson", id: lessons[0].id });
  const [paste, setPaste] = useState("");
  const [pasteError, setPasteError] = useState<string | null>(null);
  const [playing, setPlaying] = useState<string | null>(null);
  const tts = useRef<ReturnType<typeof getTtsEngine> | null>(null);

  const known = useMemo(() => Object.fromEntries(lessons.map((l) => [l.id, l])), [lessons]);
  const { report, lesson } = useMemo((): { report: CheckReport; lesson: LessonV2 | null } => {
    if (source.kind === "lesson") {
      const l = known[source.id];
      return { report: checkLesson(l, `${l.id} (built in)`, known), lesson: l };
    }
    const r = checkLesson(source.raw, source.name, known);
    return { report: r, lesson: r.lessonId ? (source.raw as LessonV2) : null };
  }, [source, known]);

  const speak = (key: string, parts: string[]) => {
    tts.current ??= getTtsEngine();
    tts.current.cancel();
    if (playing === key) {
      setPlaying(null);
      return;
    }
    if (settings.screenReaderMode || !tts.current.isSupported()) {
      announce(parts.join(" "));
      return;
    }
    setPlaying(key);
    parts.forEach((p, i) =>
      tts.current!.speak(
        p,
        { lang: "en-IN", rate: settings.rate, queue: i > 0 },
        i === parts.length - 1 ? { onEnd: () => setPlaying((k) => (k === key ? null : k)), onError: () => setPlaying(null) } : undefined,
      ),
    );
  };

  const loadDraft = (text: string, name: string) => {
    try {
      setSource({ kind: "draft", raw: JSON.parse(text), name });
      setPasteError(null);
      announce(`Checked ${name}.`);
    } catch (e) {
      setPasteError(`That is not valid JSON: ${(e as Error).message}`);
    }
  };

  const issuesAt = (prefix: string) => [...report.errors, ...report.warnings].filter((i) => i.path.startsWith(prefix));
  const btn = (key: string, label: string, parts: string[]) => (
    <button type="button" className="btn" aria-pressed={playing === key} onClick={() => speak(key, parts)}>
      {playing === key ? "Stop" : label}
    </button>
  );

  return (
    <div className="flex flex-col gap-6">
      <div className="flex flex-col gap-2">
        <h1 className="text-3xl font-bold">Lesson authoring</h1>
        <p className="text-lg">
          Check a lesson and listen to it with the voice students hear. Students cannot see the screen, so every word must work when heard.
          The same checks run on the command line with <code>npm run lesson:check</code>.
        </p>
      </div>

      <section aria-labelledby="pick-heading" className="card flex flex-col gap-3">
        <h2 id="pick-heading" className="text-xl font-semibold">
          Choose a lesson
        </h2>
        <label className="flex flex-col gap-1">
          <span className="font-semibold">Built-in lesson</span>
          <select
            className="field max-w-md"
            value={source.kind === "lesson" ? source.id : ""}
            onChange={(e) => e.target.value && setSource({ kind: "lesson", id: e.target.value })}
            data-testid="author-pick"
          >
            {source.kind === "draft" && <option value="">(your draft)</option>}
            {lessons.map((l) => (
              <option key={l.id} value={l.id}>
                {l.topic}
              </option>
            ))}
          </select>
        </label>
        <details>
          <summary className="cursor-pointer font-semibold">Check a draft lesson (paste or open a JSON file)</summary>
          <div className="mt-2 flex flex-col gap-2">
            <label className="flex flex-col gap-1">
              <span>Lesson JSON</span>
              <textarea className="field font-mono text-sm" rows={6} value={paste} onChange={(e) => setPaste(e.target.value)} data-testid="author-paste" />
            </label>
            <div className="flex flex-wrap gap-2">
              <button type="button" className="btn" onClick={() => loadDraft(paste, "pasted lesson")}>
                Check pasted lesson
              </button>
              <label className="btn">
                Open a file…
                <input
                  type="file"
                  accept="application/json,.json"
                  className="sr-only"
                  onChange={async (e) => {
                    const f = e.target.files?.[0];
                    if (f) loadDraft(await f.text(), f.name);
                  }}
                />
              </label>
            </div>
            {pasteError && (
              <p role="alert" className="text-bad">
                {pasteError}
              </p>
            )}
            <p className="text-sm">Nothing is uploaded: the check runs in this browser.</p>
          </div>
        </details>
      </section>

      <section aria-labelledby="check-heading" className="card flex flex-col gap-2" data-testid="author-report">
        <h2 id="check-heading" className="text-xl font-semibold">
          Checks: {report.errors.length} {report.errors.length === 1 ? "error" : "errors"}, {report.warnings.length}{" "}
          {report.warnings.length === 1 ? "warning" : "warnings"}
        </h2>
        {report.errors.length + report.warnings.length === 0 ? (
          <p>No problems found. Now listen to it: does every section make sense without seeing anything?</p>
        ) : (
          <IssueList issues={[...report.errors, ...report.warnings]} />
        )}
        {lesson && (
          <p>
            Narration: about {lessonListeningMinutes(lesson)} minutes. Status: {lesson.status}
            {lesson.review ? `, reviewed by ${lesson.review.reviewer} (${lesson.review.role}) on ${lesson.review.date}` : ", not yet reviewed by a teacher"}.
          </p>
        )}
      </section>

      {lesson && (
        <section aria-labelledby="listen-heading" className="card flex flex-col gap-4" data-testid="author-listen">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h2 id="listen-heading" className="text-xl font-semibold">
              Listen
            </h2>
            {btn(
              "all",
              "Listen to the whole lesson",
              lesson.sections.map((s, i) => `Section ${i + 1}. ${s.title}. ${s.narration}`),
            )}
          </div>
          <ol className="flex flex-col gap-4">
            {lesson.sections.map((s, i) => (
              <li key={s.id} className="flex flex-col gap-2 border-t border-line pt-3">
                <h3 className="text-lg font-semibold">
                  Section {i + 1}: {s.title} <span className="text-sm font-normal text-muted">(about {Math.round(listeningSeconds(s.narration))} seconds)</span>
                </h3>
                <p>{s.narration}</p>
                <div className="flex flex-wrap gap-2">
                  {btn(`s${i}`, "Listen", [s.narration])}
                  {s.simpler && btn(`s${i}-simple`, "Listen to the simpler version", [s.simpler])}
                  {s.workedExample && btn(`s${i}-worked`, "Listen to the worked example", [s.workedExample.problem, ...s.workedExample.steps, `So the answer is ${s.workedExample.answer}.`])}
                </div>
                <IssueList issues={issuesAt(`sections[${i}]`)} />
              </li>
            ))}
          </ol>
          <h3 className="text-lg font-semibold">Quiz questions</h3>
          <ol className="flex flex-col gap-2">
            {lesson.quiz.map((q, i) => (
              <li key={q.id} className="flex flex-wrap items-center gap-2">
                <span>
                  {q.prompt} <span className="text-muted">Answer: {q.expected}</span>
                </span>
                {btn(`q${i}`, "Listen", [q.prompt])}
              </li>
            ))}
          </ol>
        </section>
      )}
    </div>
  );
}

function IssueList({ issues }: { issues: EarIssue[] }) {
  if (!issues.length) return null;
  return (
    <ul className="flex flex-col gap-2">
      {issues.map((i, k) => (
        <li key={k} className={`border-l-4 pl-3 ${i.severity === "error" ? "border-bad" : "border-warn"}`}>
          <strong>{i.severity === "error" ? "Error" : "Warning"}:</strong> {i.message}{" "}
          <span className="text-sm text-muted">
            {i.path}
            {i.excerpt ? `: “${i.excerpt}”` : ""}
          </span>
        </li>
      ))}
    </ul>
  );
}
