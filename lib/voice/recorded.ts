// Pre-recorded natural voice: clips made once, before deploying, by
// `npm run voice:record` (Gemini text-to-speech, see docs/VOICE.md) and served
// as small MP3 files from /audio/voice/. The app plays a clip only when the
// exact line was recorded; everything else uses the browser's voice, so the
// app works the same with no clips at all.
//
// Browser-safe: no Node imports. The recording script uses the same key.

export const VOICE_DIR = "/audio/voice";
export const MANIFEST_URL = `${VOICE_DIR}/manifest.json`;
/** Most the clips may weigh in total (bytes), so phones can save them offline. */
export const VOICE_BUDGET = 25 * 1024 * 1024;

export interface Clip {
  /** File name inside /audio/voice/. */
  f: string;
  /** Length in milliseconds. */
  ms: number;
}

export interface VoiceManifest {
  version: 1;
  model: string;
  generated: string;
  bytes: number;
  clips: Record<string, Clip>;
}

/** Same line, same key: spacing and curly quotes do not matter. */
export function normalizeSpoken(text: string): string {
  return text
    .replace(/[\u2018\u2019]/g, "'")
    .replace(/[\u201C\u201D]/g, '"')
    .replace(/\s+/g, " ")
    .trim();
}

/** 32-bit FNV-1a as 8 hex digits (fast, synchronous, the same in Node and browsers). */
export function fnv1a(s: string): string {
  let h = 0x811c9dc5;
  for (let i = 0; i < s.length; i++) {
    h ^= s.charCodeAt(i);
    h = Math.imul(h, 0x01000193) >>> 0;
  }
  return h.toString(16).padStart(8, "0");
}

/** The language of a line, from its script: Gujarati, Hindi (Devanagari) or English. */
export function lineLang(text: string): "gu" | "hi" | "en" {
  if (/[\u0A80-\u0AFF]/.test(text)) return "gu";
  if (/[\u0900-\u097F]/.test(text)) return "hi";
  return "en";
}

/** Line -> "gu-1a2b3c4d". The language comes from the script, so a setting can never make a clip miss. */
export function clipKey(text: string): string {
  const l = lineLang(text);
  return `${l}-${fnv1a(`${l}|${normalizeSpoken(text)}`)}`;
}

let manifest: VoiceManifest | null = null;
let loading: Promise<VoiceManifest | null> | null = null;

/** Loads the clip list once. No clips (404, offline, bad file) simply means "use the browser voice". */
export function loadVoiceManifest(fetcher: typeof fetch = fetch): Promise<VoiceManifest | null> {
  if (manifest) return Promise.resolve(manifest);
  loading ??= fetcher(MANIFEST_URL)
    // Always finish reading the reply: an unread 404 body keeps the request open in some browsers.
    .then((r) => (r.ok ? r.json() : r.text().then(() => null)))
    .then((m: VoiceManifest | null) => {
      manifest = m && m.version === 1 && m.clips ? m : null;
      return manifest;
    })
    .catch(() => null);
  return loading;
}

/** For tests: forget the loaded list. */
export function resetVoiceManifest(m: VoiceManifest | null = null): void {
  manifest = m;
  loading = m ? Promise.resolve(m) : null;
}

/** The recorded clip for this exact line, if there is one. */
export function findClip(text: string, m: VoiceManifest | null = manifest): (Clip & { url: string }) | undefined {
  const c = m?.clips[clipKey(text)];
  return c ? { ...c, url: `${VOICE_DIR}/${c.f}` } : undefined;
}

export function clipCount(m: VoiceManifest | null = manifest): number {
  return m ? Object.keys(m.clips).length : 0;
}
