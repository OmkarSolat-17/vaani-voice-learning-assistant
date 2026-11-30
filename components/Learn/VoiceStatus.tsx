"use client";

// Large, always-visible voice state. Screen-reader users get the same state
// through announcements (Announcer) and earcons, so this region is not live.
export type VoiceState = "listening" | "speaking" | "paused" | "thinking" | "ready";

const LABEL: Record<VoiceState, string> = {
  listening: "Listening… speak now",
  speaking: "VaaNi is speaking",
  paused: "Paused",
  thinking: "Thinking…",
  ready: "Ready",
};

const DOT: Record<VoiceState, string> = {
  listening: "bg-bad pulse",
  speaking: "bg-accent pulse",
  paused: "bg-warn",
  thinking: "bg-warn pulse",
  ready: "bg-ok",
};

export function VoiceStatus({ state, transcript }: { state: VoiceState; transcript?: string }) {
  return (
    <div className="card flex flex-col gap-2" data-testid="voice-status" data-state={state}>
      <p className="flex items-center gap-3 text-lg font-semibold">
        <span aria-hidden="true" className="relative inline-flex h-4 w-4">
          <span className={`inline-block h-4 w-4 rounded-full ${DOT[state]}`} />
        </span>
        <svg aria-hidden="true" width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
          {state === "listening" ? (
            <>
              <rect x="9" y="3" width="6" height="11" rx="3" />
              <path d="M5 11a7 7 0 0 0 14 0M12 18v3" />
            </>
          ) : (
            <>
              <path d="M4 10v4M8 7v10M12 4v16M16 7v10M20 10v4" strokeLinecap="round" />
            </>
          )}
        </svg>
        <span>{LABEL[state]}</span>
      </p>
      {transcript ? (
        <p className="text-muted">
          <span className="font-semibold text-ink">Heard: </span>
          {transcript}
        </p>
      ) : null}
    </div>
  );
}
