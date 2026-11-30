"use client";

interface VoiceControlsProps {
  answering: boolean;
  speaking: boolean;
  paused: boolean;
  disabled?: boolean;
  rate: number;
  showQuiz: boolean;
  onNext: () => void;
  onRepeat: () => void;
  onSimplify: () => void;
  onExample: () => void;
  onHint: () => void;
  onPauseResume: () => void;
  onStop: () => void;
  onQuiz: () => void;
  onSlower: () => void;
  onFaster: () => void;
}

function Key({ k }: { k: string }) {
  return (
    <span aria-hidden="true" className="kbd">
      {k}
    </span>
  );
}

// On-screen equivalents of every voice command and keyboard shortcut.
export function VoiceControls(p: VoiceControlsProps) {
  return (
    <div role="group" aria-label="Lesson controls" className="card flex flex-col gap-3">
      <div className="flex flex-wrap gap-2">
        <button type="button" className="btn btn-primary" onClick={p.onNext} disabled={p.disabled} aria-keyshortcuts="N">
          {p.answering ? "Skip question" : "Next"} <Key k="N" />
        </button>
        <button type="button" className="btn" onClick={p.onRepeat} disabled={p.disabled} aria-keyshortcuts="R">
          Repeat <Key k="R" />
        </button>
        {p.answering ? (
          <button type="button" className="btn" onClick={p.onHint} disabled={p.disabled} aria-keyshortcuts="H">
            Hint <Key k="H" />
          </button>
        ) : null}
        <button type="button" className="btn" onClick={p.onSimplify} disabled={p.disabled} aria-keyshortcuts="S">
          Explain simply <Key k="S" />
        </button>
        <button type="button" className="btn" onClick={p.onExample} disabled={p.disabled} aria-keyshortcuts="E">
          Example <Key k="E" />
        </button>
        {p.showQuiz ? (
          <button type="button" className="btn" onClick={p.onQuiz} disabled={p.disabled} aria-keyshortcuts="Q">
            Quiz me <Key k="Q" />
          </button>
        ) : null}
      </div>
      <div className="flex flex-wrap items-center gap-2">
        <button type="button" className="btn" onClick={p.onPauseResume} disabled={!p.speaking && !p.paused} aria-keyshortcuts="P">
          {p.paused ? "Resume speech" : "Pause speech"} <Key k="P" />
        </button>
        <button type="button" className="btn" onClick={p.onStop} disabled={!p.speaking && !p.paused} aria-keyshortcuts="Escape">
          Stop <Key k="Esc" />
        </button>
        <span className="ml-auto flex items-center gap-2" role="group" aria-label="Speech speed">
          <button type="button" className="btn" onClick={p.onSlower} aria-label="Speak slower" aria-keyshortcuts="-">
            −
          </button>
          <span aria-live="polite" className="min-w-16 text-center font-semibold">
            {p.rate.toFixed(1)}×
          </span>
          <button type="button" className="btn" onClick={p.onFaster} aria-label="Speak faster" aria-keyshortcuts="+">
            +
          </button>
        </span>
      </div>
    </div>
  );
}
