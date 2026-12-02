"use client";

import { useEffect, useState } from "react";
import { clipCount, loadVoiceManifest } from "@/lib/voice/recorded";

// One line under the "Natural recorded voice" switch: says honestly whether
// this site has recordings, and how many lines they cover.
export function RecordedVoiceStatus() {
  const [n, setN] = useState<number | null>(null);
  useEffect(() => {
    let live = true;
    void loadVoiceManifest().then((m) => {
      if (live) setN(clipCount(m));
    });
    return () => {
      live = false;
    };
  }, []);
  if (n === null) return null;
  return (
    <p className="text-sm text-muted" data-testid="recorded-voice-status">
      {n > 0
        ? `This site has ${n} recorded lines (the demo, the home sample and some lessons). Everything else uses your device's voice.`
        : "This site has no recorded lines yet, so your device's voice is used everywhere."}
    </p>
  );
}
