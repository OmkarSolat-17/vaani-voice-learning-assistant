"use client";

import { useRef, useState, useSyncExternalStore } from "react";
import { useAnnouncer } from "@/components/AccessibleUI/Announcer";
import { loadExamHistory } from "@/lib/exam/exam";
import {
  buildPilotExport,
  deletePilot,
  loadPilot,
  normaliseCode,
  pilotCsv,
  pilotFileName,
  startPilot,
  stopPilot,
  summarisePilot,
  summaryLines,
  validCode,
  type PilotExport,
} from "@/lib/pilot/log";
import { downloadText } from "@/lib/teacher/download";

const noopSubscribe = () => () => {};

// Pilot study tools (Phase 8, docs/PILOT.md). For the researcher, not the
// student: turn the anonymised log on for one participant, save it after the
// session, and combine saved logs into one spreadsheet.
export function PilotPanel() {
  const announce = useAnnouncer();
  const hydrated = useSyncExternalStore(noopSubscribe, () => true, () => false);
  const [version, setVersion] = useState(0);
  const st = hydrated ? loadPilot() : { enabled: false, code: "", events: [] };
  void version; // re-read the log after each change
  const [code, setCode] = useState("");
  const [codeError, setCodeError] = useState("");
  const [confirmDelete, setConfirmDelete] = useState(false);
  const [combined, setCombined] = useState<{ ok: PilotExport[]; bad: string[] } | null>(null);
  const codeRef = useRef<HTMLInputElement>(null);
  const fileRef = useRef<HTMLInputElement>(null);
  const refresh = () => setVersion((v) => v + 1);
  const today = () => new Date().toISOString(); // read on click, not while prerendering

  const start = () => {
    if (!validCode(code)) {
      setCodeError("Use a participant code such as P03: 1 to 4 letters, then 1 to 3 digits. Never a name.");
      codeRef.current?.focus();
      return;
    }
    setCodeError("");
    startPilot(code);
    refresh();
    announce(`Study log is on for participant ${normaliseCode(code)}.`);
  };

  const save = () => {
    const now = today();
    downloadText(pilotFileName(st.code, now), JSON.stringify(buildPilotExport(st, loadExamHistory(), now), null, 2));
    announce("Study log saved.");
  };

  const combine = async (files: FileList | null) => {
    if (!files?.length) return;
    const ok: PilotExport[] = [];
    const bad: string[] = [];
    for (const f of Array.from(files)) {
      try {
        const x = JSON.parse(await f.text()) as PilotExport;
        if (x?.kind === "vaani-pilot-log" && x.summary && typeof x.summary.code === "string") ok.push(x);
        else bad.push(`${f.name}: not a VaaNi study log.`);
      } catch {
        bad.push(`${f.name}: not a VaaNi study log.`);
      }
    }
    setCombined({ ok, bad });
    if (fileRef.current) fileRef.current.value = "";
    announce(`${ok.length} study ${ok.length === 1 ? "log" : "logs"} opened${bad.length ? `, ${bad.length} could not be read` : ""}.`);
  };

  const lines = st.events.length ? summaryLines(summarisePilot(st)) : [];

  return (
    <div className="flex flex-col gap-6">
      <h1 className="text-3xl font-bold">Pilot study tools</h1>
      <p>
        For a researcher or teacher running a supervised pilot with a school and with consent (see the pilot guide,{" "}
        <code>docs/PILOT.md</code>). Students do not need this page.
      </p>

      <section aria-labelledby="p-log" className="card flex flex-col gap-3" data-testid="pilot-log">
        <h2 id="p-log" className="text-xl font-semibold">
          Anonymised study log on this device
        </h2>
        <p>
          When on, VaaNi notes what happens in lessons: lessons started and finished, whether each answer was right, typed
          or spoken, how often a spoken answer had to be confirmed, which commands were used (such as repeat or simpler), the
          warm-up and quiz scores, and how long it took to resume a lesson. It <strong>never</strong> keeps names, what the
          student said or typed, questions asked to the tutor, or recordings. The log stays in this browser until you save
          it.
        </p>
        <p role="status" data-testid="pilot-state" className="font-semibold">
          {!hydrated
            ? ""
            : st.enabled
              ? `On for participant ${st.code}. ${st.events.length} ${st.events.length === 1 ? "event" : "events"} logged.`
              : st.events.length
                ? `Off. A saved log for participant ${st.code} has ${st.events.length} events.`
                : "Off. Nothing is being logged."}
        </p>
        {!st.enabled ? (
          <div className="flex flex-col gap-2">
            <label className="flex flex-col gap-1" htmlFor="pilot-code">
              <span className="font-semibold">Participant code</span>
              <span className="text-sm">Such as P03. Keep the list that links codes to names on paper, at the school.</span>
            </label>
            <input
              id="pilot-code"
              ref={codeRef}
              className="field max-w-xs"
              value={code}
              autoComplete="off"
              onChange={(e) => setCode(e.target.value)}
              aria-invalid={codeError ? true : undefined}
              aria-describedby={codeError ? "pilot-code-error" : undefined}
            />
            {codeError ? (
              <p id="pilot-code-error" className="text-bad">
                {codeError}
              </p>
            ) : null}
            <div>
              <button type="button" className="btn btn-primary" onClick={start}>
                Turn on study log
              </button>
            </div>
          </div>
        ) : (
          <div>
            <button type="button" className="btn" onClick={() => { stopPilot(); refresh(); announce("Study log is off."); }}>
              Turn off study log
            </button>
          </div>
        )}
      </section>

      {lines.length ? (
        <section aria-labelledby="p-sum" className="card flex flex-col gap-3" data-testid="pilot-summary">
          <h2 id="p-sum" className="text-xl font-semibold">
            Summary so far
          </h2>
          <ul className="list-disc pl-6">
            {lines.map((l) => (
              <li key={l}>{l}</li>
            ))}
          </ul>
          <p className="text-sm">
            The app cannot see when a student asked a sighted person for help or where they got stuck. Record that on the
            observation sheet.
          </p>
          <div className="flex flex-wrap gap-2">
            <button type="button" className="btn btn-primary" onClick={save}>
              Save study log (JSON)
            </button>
            {!confirmDelete ? (
              <button type="button" className="btn" onClick={() => setConfirmDelete(true)}>
                Delete study log
              </button>
            ) : (
              <span role="group" aria-label="Confirm delete" className="flex flex-wrap items-center gap-2">
                <span>Delete the log for {st.code} from this device?</span>
                <button
                  type="button"
                  className="btn"
                  onClick={() => { deletePilot(); setConfirmDelete(false); refresh(); announce("Study log deleted from this device."); }}
                >
                  Yes, delete
                </button>
                <button type="button" className="btn" onClick={() => setConfirmDelete(false)}>
                  No, keep it
                </button>
              </span>
            )}
          </div>
        </section>
      ) : null}

      <section aria-labelledby="p-combine" className="card flex flex-col gap-3">
        <h2 id="p-combine" className="text-xl font-semibold">
          Combine saved logs
        </h2>
        <p>Open the study logs from every participant to save one spreadsheet row per participant. Nothing is uploaded.</p>
        <label className="flex flex-col gap-1">
          <span className="font-semibold">Study logs (.json)</span>
          <input ref={fileRef} type="file" accept=".json,application/json" multiple className="field max-w-md" onChange={(e) => void combine(e.target.files)} data-testid="pilot-files" />
        </label>
        {combined ? (
          <div className="flex flex-col gap-2" data-testid="pilot-combined">
            <p>
              {combined.ok.length} study {combined.ok.length === 1 ? "log" : "logs"} opened
              {combined.ok.length ? `: ${combined.ok.map((x) => x.summary.code).join(", ")}.` : "."}
            </p>
            {combined.bad.length ? (
              <ul className="list-disc pl-6 text-bad">
                {combined.bad.map((b) => (
                  <li key={b}>{b}</li>
                ))}
              </ul>
            ) : null}
            {combined.ok.length ? (
              <div>
                <button
                  type="button"
                  className="btn"
                  onClick={() => { downloadText(`vaani-pilot-${today().slice(0, 10)}.csv`, pilotCsv(combined.ok), "text/csv"); announce("Study spreadsheet saved."); }}
                >
                  Save study spreadsheet (CSV)
                </button>
              </div>
            ) : null}
          </div>
        ) : null}
      </section>
    </div>
  );
}
