"use client";

import { useRef, useState } from "react";
import { useAnnouncer } from "@/components/AccessibleUI/Announcer";
import { classCsv, classSummary, mergeShares, needsText, parseShare, type ShareFile, type TeacherCatalog } from "@/lib/teacher/share";
import { downloadText } from "@/lib/teacher/download";

// Teacher view (Phase 7.5): open the share files students saved, see what the
// class needs to revise. Everything happens in this browser tab; files are not
// uploaded or stored, and closing the tab forgets them.
export function TeacherView({ catalog }: { catalog: TeacherCatalog }) {
  const announce = useAnnouncer();
  const [shares, setShares] = useState<ShareFile[]>([]);
  const [problems, setProblems] = useState<string[]>([]);
  const fileRef = useRef<HTMLInputElement>(null);
  const resultsRef = useRef<HTMLHeadingElement>(null);

  const open = async (files: FileList | null) => {
    if (!files?.length) return;
    const got: ShareFile[] = [];
    const bad: string[] = [];
    for (const f of Array.from(files)) {
      if (f.size > 512_000) {
        bad.push(`${f.name}: too big to be a VaaNi share file.`);
        continue;
      }
      const r = parseShare(await f.text());
      if (r.ok) got.push(r.share);
      else bad.push(`${f.name}: ${r.error}`);
    }
    const all = mergeShares([...shares, ...got]);
    setShares(all);
    setProblems(bad);
    if (fileRef.current) fileRef.current.value = "";
    announce(`${got.length} ${got.length === 1 ? "file" : "files"} opened${bad.length ? `, ${bad.length} could not be read` : ""}. ${needsText(classSummary(all, catalog))}`);
    setTimeout(() => resultsRef.current?.focus(), 0);
  };

  const s = classSummary(shares, catalog);
  const today = () => new Date().toISOString().slice(0, 10); // read on click, not while prerendering

  return (
    <div className="flex flex-col gap-6">
      <h1 className="text-3xl font-bold">Teacher view</h1>
      <section aria-labelledby="t-open" className="card flex flex-col gap-3">
        <h2 id="t-open" className="text-xl font-semibold">
          Open your students&apos; share files
        </h2>
        <p>
          Students save a file on their Progress page (&quot;Share with your teacher&quot;) and send it to you. Open one or
          many files here. <strong>Nothing is uploaded</strong>: the files are read in this browser tab only, and closing the
          tab forgets them.
        </p>
        <label className="flex flex-col gap-1">
          <span className="font-semibold">Share files (.json)</span>
          <input ref={fileRef} type="file" accept=".json,application/json" multiple className="field max-w-md" onChange={(e) => void open(e.target.files)} data-testid="teacher-files" />
        </label>
        {problems.length ? (
          <ul className="list-disc pl-6 text-bad" data-testid="teacher-problems">
            {problems.map((p) => (
              <li key={p}>{p}</li>
            ))}
          </ul>
        ) : null}
      </section>

      <section aria-labelledby="t-needs" className="card flex flex-col gap-3" data-testid="teacher-needs">
        <h2 id="t-needs" ref={resultsRef} tabIndex={-1} className="text-xl font-semibold">
          What the class needs to revise
        </h2>
        <p data-testid="teacher-summary">{needsText(s)}</p>
        {s.needs.length ? (
          <ol className="flex flex-col gap-3">
            {s.needs.map((n) => (
              <li key={`${n.lessonId}/${n.conceptId}`} className="rounded border-l-4 border-warn p-3">
                <h3 className="font-semibold">
                  {n.title} <span className="font-normal text-muted">({n.topic})</span>
                </h3>
                <p>
                  {n.students.length} of {s.students.length} {s.students.length === 1 ? "student" : "students"}: {n.students.join(", ")}.
                </p>
                {n.mistakes.length ? (
                  <p>
                    Mistakes seen:{" "}
                    {n.mistakes.map((m) => `${m.description} (${m.students} ${m.students === 1 ? "student" : "students"})`).join("; ")}
                  </p>
                ) : null}
                {n.section ? <p className="text-muted">Reteach the section &quot;{n.section}&quot;.</p> : null}
              </li>
            ))}
          </ol>
        ) : null}
      </section>

      {s.students.length ? (
        <section aria-labelledby="t-students" className="card flex flex-col gap-3">
          <h2 id="t-students" className="text-xl font-semibold">
            Students
          </h2>
          <div className="overflow-x-auto">
            <table className="w-full text-left">
              <caption className="sr-only">One row per student</caption>
              <thead>
                <tr>
                  <th scope="col">Student</th>
                  <th scope="col">Shared on</th>
                  <th scope="col">Lessons finished</th>
                  <th scope="col">Ideas mastered</th>
                  <th scope="col">Needs revision</th>
                  <th scope="col">Latest exam practice</th>
                </tr>
              </thead>
              <tbody>
                {s.students.map((r) => (
                  <tr key={r.name} className="border-t border-line align-top">
                    <th scope="row">
                      {r.name}
                      {r.className ? <span className="text-muted"> ({r.className})</span> : null}
                    </th>
                    <td>{r.sharedOn}</td>
                    <td>
                      {r.lessonsCompleted} of {catalog.length}
                    </td>
                    <td>
                      {r.mastered} of {s.totalConcepts}
                    </td>
                    <td>{r.needsRevision.length ? r.needsRevision.join(", ") : "Nothing"}</td>
                    <td>
                      {r.lastExam
                        ? `${r.lastExam.score} of ${r.lastExam.total} on ${r.lastExam.date}${r.lastExam.timeMode === "extra" ? ", with extra time" : ""}${r.lastExam.repeats ? `, ${r.lastExam.repeats} repeats` : ""}`
                        : "None shared"}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          <p className="flex flex-wrap gap-2">
            <button type="button" className="btn" onClick={() => { downloadText(`vaani-class-${today()}.csv`, classCsv(shares, catalog), "text/csv"); announce("Class spreadsheet saved."); }}>
              Save class spreadsheet (CSV)
            </button>
            <button type="button" className="btn" onClick={() => { downloadText(`vaani-class-${today()}.json`, JSON.stringify(shares, null, 2)); announce("All share files saved as one file."); }}>
              Save all as one file (JSON)
            </button>
            <button type="button" className="btn border-bad text-bad" onClick={() => { setShares([]); setProblems([]); announce("Closed all files."); }}>
              Close all files
            </button>
          </p>
        </section>
      ) : null}

      <section aria-labelledby="t-limits" className="card flex flex-col gap-2">
        <h2 id="t-limits" className="text-xl font-semibold">
          Please note
        </h2>
        <ul className="list-disc pl-6">
          <li>A file shows a student&apos;s progress on the day they saved it. Ask for a new file to see newer work.</li>
          <li>&quot;Needs revision&quot; comes from VaaNi&apos;s automatic marking. It is a starting point for your judgement, not a grade.</li>
          <li>The lessons are drafts until a teacher reviews them. You can help: see the Authoring page.</li>
        </ul>
      </section>
    </div>
  );
}
