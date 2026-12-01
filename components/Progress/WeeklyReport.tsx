"use client";

import { useEffect, useRef, useState } from "react";
import { useAnnouncer } from "@/components/AccessibleUI/Announcer";
import type { LessonMeta } from "@/lib/learning/recommend";
import type { LessonProgress } from "@/lib/progress/store";
import { getTtsEngine } from "@/lib/speech/tts";
import { hasVoiceFor } from "@/lib/speech/adapters/browserTts";
import { useSettings } from "@/lib/settings/useSettings";
import { REPORT_LANGS, weeklyReport, type ReportLang, type WeeklyReport as Report } from "@/lib/report/weekly";

const NAME_KEY = "vaani:report-name";

// Weekly report for a parent or teacher. Made on this device; shared only
// when the student chooses to (share sheet, WhatsApp, copy or download).
export function WeeklyReport({ catalog, rows }: { catalog: LessonMeta[]; rows: LessonProgress[] }) {
  const announce = useAnnouncer();
  const [settings] = useSettings();
  const [lang, setLang] = useState<ReportLang>("hi");
  // Rendered only after progress loads in the browser, so storage is available here.
  const [name, setName] = useState(() => {
    try {
      return localStorage.getItem(NAME_KEY) ?? "";
    } catch {
      return "";
    }
  });
  const [report, setReport] = useState<Report | null>(null);
  const [noVoice, setNoVoice] = useState(false);
  const [speaking, setSpeaking] = useState(false);
  const tts = useRef<ReturnType<typeof getTtsEngine> | null>(null);

  useEffect(() => () => tts.current?.cancel(), []);

  const make = (l = lang, n = name) => {
    const r = weeklyReport(catalog, rows, { now: new Date().toISOString(), lang: l, name: n });
    setReport(r);
    setNoVoice(typeof window !== "undefined" && "speechSynthesis" in window && !hasVoiceFor(r.bcp47));
    return r;
  };

  const create = () => {
    try {
      if (name.trim()) localStorage.setItem(NAME_KEY, name.trim());
    } catch {
      /* storage blocked */
    }
    make();
    announce("Report ready. It is shown below.");
  };

  const readAloud = () => {
    const r = report ?? make();
    tts.current ??= getTtsEngine();
    if (speaking) {
      tts.current.cancel();
      setSpeaking(false);
      return;
    }
    if (settings.screenReaderMode || !tts.current.isSupported()) {
      announce(r.text);
      return;
    }
    setSpeaking(true);
    tts.current.speak(r.text, { lang: r.bcp47, rate: settings.rate }, { onEnd: () => setSpeaking(false), onError: () => setSpeaking(false) });
  };

  const share = async () => {
    const r = report ?? make();
    if (typeof navigator.share === "function") {
      try {
        await navigator.share({ title: "VaaNi weekly report", text: r.text });
        return;
      } catch (e) {
        if ((e as Error)?.name === "AbortError") return;
      }
    }
    window.open(`https://wa.me/?text=${encodeURIComponent(r.text)}`, "_blank", "noopener");
  };

  const copy = async () => {
    const r = report ?? make();
    try {
      await navigator.clipboard.writeText(r.text);
      announce("Report copied.");
    } catch {
      announce("Could not copy. Select the report text and copy it.");
    }
  };

  const download = () => {
    const r = report ?? make();
    const url = URL.createObjectURL(new Blob([r.text], { type: "text/plain;charset=utf-8" }));
    const a = document.createElement("a");
    a.href = url;
    a.download = `vaani-weekly-report-${r.lang}.txt`;
    a.click();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
    announce("Report downloaded.");
  };

  return (
    <section aria-labelledby="report-heading" className="card flex flex-col gap-3" data-testid="weekly-report">
      <h2 id="report-heading" className="text-xl font-semibold">
        Weekly report for a parent or teacher
      </h2>
      <p>A short spoken summary of this week. It stays on this device until you share it.</p>
      <fieldset className="flex flex-col gap-2">
        <legend className="font-semibold">Report language</legend>
        <div className="flex flex-wrap gap-4">
          {REPORT_LANGS.map((l) => (
            <label key={l.id} className="flex items-center gap-2" lang={l.bcp47}>
              <input
                type="radio"
                name="report-lang"
                value={l.id}
                checked={lang === l.id}
                onChange={() => {
                  setLang(l.id);
                  if (report) make(l.id);
                }}
              />
              {l.label}
            </label>
          ))}
        </div>
      </fieldset>
      <label className="flex flex-col gap-1">
        <span className="font-semibold">Student&apos;s name (optional)</span>
        <input className="field max-w-sm" value={name} maxLength={40} autoComplete="given-name" onChange={(e) => setName(e.target.value)} />
      </label>
      <div className="flex flex-wrap gap-2">
        <button type="button" className="btn btn-primary" onClick={create} data-testid="report-make">
          {report ? "Update report" : "Make report"}
        </button>
        {report && (
          <>
            <button type="button" className="btn" onClick={readAloud} aria-pressed={speaking}>
              {speaking ? "Stop reading" : "Read aloud"}
            </button>
            <button type="button" className="btn" onClick={share}>
              Share
            </button>
            <button type="button" className="btn" onClick={copy}>
              Copy
            </button>
            <button type="button" className="btn" onClick={download}>
              Download
            </button>
          </>
        )}
      </div>
      {noVoice && (
        <p className="text-sm" role="note">
          This device has no {REPORT_LANGS.find((l) => l.id === report?.lang)?.label} voice installed, so reading aloud may sound wrong.
          Share the report instead: the parent&apos;s phone can read it aloud.
        </p>
      )}
      {report && (
        <div lang={report.bcp47} className="rounded border border-line p-3" data-testid="report-text">
          {report.lines.map((l, i) => (
            <p key={i} className={i === 0 ? "font-semibold" : ""}>
              {l}
            </p>
          ))}
        </div>
      )}
    </section>
  );
}
