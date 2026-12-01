"use client";

import { useState } from "react";
import { useAnnouncer } from "@/components/AccessibleUI/Announcer";
import type { LessonMeta } from "@/lib/learning/recommend";
import type { LessonProgress } from "@/lib/progress/store";
import { loadExamHistory } from "@/lib/exam/exam";
import { buildShare, shareFileName } from "@/lib/teacher/share";
import { downloadText } from "@/lib/teacher/download";

// Opt-in export for a teacher (Phase 7.5). Nothing is sent: the student saves
// a file and chooses who gets it.
export function ShareWithTeacher({ catalog, rows }: { catalog: LessonMeta[]; rows: LessonProgress[] }) {
  const announce = useAnnouncer();
  const [name, setName] = useState("");
  const [className, setClassName] = useState("");
  const [withExams, setWithExams] = useState(true);
  const [error, setError] = useState("");
  const exams = typeof window === "undefined" ? [] : loadExamHistory();

  const save = () => {
    if (!name.trim()) {
      setError("Type your name or initials first, so your teacher knows whose file it is.");
      announce("Type your name or initials first.", { assertive: true });
      document.getElementById("share-name")?.focus();
      return;
    }
    setError("");
    const share = buildShare({ name, className, rows: rows.filter((r) => catalog.some((l) => l.id === r.lessonId)), exams: withExams ? exams : [] });
    downloadText(shareFileName(share), JSON.stringify(share, null, 2));
    announce(`Saved ${shareFileName(share)}. Send it to your teacher if you want to.`);
  };

  return (
    <section aria-labelledby="share-heading" className="card flex flex-col gap-3" data-testid="share-teacher">
      <h2 id="share-heading" className="text-xl font-semibold">
        Share with your teacher (optional)
      </h2>
      <p>
        Save a small file with how well you know each idea, the mistakes VaaNi noticed
        {exams.length ? ", and your exam practice scores" : ""}. Nothing is sent: you choose who gets the file, for example
        on WhatsApp or a pen drive. Your teacher opens it on the Teacher page.
      </p>
      <label className="flex flex-col gap-1">
        <span className="font-semibold">Your name or initials</span>
        <input
          id="share-name"
          className="field max-w-sm"
          value={name}
          maxLength={60}
          autoComplete="off"
          aria-invalid={error ? true : undefined}
          aria-describedby={error ? "share-error" : undefined}
          onChange={(e) => setName(e.target.value)}
        />
      </label>
      <label className="flex flex-col gap-1">
        <span className="font-semibold">Class (optional)</span>
        <input className="field max-w-[10rem]" value={className} maxLength={30} autoComplete="off" onChange={(e) => setClassName(e.target.value)} />
      </label>
      {exams.length ? (
        <label className="flex items-center gap-2">
          <input type="checkbox" checked={withExams} onChange={(e) => setWithExams(e.target.checked)} />
          Include my {exams.length} exam practice {exams.length === 1 ? "result" : "results"}
        </label>
      ) : null}
      {error ? (
        <p id="share-error" className="text-bad">
          {error}
        </p>
      ) : null}
      <p>
        <button type="button" className="btn" onClick={save}>
          Save file for my teacher
        </button>
      </p>
    </section>
  );
}
