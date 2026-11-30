"use client";

import { createContext, useCallback, useContext, useEffect, useRef, useState } from "react";

export type Announce = (message: string, opts?: { assertive?: boolean }) => void;

// Single source of screen-reader announcements. Two visually-hidden live
// regions are rendered once (in the root layout):
//   - polite:    status and tutor output ("Listening", "Section 2 of 4", …)
//   - assertive: urgent problems only (errors, microphone blocked)
// Messages announced in quick succession are batched into one utterance so a
// later message cannot silently replace an earlier one before it is read.
const AnnouncerContext = createContext<Announce>(() => {});

export function useAnnouncer() {
  return useContext(AnnouncerContext);
}

const BATCH_MS = 120;

export function AnnouncerProvider({ children }: { children: React.ReactNode }) {
  const [polite, setPolite] = useState("");
  const [assertive, setAssertive] = useState("");
  const queue = useRef<{ polite: string[]; assertive: string[] }>({ polite: [], assertive: [] });
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);

  const flush = useCallback(() => {
    timer.current = null;
    const { polite: p, assertive: a } = queue.current;
    queue.current = { polite: [], assertive: [] };
    // Clear then set on the next frame so identical consecutive messages are
    // re-announced by the screen reader.
    if (p.length) {
      setPolite("");
      requestAnimationFrame(() => setPolite(p.join(" ")));
    }
    if (a.length) {
      setAssertive("");
      requestAnimationFrame(() => setAssertive(a.join(" ")));
    }
  }, []);

  const announce = useCallback<Announce>(
    (msg, opts) => {
      const text = msg.trim();
      if (!text) return;
      queue.current[opts?.assertive ? "assertive" : "polite"].push(text);
      if (!timer.current) timer.current = setTimeout(flush, BATCH_MS);
    },
    [flush],
  );

  useEffect(
    () => () => {
      if (timer.current) clearTimeout(timer.current);
    },
    [],
  );

  return (
    <AnnouncerContext.Provider value={announce}>
      {children}
      <div aria-live="polite" aria-atomic="true" className="sr-only" data-testid="announcer-polite">
        {polite}
      </div>
      <div aria-live="assertive" aria-atomic="true" className="sr-only" data-testid="announcer-assertive">
        {assertive}
      </div>
    </AnnouncerContext.Provider>
  );
}
