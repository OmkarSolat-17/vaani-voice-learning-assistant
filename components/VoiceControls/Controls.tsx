"use client";
import React from "react";

interface VoiceControlsProps {
  listening: boolean;
  onStart: () => void;
  onStop: () => void;
  onInterrupt: () => void;
  onRepeat: () => void;
  onSimplify: () => void;
}

export function VoiceControls({
  listening,
  onStart,
  onStop,
  onInterrupt,
  onRepeat,
  onSimplify,
}: VoiceControlsProps) {
  return (
    <div className="flex flex-wrap gap-2 mt-4" role="group" aria-label="Voice controls">
      {listening ? (
        <button className="btn" onClick={onStop}>
          Stop Listening
        </button>
      ) : (
        <button className="btn" onClick={onStart}>
          Start Listening
        </button>
      )}
      <button className="btn" onClick={onInterrupt}>
        Interrupt
      </button>
      <button className="btn" onClick={onRepeat}>
        Repeat
      </button>
      <button className="btn" onClick={onSimplify}>
        Simplify
      </button>
    </div>
  );
}
