"use client";

// Large, always-visible voice state: a glowing orb with sound rings while
// VaaNi speaks or listens. The orb is decoration (aria-hidden); the state is
// written in words below it, and screen-reader users also get it through
// announcements (Announcer) and earcons, so this region is not live.
export type VoiceState = "listening" | "speaking" | "paused" | "thinking" | "ready";

const LABEL: Record<VoiceState, string> = {
  listening: "Listening… speak now",
  speaking: "VaaNi is speaking",
  paused: "Paused",
  thinking: "Thinking…",
  ready: "Ready",
};

const HINT: Record<VoiceState, string> = {
  listening: "Say your answer, or say a command like repeat or hint.",
  speaking: "Say repeat or simpler at any time.",
  paused: "Say resume, or press Pause again.",
  thinking: "Finding the answer in the lesson.",
  ready: "Speak or type below.",
};

export function VoiceStatus({ state, transcript }: { state: VoiceState; transcript?: string }) {
  return (
    <div className="flex flex-col items-center gap-1 py-2 text-center" data-testid="voice-status" data-state={state}>
      <div className="orb-stage" aria-hidden="true">
        <span className="orb-ring" />
        <span className="orb-ring" />
        <span className="orb-ring" />
        <span className="orb-ring" />
        <span className="orb" />
      </div>
      <p className="text-2xl font-bold tracking-tight">{LABEL[state]}</p>
      <p className="text-saffron font-semibold">{HINT[state]}</p>
      {transcript ? (
        <p className="mt-1 max-w-xl rounded-full border border-line bg-surface-2 px-4 py-1.5 text-muted">
          <span className="font-semibold text-ink">Heard: </span>
          {transcript}
        </p>
      ) : null}
    </div>
  );
}
