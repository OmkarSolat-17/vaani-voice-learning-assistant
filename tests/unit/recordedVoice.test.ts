import { describe, expect, it, vi } from "vitest";
import { RecordedTtsEngine, type AudioLike } from "@/lib/speech/adapters/recordedTts";
import type { TtsEngine, TtsHandlers, TtsOptions } from "@/lib/speech/types";
import { clipKey, findClip, fnv1a, lineLang, normalizeSpoken, type VoiceManifest } from "@/lib/voice/recorded";
import { catalog, demoLines, hearLines, lessonLines } from "@/lib/voice/catalog";
import {
  DEFAULTS, clipFile, describePlan, encodeMp3, estimateSeconds, fakePcm, geminiSynth, parseArgs, pcmFromBase64,
  plan, rateFromMime, retryDelayMs, run, stylePrompt, trimSilence, QuotaError, type Files,
} from "@/lib/voice/record";
import { getLesson } from "@/lib/lessons/loader";
import { getTranslation } from "@/lib/lessons/translations";
import { sectionTextEn, questionStepText } from "@/lib/learning/stepSpeech";
import { sectionTextLocal } from "@/lib/learning/explainLang";

const flush = () => new Promise((r) => setTimeout(r, 0));

class FakeBrowser implements TtsEngine {
  readonly name = "fake-browser";
  said: string[] = [];
  pending: TtsHandlers[] = [];
  speaking = false;
  isSupported() { return true; }
  speak(text: string, _o?: TtsOptions, h?: TtsHandlers) { this.said.push(text); this.pending.push(h ?? {}); this.speaking = true; }
  end() { this.speaking = false; this.pending.shift()?.onEnd?.(); }
  cancel() { this.speaking = false; const p = this.pending; this.pending = []; p.forEach((h) => h.onEnd?.()); }
  isSpeaking() { return this.speaking; }
}

class FakeAudio implements AudioLike {
  static made: FakeAudio[] = [];
  volume = 1; playbackRate = 1; onended: (() => void) | null = null; onerror: (() => void) | null = null; paused = false;
  constructor(public src: string, private fail = false) { FakeAudio.made.push(this); }
  play() { this.paused = false; return this.fail ? Promise.reject(new Error("NotAllowedError")) : Promise.resolve(); }
  pause() { this.paused = true; }
}

const manifestFor = (...lines: string[]): VoiceManifest => ({
  version: 1, model: "m", generated: "", bytes: 1,
  clips: Object.fromEntries(lines.map((t) => [clipKey(t), { f: `${clipKey(t)}.mp3`, ms: 1000 }])),
});

function engine(m: VoiceManifest | null, opts: { fail?: boolean; enabled?: () => boolean } = {}) {
  FakeAudio.made = [];
  const b = new FakeBrowser();
  const e = new RecordedTtsEngine(b, {
    loadManifest: async () => m,
    makeAudio: (u) => new FakeAudio(u, opts.fail),
    enabled: opts.enabled,
    tickMs: 5,
  });
  return { b, e };
}

describe("clip keys", () => {
  it("depend on the words and the script, not on spacing", () => {
    expect(clipKey("Hello  there.")).toBe(clipKey(" Hello there. "));
    expect(clipKey("Hello there.")).not.toBe(clipKey("Hello there!"));
    expect(clipKey("સાચું!")).toMatch(/^gu-[0-9a-f]{8}$/);
    expect(clipKey("सही!")).toMatch(/^hi-/);
    expect(lineLang("ढलान (slope) 2")).toBe("hi");
    expect(normalizeSpoken("it\u2019s")).toBe("it's");
    expect(fnv1a("a")).toBe("e40c292c");
  });
  it("find a clip only for the exact line", () => {
    const m = manifestFor("Quick check. What is 2 plus 2?");
    expect(findClip("Quick check.  What is 2 plus 2?", m)?.url).toMatch(/^\/audio\/voice\/en-/);
    expect(findClip("Quick check. What is 2 plus 3?", m)).toBeUndefined();
    expect(findClip("anything", null)).toBeUndefined();
  });
});

describe("recorded voice engine", () => {
  it("is exactly the browser voice when there are no clips", async () => {
    const { b, e } = engine(null);
    await e.available();
    e.speak("one");
    e.speak("two", { queue: true });
    expect(b.said).toEqual(["one", "two"]);
    expect(FakeAudio.made).toHaveLength(0);
  });

  it("plays a recorded line and speaks the rest with the browser voice, in order", async () => {
    const { b, e } = engine(manifestFor("Recorded line."));
    const ends: string[] = [];
    e.speak("Recorded line.", { rate: 1.3, volume: 0.5 }, { onEnd: () => ends.push("a") });
    e.speak("Not recorded.", { queue: true }, { onEnd: () => ends.push("b") });
    await flush();
    expect(FakeAudio.made).toHaveLength(1);
    expect(FakeAudio.made[0]).toMatchObject({ playbackRate: 1.3, volume: 0.5 });
    expect(b.said).toEqual([]);
    FakeAudio.made[0].onended?.();
    await flush();
    expect(b.said).toEqual(["Not recorded."]);
    b.end();
    expect(ends).toEqual(["a", "b"]);
    expect(e.played).toBe(1);
  });

  it("falls back to the browser voice when a clip cannot play", async () => {
    const { b, e } = engine(manifestFor("Recorded line."), { fail: true });
    const end = vi.fn();
    e.speak("Recorded line.", {}, { onEnd: end });
    await flush();
    await flush();
    expect(b.said).toEqual(["Recorded line."]);
    b.end();
    expect(end).toHaveBeenCalledOnce();
  });

  it("stops everything on cancel, and a new line replaces the old one", async () => {
    const { b, e } = engine(manifestFor("Recorded line."));
    const ended = vi.fn();
    e.speak("Recorded line.", {}, { onEnd: ended });
    e.speak("queued", { queue: true }, { onEnd: ended });
    await flush();
    e.speak("New line.");
    expect(FakeAudio.made[0].paused).toBe(true);
    expect(ended).toHaveBeenCalledTimes(2);
    await flush();
    expect(b.said).toEqual(["New line."]);
  });

  it("pauses and resumes a clip", async () => {
    const { e } = engine(manifestFor("Recorded line."));
    e.speak("Recorded line.");
    await flush();
    e.pause();
    expect(FakeAudio.made[0].paused).toBe(true);
    expect(e.isPaused()).toBe(true);
    e.resume();
    expect(FakeAudio.made[0].paused).toBe(false);
  });

  it("uses only the browser voice when the student switches it off", async () => {
    let on = false;
    const { b, e } = engine(manifestFor("Recorded line."), { enabled: () => on });
    await e.available();
    e.speak("Recorded line.");
    expect(b.said).toEqual(["Recorded line."]);
    on = true;
    e.speak("Recorded line.");
    await flush();
    expect(FakeAudio.made).toHaveLength(1);
  });

  it("moves on when the browser never reports the end of a line", async () => {
    const { b, e } = engine(manifestFor("x"));
    const end = vi.fn();
    e.speak("silent bug", {}, { onEnd: end });
    await flush();
    b.speaking = false;
    await new Promise((r) => setTimeout(r, 30));
    expect(end).toHaveBeenCalledOnce();
  });
});

describe("what gets recorded", () => {
  const lesson = getLesson("math-linear-two-variables")!;
  it("uses the exact lines the lesson page speaks", () => {
    const keys = new Set(lessonLines(lesson.id).map((l) => l.key));
    expect(keys.has(clipKey(sectionTextEn(lesson, 0)))).toBe(true);
    expect(keys.has(clipKey(sectionTextLocal(lesson, 4, getTranslation(lesson.id, "gu-IN")!)))).toBe(true);
    const q = lesson.quiz[2];
    expect(keys.has(clipKey(questionStepText("quiz", q, 3, lesson.quiz.length, getTranslation(lesson.id, "gu-IN"))))).toBe(true);
    expect(keys.has(clipKey(questionStepText("practice", lesson.practice[0], 1, lesson.practice.length)))).toBe(true);
  });
  it("covers the demo with three speakers and the home sample", () => {
    const d = demoLines();
    expect(new Set(d.map((l) => l.speaker))).toEqual(new Set(["asha", "vaani", "guide"]));
    expect(d.some((l) => l.lang === "gu")).toBe(true);
    expect(hearLines()).toHaveLength(4);
  });
  it("fits the default set well inside the 25 MB budget, with no duplicates", () => {
    const c = catalog();
    expect(new Set(c.map((l) => l.key)).size).toBe(c.length);
    const seconds = c.reduce((s, l) => s + estimateSeconds(l), 0);
    expect((seconds * 32000) / 8).toBeLessThan(15 * 1024 * 1024);
    expect(() => catalog(["nope"])).toThrow(/unknown target/);
  });
});

describe("the recording script", () => {
  it("reads its options", () => {
    const o = parseArgs(["--dry-run", "--targets", "hear,demo", "--rpm", "10", "--voice", "Puck", "--budget-mb", "5"], { TTS_MODEL: "x-tts" });
    expect(o).toMatchObject({ dryRun: true, targets: ["hear", "demo"], rpm: 10, model: "x-tts", budgetBytes: 5 * 1024 * 1024 });
    expect(o.voices.vaani).toBe("Puck");
    expect(() => parseArgs(["--rpm", "0"])).toThrow();
    expect(() => parseArgs(["--what"])).toThrow(/unknown option/);
  });

  it("asks for the right language and speaker", () => {
    const [en, gu] = [hearLines()[0], hearLines()[2]];
    expect(stylePrompt(en)).toMatch(/Indian English.*teacher.*: Hello, I am VaaNi/);
    expect(stylePrompt(gu)).toMatch(/Gujarati/);
    expect(stylePrompt({ ...en, speaker: "asha" })).toMatch(/student/);
  });

  it("turns Gemini audio into a trimmed MP3", () => {
    expect(rateFromMime("audio/L16;codec=pcm;rate=24000")).toBe(24000);
    expect(rateFromMime(undefined)).toBe(24000);
    const raw = Buffer.alloc(8);
    raw.writeInt16LE(1000, 0);
    raw.writeInt16LE(-2, 2);
    expect(Array.from(pcmFromBase64(raw.toString("base64")))).toEqual([1000, -2, 0, 0]);
    const pcm = new Int16Array(24000 * 2);
    pcm.set(fakePcm(hearLines()[0]).subarray(0, 24000), 12000);
    const t = trimSilence(pcm, 24000);
    expect(t.length).toBeLessThan(pcm.length);
    expect(t.length).toBeGreaterThanOrEqual(24000);
    const mp3 = encodeMp3(t, 24000, 32);
    expect(mp3.length).toBeGreaterThan(3000);
    expect(mp3.length).toBeLessThan(8000);
  });

  it("reads the wait time from a rate-limit reply", () => {
    expect(retryDelayMs('{"error":{"details":[{"retryDelay":"37s"}]}}')).toBe(37000);
    expect(retryDelayMs("{}")).toBeUndefined();
  });

  it("calls Gemini with the key in a header, waits when rate-limited, and stops at the daily quota", async () => {
    const audio = Buffer.alloc(4800).toString("base64");
    const calls: { url: string; init: RequestInit }[] = [];
    const replies = [
      new Response('{"error":{"details":[{"retryDelay":"2s"}]}}', { status: 429 }),
      new Response(JSON.stringify({ candidates: [{ content: { parts: [{ inlineData: { mimeType: "audio/L16;rate=24000", data: audio } }] } }] })),
      new Response('{"error":{"message":"Quota exceeded for GenerateRequestsPerDay"}}', { status: 429 }),
    ];
    const fetcher = (async (url: string, init: RequestInit) => {
      calls.push({ url, init });
      return replies.shift()!;
    }) as unknown as typeof fetch;
    const slept: number[] = [];
    const synth = geminiSynth("secret-key", "m-tts", { fetch: fetcher, sleep: async (ms) => void slept.push(ms), log: () => {} });
    const l = hearLines()[0];
    const r = await synth(l, "Kore");
    expect(r.pcm.length).toBe(2400);
    expect(slept).toEqual([2000]);
    expect(calls[0].url).toContain("/models/m-tts:generateContent");
    expect(calls[0].url).not.toContain("secret-key");
    expect((calls[0].init.headers as Record<string, string>)["x-goog-api-key"]).toBe("secret-key");
    const body = JSON.parse(String(calls[0].init.body));
    expect(body.generationConfig.responseModalities).toEqual(["AUDIO"]);
    expect(body.generationConfig.speechConfig.voiceConfig.prebuiltVoiceConfig.voiceName).toBe("Kore");
    await expect(synth(l, "Kore")).rejects.toBeInstanceOf(QuotaError);
  });

  function memFiles() {
    const store = new Map<string, string | Uint8Array>();
    const files: Files = {
      exists: (p) => store.has(p),
      read: (p) => store.get(p) as string | undefined,
      write: (p, d) => void store.set(p, d),
      remove: (p) => void store.delete(p),
      size: (p) => (store.get(p) as Uint8Array | string).length,
      mkdir: () => {},
    };
    return { store, files };
  }
  // 0.2 s of tone per line keeps the MP3 encoding quick.
  const short = (l: Parameters<typeof fakePcm>[0]) => fakePcm(l).subarray(0, 4800);
  const deps = (files: Files, synth = async (l: Parameters<typeof fakePcm>[0]) => ({ pcm: short(l), rate: 24000 })) => ({
    synth, files, log: () => {}, sleep: async () => {}, now: () => new Date("2026-12-01T00:00:00Z"),
  });

  it("records, carries on where it stopped, and keeps to the budget", async () => {
    const { store, files } = memFiles();
    const lines = hearLines();
    const o = { ...DEFAULTS, out: "v", fake: true };
    let n = 0;
    const flaky = async (l: Parameters<typeof fakePcm>[0]) => {
      if (++n === 3) throw new QuotaError("today's free quota is used up");
      return { pcm: short(l), rate: 24000 };
    };
    const first = await run(lines, o, deps(files, flaky));
    expect(first).toMatchObject({ recorded: 2, stopped: "today's free quota is used up" });
    const m1 = JSON.parse(store.get("v/manifest.json") as string) as VoiceManifest;
    expect(Object.keys(m1.clips)).toHaveLength(2);
    const second = await run(lines, o, deps(files));
    expect(second.recorded).toBe(2);
    const m2 = JSON.parse(store.get("v/manifest.json") as string) as VoiceManifest;
    expect(Object.keys(m2.clips)).toHaveLength(4);
    expect(m2.bytes).toBeGreaterThan(0);
    expect(store.has(`v/${m2.clips[lines[0].key].f}`)).toBe(true);
    // Nothing left to do.
    expect((await run(lines, o, deps(files))).recorded).toBe(0);
    // A new voice re-records and replaces the old files.
    const o2 = { ...o, voices: { ...o.voices, vaani: "Puck" } };
    expect(plan(lines, m2, o2, files).todo).toHaveLength(4);
    await run(lines, o2, deps(files));
    const m3 = JSON.parse(store.get("v/manifest.json") as string) as VoiceManifest;
    expect(m3.clips[lines[0].key].f).toBe(clipFile(lines[0], "Puck", o.model));
    expect(store.has(`v/${m2.clips[lines[0].key].f}`)).toBe(false);
    // Budget: stop before the clips grow past it.
    const small = memFiles();
    const one = m3.bytes / 4;
    const r = await run(lines, { ...o, budgetBytes: Math.round(one * 2.5) }, deps(small.files));
    expect(r).toMatchObject({ stopped: "budget", recorded: 2 });
    expect(r.bytes).toBeLessThanOrEqual(one * 2.5);
  });

  it("changes nothing on a dry run, and explains the plan", async () => {
    const { store, files } = memFiles();
    const said: string[] = [];
    await run(catalog(), { ...DEFAULTS, dryRun: true }, { ...deps(files), log: (s) => said.push(s) });
    expect(store.size).toBe(0);
    expect(said.join("\n")).toMatch(/130 lines.*0 already recorded/);
    expect(said.join("\n")).toMatch(/MB at 32 kbps/);
    expect(describePlan(plan(hearLines(), { version: 1, model: "", generated: "", bytes: 0, clips: { "en-old": { f: "x", ms: 1 } } }, DEFAULTS, files), DEFAULTS).join(" ")).toMatch(/1 old clips/);
  });
});

describe("recorded lines inside longer lines", () => {
  const rec = "Section 2. Meeting the axes. A line crosses the x axis where y is 0.";
  it("finds the recorded part and leaves the new words to the browser voice", async () => {
    const { planClips } = await import("@/lib/voice/plan");
    const m = manifestFor(rec, "Say next to continue.");
    expect(planClips(rec, m)).toHaveLength(1);
    const parts = planClips(`Correct! Well done. ${rec}`, m);
    expect(parts.map((p) => [p.text, !!p.clip])).toEqual([["Correct! Well done.", false], [rec, true]]);
    const both = planClips(`Back to the question. ${rec} Say next to continue.`, m);
    expect(both.map((p) => !!p.clip)).toEqual([false, true, true]);
    // A decimal point is not a sentence end; nothing recorded means one browser part.
    expect(planClips("It is 12.5 cm. Try again.", m)).toEqual([{ text: "It is 12.5 cm. Try again." }]);
    expect(planClips(`Correct! ${rec}`, null)).toHaveLength(1);
    // Hindi sentence ends (danda) count too.
    const hi = "दूसरा भाग। रेखा x अक्ष को वहाँ काटती है जहाँ y शून्य है।";
    expect(planClips(`सही! ${hi}`, manifestFor(hi)).map((p) => !!p.clip)).toEqual([false, true]);
  });

  it("plays the pieces in order and reports the end once", async () => {
    const { b, e } = engine(manifestFor(rec));
    const ends: string[] = [];
    e.speak(`Correct! ${rec}`, { rate: 1.2 }, { onEnd: () => ends.push("end") });
    await flush();
    expect(b.said).toEqual(["Correct!"]);
    expect(FakeAudio.made).toHaveLength(0);
    b.end();
    await flush();
    expect(FakeAudio.made).toHaveLength(1);
    expect(FakeAudio.made[0].playbackRate).toBe(1.2);
    expect(ends).toEqual([]);
    FakeAudio.made[0].onended?.();
    await flush();
    expect(ends).toEqual(["end"]);
    expect(e.played).toBe(1);
  });

  it("drops the rest of a split line when a new line replaces it", async () => {
    const { b, e } = engine(manifestFor(rec));
    e.speak(`Correct! ${rec}`);
    await flush();
    e.speak("Something new.");
    await flush();
    expect(b.said.at(-1)).toBe("Something new.");
    b.end();
    await flush();
    expect(FakeAudio.made).toHaveLength(0);
  });
});
