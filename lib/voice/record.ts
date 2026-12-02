// The recording run behind `npm run voice:record` (Node only). Pure enough to
// test: the speech service, the clock and the file system are passed in, and
// `--fake` swaps the service for a tone so the whole pipeline can be checked
// with no key and no network.

import { Mp3Encoder } from "@breezystack/lamejs";
import { fnv1a, VOICE_BUDGET, type VoiceManifest } from "./recorded";
import type { Line, Speaker } from "./catalog";

export interface RecordOptions {
  targets: string[];
  dryRun: boolean;
  fake: boolean;
  rpm: number;
  limit: number;
  model: string;
  voices: Record<Speaker, string>;
  budgetBytes: number;
  out: string;
  prune: boolean;
  kbps: number;
}

export const DEFAULT_MODEL = "gemini-3.8-flash-tts";

export const DEFAULTS: RecordOptions = {
  targets: [],
  dryRun: false,
  fake: false,
  // Free tier: a few requests a minute. Raise it only if your quota allows.
  rpm: 3,
  limit: Infinity,
  model: DEFAULT_MODEL,
  voices: { vaani: "Kore", asha: "Leda", guide: "Charon" },
  budgetBytes: VOICE_BUDGET,
  out: "public/audio/voice",
  prune: false,
  kbps: 32,
};

export function parseArgs(argv: string[], env: Record<string, string | undefined> = {}): RecordOptions {
  const o: RecordOptions = { ...DEFAULTS, voices: { ...DEFAULTS.voices }, model: env.TTS_MODEL || DEFAULTS.model };
  for (let i = 0; i < argv.length; i++) {
    const a = argv[i];
    const val = () => {
      const v = argv[++i];
      if (v === undefined) throw new Error(`${a} needs a value`);
      return v;
    };
    const num = () => {
      const n = Number(val());
      if (!Number.isFinite(n) || n <= 0) throw new Error(`${a} needs a positive number`);
      return n;
    };
    if (a === "--dry-run") o.dryRun = true;
    else if (a === "--fake") o.fake = true;
    else if (a === "--prune") o.prune = true;
    else if (a === "--targets") o.targets = val().split(",").map((s) => s.trim()).filter(Boolean);
    else if (a === "--rpm") o.rpm = num();
    else if (a === "--limit") o.limit = num();
    else if (a === "--model") o.model = val();
    else if (a === "--voice") o.voices.vaani = val();
    else if (a === "--asha-voice") o.voices.asha = val();
    else if (a === "--guide-voice") o.voices.guide = val();
    else if (a === "--budget-mb") o.budgetBytes = Math.round(num() * 1024 * 1024);
    else if (a === "--out") o.out = val();
    else if (a === "--kbps") o.kbps = num();
    else if (a === "--help" || a === "-h") throw new Error("help");
    else throw new Error(`unknown option ${a}`);
  }
  return o;
}

/** How the line should sound. Gemini speech models take a short spoken-style instruction before the text. */
export function stylePrompt(l: Line): string {
  const lang = l.lang === "gu" ? "Gujarati" : l.lang === "hi" ? "Hindi" : "Indian English";
  const who =
    l.speaker === "asha"
      ? "a curious fourteen-year-old student asking her teacher"
      : l.speaker === "guide"
        ? "a calm presenter introducing a demo"
        : "a warm, patient teacher speaking to a blind student, clearly and at a steady pace, saying every number and symbol";
  return `Read this aloud in ${lang}, as ${who}. Read exactly the text after the colon: ${l.text}`;
}

/** Rough speaking time, for plans and budgets (English about 850 characters a minute). */
export function estimateSeconds(l: Pick<Line, "text" | "lang">): number {
  const perMin = l.lang === "en" ? 850 : 650;
  return (l.text.length / perMin) * 60 + 0.5;
}

export function estimateBytes(seconds: number, kbps: number): number {
  return Math.round((seconds * kbps * 1000) / 8);
}

/** Sample rate from a Gemini audio MIME type such as "audio/L16;codec=pcm;rate=24000". */
export function rateFromMime(mime: string | undefined): number {
  const m = /rate=(\d+)/.exec(mime ?? "");
  return m ? Number(m[1]) : 24000;
}

export function pcmFromBase64(b64: string): Int16Array {
  const buf = Buffer.from(b64, "base64");
  const out = new Int16Array(Math.floor(buf.length / 2));
  for (let i = 0; i < out.length; i++) out[i] = buf.readInt16LE(i * 2);
  return out;
}

/** Cut silence at both ends (keeping a short breath), so clips follow each other naturally. */
export function trimSilence(pcm: Int16Array, rate: number, threshold = 400, keepMs = 120): Int16Array {
  let a = 0;
  let b = pcm.length - 1;
  while (a < pcm.length && Math.abs(pcm[a]) < threshold) a++;
  while (b > a && Math.abs(pcm[b]) < threshold) b--;
  if (a >= b) return pcm;
  const keep = Math.round((rate * keepMs) / 1000);
  return pcm.subarray(Math.max(0, a - keep), Math.min(pcm.length, b + keep + 1));
}

export function encodeMp3(pcm: Int16Array, rate: number, kbps: number): Uint8Array {
  const enc = new Mp3Encoder(1, rate, kbps);
  const parts: Uint8Array[] = [];
  for (let i = 0; i < pcm.length; i += 1152) {
    const b = enc.encodeBuffer(pcm.subarray(i, i + 1152));
    if (b.length) parts.push(b);
  }
  const end = enc.flush();
  if (end.length) parts.push(end);
  const out = new Uint8Array(parts.reduce((n, p) => n + p.length, 0));
  let o = 0;
  for (const p of parts) {
    out.set(p, o);
    o += p.length;
  }
  return out;
}

/** A soft tone as long as the line would take: for --fake runs and tests. Never deploy these. */
export function fakePcm(l: Line, rate = 24000): Int16Array {
  const n = Math.round(Math.min(estimateSeconds(l), 4) * rate);
  const pcm = new Int16Array(n);
  for (let i = 0; i < n; i++) pcm[i] = Math.round(3000 * Math.sin((2 * Math.PI * 330 * i) / rate));
  return pcm;
}

export class QuotaError extends Error {}

/** Wait time the service asks for in a 429 reply ("retryDelay": "37s"), in ms. */
export function retryDelayMs(body: string): number | undefined {
  const m = /"retryDelay"\s*:\s*"(\d+(?:\.\d+)?)s"/.exec(body);
  return m ? Math.ceil(Number(m[1]) * 1000) : undefined;
}

export type Synth = (l: Line, voice: string) => Promise<{ pcm: Int16Array; rate: number }>;

/** Gemini text-to-speech over plain REST (no SDK). The key is sent in a header, never logged. */
export function geminiSynth(key: string, model: string, deps: { fetch: typeof fetch; sleep: (ms: number) => Promise<void>; log: (s: string) => void }): Synth {
  return async (l, voice) => {
    for (let attempt = 1; ; attempt++) {
      const res = await deps.fetch(`https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(model)}:generateContent`, {
        method: "POST",
        headers: { "Content-Type": "application/json", "x-goog-api-key": key },
        body: JSON.stringify({
          contents: [{ role: "user", parts: [{ text: stylePrompt(l) }] }],
          generationConfig: {
            responseModalities: ["AUDIO"],
            speechConfig: { voiceConfig: { prebuiltVoiceConfig: { voiceName: voice } } },
          },
        }),
      });
      if (res.ok) {
        const j = (await res.json()) as { candidates?: { content?: { parts?: { inlineData?: { data?: string; mimeType?: string } }[] } }[] };
        const part = j.candidates?.[0]?.content?.parts?.find((p) => p.inlineData?.data)?.inlineData;
        if (!part?.data) throw new Error("the reply had no audio");
        return { pcm: pcmFromBase64(part.data), rate: rateFromMime(part.mimeType) };
      }
      const body = await res.text();
      if (res.status === 429) {
        if (/per\s*day|PerDay|daily/i.test(body)) throw new QuotaError("today's free quota is used up");
        const wait = retryDelayMs(body) ?? 30000 * attempt;
        if (attempt > 4) throw new QuotaError("still rate-limited after 4 tries");
        deps.log(`  rate-limited, waiting ${Math.round(wait / 1000)} s…`);
        await deps.sleep(wait);
        continue;
      }
      if (res.status >= 500 && attempt <= 3) {
        await deps.sleep(5000 * attempt);
        continue;
      }
      if (res.status === 400 || res.status === 404) throw new Error(`the service refused the request (${res.status}). Check --model "${model}" is a speech model: ${body.slice(0, 200)}`);
      if (res.status === 401 || res.status === 403) throw new Error(`the key was refused (${res.status})`);
      throw new Error(`speech service error ${res.status}: ${body.slice(0, 200)}`);
    }
  };
}

export interface Files {
  exists(path: string): boolean;
  read(path: string): string | undefined;
  write(path: string, data: string | Uint8Array): void;
  remove(path: string): void;
  size(path: string): number;
  mkdir(path: string): void;
}

export const emptyManifest = (model: string): VoiceManifest => ({ version: 1, model, generated: "", bytes: 0, clips: {} });

/** File name for a clip: changes when the voice or model changes, so saved offline copies never go stale. */
export function clipFile(l: Line, voice: string, model: string): string {
  return `${l.key}-${fnv1a(`${voice}|${model}|${l.text}`).slice(0, 6)}.mp3`;
}

export interface Plan {
  lines: Line[];
  todo: Line[];
  keep: number;
  stale: string[];
  estSeconds: number;
  estBytes: number;
  haveBytes: number;
}

export function plan(lines: Line[], m: VoiceManifest, o: RecordOptions, files: Files): Plan {
  const todo = lines.filter((l) => {
    const c = m.clips[l.key];
    return !c || c.f !== clipFile(l, o.voices[l.speaker], o.model) || !files.exists(`${o.out}/${c.f}`);
  });
  const wanted = new Set(lines.map((l) => l.key));
  const stale = Object.keys(m.clips).filter((k) => !wanted.has(k));
  const estSeconds = todo.reduce((s, l) => s + estimateSeconds(l), 0);
  return { lines, todo, keep: lines.length - todo.length, stale, estSeconds, estBytes: estimateBytes(estSeconds, o.kbps), haveBytes: m.bytes };
}

export function describePlan(p: Plan, o: RecordOptions): string[] {
  const mb = (b: number) => (b / 1024 / 1024).toFixed(1);
  const n = Math.min(p.todo.length, o.limit);
  const minutes = Math.ceil((n * 60) / o.rpm / 60);
  const by = new Map<string, number>();
  for (const l of p.todo) by.set(`${l.group} (${l.lang})`, (by.get(`${l.group} (${l.lang})`) ?? 0) + 1);
  return [
    `${p.lines.length} lines in the chosen targets: ${p.keep} already recorded, ${p.todo.length} to record.`,
    ...[...by].map(([g, c]) => `  ${g}: ${c}`),
    `About ${Math.round(p.estSeconds / 60)} minutes of speech, about ${mb(p.estBytes)} MB at ${o.kbps} kbps (now ${mb(p.haveBytes)} MB; budget ${mb(o.budgetBytes)} MB).`,
    `${n} requests at ${o.rpm} a minute: about ${minutes} minutes. If the free quota runs out, run the same command tomorrow; it carries on where it stopped.`,
    ...(p.stale.length ? [`${p.stale.length} old clips are no longer used${o.prune ? " and will be removed" : " (add --prune to remove them)"}.`] : []),
  ];
}

export interface RunDeps {
  synth: Synth;
  files: Files;
  log: (s: string) => void;
  sleep: (ms: number) => Promise<void>;
  now: () => Date;
}

export interface RunResult {
  recorded: number;
  bytes: number;
  stopped?: string;
}

/** Records what is missing, saving the manifest after every clip so a stop never loses work. */
export async function run(lines: Line[], o: RecordOptions, d: RunDeps): Promise<RunResult> {
  const path = `${o.out}/manifest.json`;
  let m: VoiceManifest = emptyManifest(o.model);
  try {
    const raw = d.files.read(path);
    if (raw) m = JSON.parse(raw) as VoiceManifest;
  } catch {
    d.log("The old manifest could not be read; starting a new one.");
  }
  const p = plan(lines, m, o, d.files);
  for (const s of describePlan(p, o)) d.log(s);
  if (o.dryRun) return { recorded: 0, bytes: m.bytes };
  d.files.mkdir(o.out);

  const save = () => {
    m.model = o.model;
    m.generated = d.now().toISOString();
    m.bytes = Object.values(m.clips).reduce((n, c) => n + (d.files.exists(`${o.out}/${c.f}`) ? d.files.size(`${o.out}/${c.f}`) : 0), 0);
    const sorted = Object.fromEntries(Object.entries(m.clips).sort(([a], [b]) => a.localeCompare(b)));
    d.files.write(path, `${JSON.stringify({ ...m, clips: sorted }, null, 1)}\n`);
  };
  if (o.prune && p.stale.length) {
    for (const k of p.stale) {
      d.files.remove(`${o.out}/${m.clips[k].f}`);
      delete m.clips[k];
    }
    save();
    d.log(`Removed ${p.stale.length} old clips.`);
  }

  let recorded = 0;
  const gap = 60000 / o.rpm;
  let last = 0;
  for (const l of p.todo.slice(0, o.limit)) {
    const wait = last ? last + gap - d.now().getTime() : 0;
    if (wait > 0 && !o.fake) await d.sleep(wait);
    last = d.now().getTime();
    const voice = o.voices[l.speaker];
    let audio: { pcm: Int16Array; rate: number };
    try {
      audio = await d.synth(l, voice);
    } catch (e) {
      save();
      const msg = e instanceof Error ? e.message : String(e);
      d.log(`Stopped: ${msg}. ${recorded} clips recorded this run; run again to continue.`);
      return { recorded, bytes: m.bytes, stopped: msg };
    }
    const pcm = trimSilence(audio.pcm, audio.rate);
    const mp3 = encodeMp3(pcm, audio.rate, o.kbps);
    if (m.bytes + mp3.length > o.budgetBytes) {
      save();
      d.log(`Stopped: the next clip would pass the ${(o.budgetBytes / 1024 / 1024).toFixed(0)} MB budget. Record fewer targets.`);
      return { recorded, bytes: m.bytes, stopped: "budget" };
    }
    const f = clipFile(l, voice, o.model);
    const old = m.clips[l.key];
    if (old && old.f !== f) d.files.remove(`${o.out}/${old.f}`);
    d.files.write(`${o.out}/${f}`, mp3);
    m.clips[l.key] = { f, ms: Math.round((pcm.length / audio.rate) * 1000) };
    m.bytes += mp3.length;
    recorded++;
    d.log(`  ${recorded}/${Math.min(p.todo.length, o.limit)} ${l.lang} ${l.speaker}: ${l.text.slice(0, 60)}${l.text.length > 60 ? "…" : ""}`);
    if (recorded % 5 === 0) save();
  }
  save();
  d.log(`Done: ${recorded} clips recorded; ${Object.keys(m.clips).length} in total, ${(m.bytes / 1024 / 1024).toFixed(1)} MB.`);
  return { recorded, bytes: m.bytes };
}
