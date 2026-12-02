import type { TtsEngine, TtsHandlers, TtsOptions } from "../types";
import { loadVoiceManifest, type VoiceManifest } from "@/lib/voice/recorded";
import { planClips } from "@/lib/voice/plan";

// Natural recorded voice in front of the browser voice. A line that was
// recorded before deploying (see docs/VOICE.md) plays from its MP3 file; any
// other line, or a clip that fails to play (blocked autoplay, missing file,
// offline and not saved), is spoken by the browser voice instead. With no
// clips at all this engine passes everything straight through, so the app
// behaves exactly as it does without it.

export interface AudioLike {
  src: string;
  volume: number;
  playbackRate: number;
  onended: (() => void) | null;
  onerror: (() => void) | null;
  play(): Promise<void>;
  pause(): void;
}

interface Item {
  text: string;
  opts?: TtsOptions;
  handlers?: TtsHandlers;
  /** Already one piece of a split line: play or speak it as it is. */
  part?: { url?: string };
}

export interface RecordedDeps {
  /** Whether the student wants the recorded voice (Settings). */
  enabled?: () => boolean;
  loadManifest?: () => Promise<VoiceManifest | null>;
  makeAudio?: (url: string) => AudioLike;
  /** Watchdog tick for browser speech that never reports its end (a known Chrome bug). */
  tickMs?: number;
}

export class RecordedTtsEngine implements TtsEngine {
  readonly name = "recorded-voice";
  private manifest: VoiceManifest | null = null;
  private ready: Promise<void>;
  private loaded = false;
  private queue: Item[] = [];
  private current: Item | null = null;
  private audio: AudioLike | null = null;
  private gen = 0;
  private paused = false;
  private watchdog: ReturnType<typeof setInterval> | null = null;
  /** Lines played from recordings since the page loaded (shown in Settings, used by tests). */
  played = 0;

  constructor(
    private fallback: TtsEngine,
    private deps: RecordedDeps = {},
  ) {
    const load = deps.loadManifest ?? (() => (typeof fetch === "undefined" ? Promise.resolve(null) : loadVoiceManifest()));
    this.ready = load()
      .then((m) => {
        this.manifest = m;
      })
      .catch(() => undefined)
      .finally(() => {
        this.loaded = true;
      });
  }

  isSupported(): boolean {
    return this.fallback.isSupported() || this.hasClips();
  }

  private hasClips(): boolean {
    return !!this.manifest && Object.keys(this.manifest.clips).length > 0;
  }

  private on(): boolean {
    return this.deps.enabled ? this.deps.enabled() : true;
  }

  /** True once the clip list is known and holds at least one clip. */
  async available(): Promise<boolean> {
    await this.ready;
    return this.hasClips();
  }

  speak(text: string, opts?: TtsOptions, handlers?: TtsHandlers): void {
    // Known to have no clips, or switched off: exactly the browser voice.
    if (this.loaded && (!this.hasClips() || !this.on())) {
      this.fallback.speak(text, opts, handlers);
      return;
    }
    if (!opts?.queue) this.cancel();
    this.queue.push({ text, opts, handlers });
    if (!this.current) void this.pump();
  }

  private async pump(): Promise<void> {
    if (this.current) return;
    const item = this.queue.shift();
    if (!item) return;
    this.current = item;
    const gen = this.gen;
    if (!this.loaded) await this.ready;
    if (gen !== this.gen || this.current !== item) return;
    if (item.part) {
      if (item.part.url) this.playClip(item, item.part.url, gen);
      else this.speakBrowser(item, gen);
      return;
    }
    const parts = this.on() ? planClips(item.text, this.manifest) : [{ text: item.text }];
    if (parts.length === 1) {
      if (parts[0].clip) this.playClip(item, parts[0].clip.url, gen);
      else this.speakBrowser(item, gen);
      return;
    }
    // A recorded line with new words around it: play the pieces in order and
    // report once, after the last piece (a clip that fails is spoken instead).
    const opts = { ...item.opts, queue: true };
    const pieces: Item[] = parts.map((p, i) => ({
      text: p.text,
      opts,
      part: { url: p.clip?.url },
      handlers: i === parts.length - 1 ? item.handlers : undefined,
    }));
    this.current = null;
    this.queue.unshift(...pieces);
    void this.pump();
  }

  private finish(item: Item, gen: number, err?: Error): void {
    if (gen !== this.gen || this.current !== item) return;
    this.stopWatchdog();
    this.audio = null;
    this.current = null;
    if (err) item.handlers?.onError?.(err);
    else item.handlers?.onEnd?.();
    void this.pump();
  }

  private playClip(item: Item, url: string, gen: number): void {
    const make = this.deps.makeAudio ?? ((u: string) => new Audio(u) as unknown as AudioLike);
    let a: AudioLike;
    try {
      a = make(url);
    } catch {
      return this.speakBrowser(item, gen);
    }
    this.audio = a;
    a.volume = Math.max(0, Math.min(1, item.opts?.volume ?? 1));
    a.playbackRate = Math.max(0.5, Math.min(2, item.opts?.rate ?? 1));
    let started = false;
    const failed = () => {
      if (gen !== this.gen || this.current !== item || this.audio !== a) return;
      this.audio = null;
      // Never lose the line: if the clip cannot play, the browser voice says it.
      if (!started) this.speakBrowser(item, gen);
      else this.finish(item, gen);
    };
    a.onended = () => this.finish(item, gen);
    a.onerror = failed;
    a.play().then(
      () => {
        started = true;
        if (gen === this.gen && this.current === item) this.played++;
      },
      failed,
    );
  }

  private speakBrowser(item: Item, gen: number): void {
    if (!this.fallback.isSupported()) return this.finish(item, gen, new Error("Speech synthesis is not supported in this browser."));
    this.fallback.speak(item.text, { ...item.opts, queue: false }, {
      onEnd: () => this.finish(item, gen),
      onError: (e) => this.finish(item, gen, e),
    });
    // Some browsers never fire "end". If speech has stopped for two ticks, move on.
    let quiet = 0;
    this.stopWatchdog();
    this.watchdog = setInterval(() => {
      if (this.paused) return;
      quiet = this.fallback.isSpeaking() ? 0 : quiet + 1;
      if (quiet >= 2) this.finish(item, gen);
    }, this.deps.tickMs ?? 1500);
  }

  private stopWatchdog(): void {
    if (this.watchdog) clearInterval(this.watchdog);
    this.watchdog = null;
  }

  cancel(): void {
    this.gen++;
    this.stopWatchdog();
    const dropped = [...(this.current ? [this.current] : []), ...this.queue];
    this.queue = [];
    this.current = null;
    this.paused = false;
    if (this.audio) {
      this.audio.onended = null;
      this.audio.onerror = null;
      this.audio.pause();
      this.audio = null;
    }
    this.fallback.cancel();
    // Like the browser engine: cancelled lines report "ended", never an error.
    for (const d of dropped) d.handlers?.onEnd?.();
  }

  isSpeaking(): boolean {
    return !!this.current || this.fallback.isSpeaking();
  }

  pause(): void {
    this.paused = true;
    if (this.audio) this.audio.pause();
    else this.fallback.pause?.();
  }

  resume(): void {
    this.paused = false;
    if (this.audio) void this.audio.play().catch(() => undefined);
    else this.fallback.resume?.();
  }

  isPaused(): boolean {
    return this.paused || !!this.fallback.isPaused?.();
  }
}
