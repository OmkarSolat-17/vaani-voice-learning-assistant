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
  const list = useRef<HTMLOListElement>(null);
  useEffect(() => {
    // Scroll the conversation box only, never the whole page.
    const el = list.current;
    if (el) el.scrollTop = el.scrollHeight;
  }, [entries.length]);

  return (
    <section aria-labelledby="transcript-heading" className="card">
      <p className="eyebrow" aria-hidden="true">Transcript</p>
      <h2 id="transcript-heading" className="text-lg font-semibold">
        Conversation
      </h2>
      {entries.length === 0 ? (
        <p className="mt-2 text-muted">Everything VaaNi says and everything you say will appear here as text.</p>
      ) : (
        // Focusable so keyboard users can scroll it with the arrow keys (WCAG 2.1.1).
        <ol
          ref={list}
          className="mt-3 flex max-h-[28rem] flex-col gap-2.5 overflow-y-auto rounded-lg pr-1"
          data-testid="transcript"
          tabIndex={0}
          aria-labelledby="transcript-heading"
        >
          {entries.map((e) => (
            <li
              key={e.id}
              lang={e.lang}
              className={`rounded-2xl px-4 py-3 ${
                e.role === "student" ? "ml-8 rounded-br-md bg-accent-soft" : "mr-4 rounded-bl-md bg-surface-2"
              } ${TONE[e.tone ?? "neutral"]}`}
            >
              <span className={`block text-sm font-bold ${e.role === "student" ? "text-ink" : "text-muted"}`}>
                {e.role === "student" ? "You" : e.role === "system" ? "Note" : "VaaNi"}
                {e.source === "llm" ? " (AI)" : ""}
                <span className="sr-only">:</span>{" "}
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
