"use client";

import { useAnnouncer } from "@/components/AccessibleUI/Announcer";

interface VoiceControlsProps {
  listening: boolean;
  speaking: boolean;
  disabled?: boolean;
  onStart: () => void;
  onStop: () => void;
  onInterrupt: () => void;
  onRepeat: () => void;
  onSimplify: () => void;
}

const btn =
  "rounded border border-slate-400 bg-white px-4 py-2 font-medium text-slate-900 focus:outline-none focus-visible:ring-2 focus-visible:ring-blue-600 disabled:cursor-not-allowed disabled:opacity-40";

export function VoiceControls({
  listening,
  speaking,
  disabled,
  onStart,
  onStop,
  onInterrupt,
  onRepeat,
  onSimplify,
}: VoiceControlsProps) {
  const announce = useAnnouncer();
  return (
    <div role="group" aria-label="Voice controls" className="flex flex-wrap gap-3">
      {listening ? (
        <button
          type="button"
          className={btn}
          onClick={() => {
            announce("Stop listening.");
            onStop();
          }}
          aria-pressed="true"
        >
          Stop listening
        </button>
      ) : (
        <button
          type="button"
          className={btn}
          onClick={onStart}
          disabled={disabled}
          aria-pressed="false"
        >
          Start listening
        </button>
      )}

      <button
        type="button"
        className={btn}
        onClick={() => {
          announce("Interrupt.");
          onInterrupt();
        }}
        disabled={disabled || !speaking}
      >
        Interrupt
      </button>

      <button
        type="button"
        className={btn}
        onClick={() => {
          announce("Repeat.");
          onRepeat();
        }}
        disabled={disabled}
      >
        Repeat
      </button>

      <button
        type="button"
        className={btn}
        onClick={() => {
          announce("Explain simply.");
          onSimplify();
        }}
        disabled={disabled}
      >
        Simplify
      </button>
    </div>
  );
}
