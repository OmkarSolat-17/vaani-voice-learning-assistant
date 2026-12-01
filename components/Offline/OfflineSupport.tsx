"use client";

import { useEffect, useRef } from "react";
import { useAnnouncer } from "@/components/AccessibleUI/Announcer";
import { currentSettings } from "@/lib/settings/useSettings";
import { captureInstallPrompt, registerServiceWorker } from "@/lib/offline/offline";
import { browserSavesData, useOnline } from "@/lib/offline/useOnline";

export const OFFLINE_MESSAGE =
  "You're offline. Lessons, practice, revision and the Maths Lab still work, and answers come from the lesson. AI answers will return when you're back online.";

// Registers the service worker and tells the student, once, when the
// connection drops or returns. The banner is not a live region: the
// announcement is made once through the Announcer.
export function OfflineSupport() {
  const online = useOnline();
  const announce = useAnnouncer();
  const was = useRef(online);

  useEffect(() => {
    // On a data-saver connection nothing is downloaded in the background;
    // the student can still choose "Save for offline" in Settings.
    void registerServiceWorker({ precache: !currentSettings().dataSaver && !browserSavesData() });
    return captureInstallPrompt();
  }, []);

  useEffect(() => {
    if (was.current === online) return;
    was.current = online;
    announce(online ? "You're back online. AI answers are available again." : OFFLINE_MESSAGE);
  }, [announce, online]);

  if (online) return null;
  return (
    <div className="border-b-2 border-warn bg-warn-soft" data-testid="offline-banner">
      <p className="mx-auto max-w-[76rem] px-4 py-2 font-semibold">{OFFLINE_MESSAGE}</p>
    </div>
  );
}
