"use client";

import { useEffect, useRef } from "react";

export type EntryTone = "neutral" | "correct" | "incorrect" | "notice";

export interface TranscriptEntry {
  id: number;
  role: "tutor" | "student" | "system";
  text: string;
  tone?: EntryTone;
  /** Where a tutor reply came from (shown for transparency). */
  source?: "lesson" | "llm" | "offline";
  /** BCP-47 language when not English, so screen readers switch voice (WCAG 3.1.2). */
  lang?: string;
}

const TONE: Record<EntryTone, string> = {
  neutral: "",
  correct: "border-l-4 border-ok bg-ok-soft",
  incorrect: "border-l-4 border-bad bg-bad-soft",
  notice: "border-l-4 border-warn bg-warn-soft",
};

// Text alternative for every spoken interaction (WCAG 1.2 / 1.1). Not a live
// region: new tutor speech is either spoken by the app or, in screen-reader
// mode, announced once through the Announcer — never both.
export function TranscriptLog({ entries }: { entries: TranscriptEntry[] }) {
  const end = useRef<HTMLLIElement>(null);
  useEffect(() => {
    end.current?.scrollIntoView({ block: "nearest" });
  }, [entries.length]);

  return (
    <section aria-labelledby="transcript-heading" className="card">
      <h2 id="transcript-heading" className="text-lg font-semibold">
        Conversation
      </h2>
      {entries.length === 0 ? (
        <p className="mt-2 text-muted">Everything VaaNi says and everything you say will appear here as text.</p>
      ) : (
        // Focusable so keyboard users can scroll it with the arrow keys (WCAG 2.1.1).
        <ol
          className="mt-3 flex max-h-96 flex-col gap-2 overflow-y-auto rounded-lg pr-1"
          data-testid="transcript"
          tabIndex={0}
          aria-labelledby="transcript-heading"
        >
          {entries.map((e) => (
            <li
              key={e.id}
              lang={e.lang}
              className={`rounded-lg p-3 ${e.role === "student" ? "ml-6 bg-accent-soft" : ""} ${TONE[e.tone ?? "neutral"]}`}
            >
              <span className="font-semibold">
                {e.role === "student" ? "You" : e.role === "system" ? "Note" : "VaaNi"}
                {e.source === "llm" ? " (AI)" : ""}:{" "}
              </span>
              {e.text}
            </li>
          ))}
          <li ref={end} aria-hidden="true" className="h-0 p-0" />
        </ol>
      )}
    </section>
  );
}
