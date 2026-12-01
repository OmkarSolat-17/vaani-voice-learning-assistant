"use client";

import { ariaShortcut, shortcutLabel, type ShortcutAction, type ShortcutScheme } from "@/lib/a11y/shortcuts";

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
  onBack: () => void;
  onWhere: () => void;
  onMore: () => void;
  /** Present only when the last answer can be undone. */
  onUndo?: () => void;
  /** Keyboard scheme in use, or null when shortcuts are off. */
  keys: ShortcutScheme | null;
  /** More practice stays available on the summary. */
  allowMore?: boolean;
}

function Key({ a, scheme }: { a: ShortcutAction; scheme: ShortcutScheme | null }) {
  if (!scheme) return null;
  return (
    <span aria-hidden="true" className="kbd">
      {shortcutLabel(a, scheme)}
    </span>
  );
}

// On-screen equivalents of every voice command and keyboard shortcut.
export function VoiceControls(p: VoiceControlsProps) {
  const ks = (a: ShortcutAction) => (p.keys ? ariaShortcut(a, p.keys) : undefined);
  return (
    <div role="group" aria-label="Lesson controls" className="card flex flex-col gap-3">
      <div className="flex flex-wrap gap-2">
        <button type="button" className="btn btn-primary" onClick={p.onNext} disabled={p.disabled} aria-keyshortcuts={ks("next")}>
          {p.answering ? "Skip question" : "Next"} <Key a="next" scheme={p.keys} />
        </button>
        <button type="button" className="btn btn-teal" onClick={p.onRepeat} disabled={p.disabled} aria-keyshortcuts={ks("repeat")}>
          Repeat <Key a="repeat" scheme={p.keys} />
        </button>
        {p.answering ? (
          <button type="button" className="btn btn-saffron" onClick={p.onHint} disabled={p.disabled} aria-keyshortcuts={ks("hint")}>
            Hint <Key a="hint" scheme={p.keys} />
          </button>
        ) : null}
        <button type="button" className="btn btn-teal" onClick={p.onSimplify} disabled={p.disabled} aria-keyshortcuts={ks("simplify")}>
          Explain simply <Key a="simplify" scheme={p.keys} />
        </button>
        <button type="button" className="btn btn-saffron" onClick={p.onExample} disabled={p.disabled} aria-keyshortcuts={ks("example")}>
          Example <Key a="example" scheme={p.keys} />
        </button>
        <button type="button" className="btn" onClick={p.onBack} disabled={p.disabled} aria-keyshortcuts={ks("back")}>
          Go back <Key a="back" scheme={p.keys} />
        </button>
        <button type="button" className="btn" onClick={p.onWhere} aria-keyshortcuts={ks("where")}>
          Where am I? <Key a="where" scheme={p.keys} />
        </button>
        <button type="button" className="btn" onClick={p.onMore} disabled={p.disabled && !p.allowMore} aria-keyshortcuts={ks("more")}>
          More practice <Key a="more" scheme={p.keys} />
        </button>
        {p.onUndo ? (
          <button type="button" className="btn" onClick={p.onUndo} aria-keyshortcuts={ks("undo")}>
            Undo answer <Key a="undo" scheme={p.keys} />
          </button>
        ) : null}
        {p.showQuiz ? (
          <button type="button" className="btn" onClick={p.onQuiz} disabled={p.disabled} aria-keyshortcuts={ks("quiz")}>
            Quiz me <Key a="quiz" scheme={p.keys} />
          </button>
        ) : null}
      </div>
      <div className="flex flex-wrap items-center gap-2">
        <button type="button" className="btn" onClick={p.onPauseResume} disabled={!p.speaking && !p.paused} aria-keyshortcuts={ks("pauseResume")}>
          {p.paused ? "Resume speech" : "Pause speech"} <Key a="pauseResume" scheme={p.keys} />
        </button>
        <button type="button" className="btn" onClick={p.onStop} disabled={!p.speaking && !p.paused} aria-keyshortcuts="Escape">
          Stop <Key a="stop" scheme={p.keys} />
        </button>
        <span className="ml-auto flex items-center gap-2" role="group" aria-label="Speech speed">
          <button type="button" className="btn" onClick={p.onSlower} aria-label="Speak slower" aria-keyshortcuts={ks("slower")}>
            −
          </button>
          <span aria-live="polite" className="min-w-16 text-center font-semibold">
            {p.rate.toFixed(1)}×
          </span>
          <button type="button" className="btn" onClick={p.onFaster} aria-label="Speak faster" aria-keyshortcuts={ks("faster")}>
            +
          </button>
        </span>
      </div>
    </div>
  );
}
