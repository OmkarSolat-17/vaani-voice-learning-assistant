"use client";

import { createContext, useCallback, useContext, useState } from "react";

// Single source of screen-reader announcements. One visually-hidden polite
// live region is rendered here; components call announce() to push status
// updates (e.g. "Listening", "Speaking", "Heard: ...") to assistive tech.
const AnnouncerContext = createContext<(message: string) => void>(() => {});

export function useAnnouncer() {
  return useContext(AnnouncerContext);
}

export function AnnouncerProvider({ children }: { children: React.ReactNode }) {
  const [message, setMessage] = useState("");

  const announce = useCallback((msg: string) => {
    // Clear then set on the next frame so identical consecutive messages
    // are re-announced by the screen reader.
    setMessage("");
    requestAnimationFrame(() => setMessage(msg));
  }, []);

  return (
    <AnnouncerContext.Provider value={announce}>
      {children}
      <div aria-live="polite" aria-atomic="true" className="sr-only">
        {message}
      </div>
    </AnnouncerContext.Provider>
  );
}
