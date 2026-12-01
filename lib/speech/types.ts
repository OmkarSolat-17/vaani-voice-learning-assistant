// Provider-agnostic speech engine contracts.
// The app only depends on these interfaces; concrete implementations live in
// ./adapters and are selected by getSttEngine()/getTtsEngine(). Swapping
// browser STT/TTS for dedicated services later touches only the adapters.

export interface SttAlternative {
  transcript: string;
  /** 0–1, or 0 when the engine doesn't report it. */
  confidence: number;
}

export type SttResult = {
  transcript: string;
  isFinal: boolean;
  /** Best guess first. Present on final results when the engine supports it. */
  alternatives?: SttAlternative[];
};

export interface SttOptions {
  lang?: string;
  continuous?: boolean;
  interimResults?: boolean;
  maxAlternatives?: number;
  /** Recognise on the device (Chrome 139+); the audio never leaves it. */
  processLocally?: boolean;
}

export interface SttHandlers {
  onResult: (r: SttResult) => void;
  onError: (e: Error) => void;
  onEnd: () => void;
}

export interface SttEngine {
  readonly name: string;
  isSupported(): boolean;
  start(opts: SttOptions, handlers: SttHandlers): void;
  stop(): void;
}

export interface TtsOptions {
  lang?: string;
  rate?: number;
  /** 0 – 1. */
  volume?: number;
  pitch?: number;
  voice?: string;
  // When true, the utterance is queued after any in-progress speech (used for
  // streaming token-by-token TTS). When false (default), it cancels first.
  queue?: boolean;
}

export interface TtsHandlers {
  onEnd?: () => void;
  onError?: (e: Error) => void;
}

export interface TtsEngine {
  readonly name: string;
  isSupported(): boolean;
  speak(text: string, opts?: TtsOptions, handlers?: TtsHandlers): void;
  cancel(): void;
  isSpeaking(): boolean;
  /** Pause in-progress speech (optional; not every engine supports it). */
  pause?(): void;
  /** Resume paused speech. */
  resume?(): void;
  isPaused?(): boolean;
}
