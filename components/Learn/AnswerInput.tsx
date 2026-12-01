"use client";

import { useRef, useState, type Ref } from "react";

interface Props {
  /** true while a check / practice / quiz question is open. */
  answering: boolean;
  listening: boolean;
  micAvailable: boolean;
  disabled?: boolean;
  onSubmit: (text: string) => void;
  onToggleMic: () => void;
  /** Push-to-talk: called with true when Space goes down in the empty box, false when released. */
  onPushToTalk?: (down: boolean) => void;
  /** aria-keyshortcuts for the mic button, when shortcuts are on. */
  micShortcut?: string;
  inputRef?: Ref<HTMLInputElement>;
}

// Keyboard/typing equivalent of everything the student can say. Voice is
// never required: deaf-blind students on braille displays, noisy classrooms,
// and browsers without speech recognition all use this.
export function AnswerInput({
  answering,
  listening,
  micAvailable,
  disabled,
  onSubmit,
  onToggleMic,
  onPushToTalk,
  micShortcut,
  inputRef,
}: Props) {
  const [text, setText] = useState("");
  const holding = useRef(false);
  const ptt = micAvailable && onPushToTalk;
  const label = answering ? "Your answer" : "Ask a question or type a command";
  const hint = answering
    ? "Type your answer and press Enter. You can also type hint, repeat or skip."
    : "For example: why do we divide by 100? Or type next, repeat, simplify, example.";
  const pttHint = ptt ? " Or hold Space in the empty box to talk." : "";

  return (
    <form
      className="card flex flex-col gap-2"
      onSubmit={(e) => {
        e.preventDefault();
        const t = text.trim();
        if (!t) return;
        onSubmit(t);
        setText("");
      }}
    >
      <label htmlFor="vaani-input" className="font-semibold">
        {label}
      </label>
      <p id="vaani-input-hint" className="text-sm text-muted">
        {hint}
        {pttHint}
      </p>
      <div className="flex flex-wrap gap-2">
        <input
          id="vaani-input"
          ref={inputRef}
          className="field min-w-0 flex-1"
          value={text}
          onChange={(e) => setText(e.target.value)}
          onKeyDown={(e) => {
            if (!ptt || e.key !== " " || text !== "") return;
            // An empty answer never starts with a space, so Space is free to
            // mean "talk" here. Held keys auto-repeat: swallow those too.
            e.preventDefault();
            if (e.repeat || holding.current) return;
            holding.current = true;
            onPushToTalk(true);
          }}
          onKeyUp={(e) => {
            if (e.key !== " " || !holding.current) return;
            holding.current = false;
            onPushToTalk?.(false);
          }}
          onBlur={() => {
            if (!holding.current) return;
            holding.current = false;
            onPushToTalk?.(false);
          }}
          aria-describedby="vaani-input-hint"
          autoComplete="off"
          enterKeyHint="send"
          disabled={disabled}
          data-testid="answer-input"
        />
        <button type="submit" className="btn btn-primary" disabled={disabled || !text.trim()}>
          Send
        </button>
        {micAvailable ? (
          <button
            type="button"
            className="btn btn-speak"
            onClick={onToggleMic}
            aria-pressed={listening}
            aria-keyshortcuts={micShortcut}
            disabled={disabled}
          >
            <svg aria-hidden="true" width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
              <rect x="9" y="3" width="6" height="11" rx="3" />
              <path d="M5 11a7 7 0 0 0 14 0M12 18v3" />
            </svg>
            {listening ? "Stop listening" : "Speak"}
            {micShortcut ? (
              <span aria-hidden="true" className="kbd">
                {micShortcut}
              </span>
            ) : null}
          </button>
        ) : null}
      </div>
    </form>
  );
}
