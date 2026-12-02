// npm run voice:record -- [options]
//
// Records the natural voice once, on your own computer, before deploying.
// Uses Gemini text-to-speech (free tier) with your key in GEMINI_API_KEY (or
// LLM_API_KEY, or in .env.local). The key is never printed or saved anywhere
// else. Clips go to public/audio/voice/ and are deployed with the site.
// See docs/VOICE.md.
//
//   --dry-run            show what would be recorded, how long and how big; record nothing
//   --targets a,b        hear, demo, lesson:<id>, lessons   (default: hear,demo,lesson:math-linear-two-variables)
//   --rpm 3              requests a minute (free tier is low)
//   --limit N            record at most N clips this run
//   --prune              remove clips no longer used
//   --voice Kore         VaaNi's voice; --asha-voice Leda; --guide-voice Charon
//   --model NAME         speech model (or TTS_MODEL)
//   --budget-mb 25       stop before the clips pass this size
//   --fake --out DIR     a tone instead of speech, to test the pipeline with no key (never deploy these)

import fs from "node:fs";
import path from "node:path";
import { catalog, DEFAULT_TARGETS } from "@/lib/voice/catalog";
import { DEFAULTS, fakePcm, geminiSynth, parseArgs, run, type Files, type Synth } from "@/lib/voice/record";

function keyFromEnv(): string | undefined {
  const fromEnv = process.env.GEMINI_API_KEY || process.env.LLM_API_KEY;
  if (fromEnv) return fromEnv;
  for (const f of [".env.local", ".env"]) {
    if (!fs.existsSync(f)) continue;
    const m = /^(?:GEMINI_API_KEY|LLM_API_KEY)\s*=\s*"?([^"\n]+)"?/m.exec(fs.readFileSync(f, "utf8"));
    if (m) return m[1].trim();
  }
  return undefined;
}

const files: Files = {
  exists: (p) => fs.existsSync(p),
  read: (p) => (fs.existsSync(p) ? fs.readFileSync(p, "utf8") : undefined),
  write: (p, d) => fs.writeFileSync(p, d),
  remove: (p) => fs.rmSync(p, { force: true }),
  size: (p) => fs.statSync(p).size,
  mkdir: (p) => fs.mkdirSync(p, { recursive: true }),
};

async function main() {
  let o;
  try {
    o = parseArgs(process.argv.slice(2).filter((a) => a !== "--"), process.env);
  } catch (e) {
    const help = (e as Error).message === "help";
    console.log(fs.readFileSync(new URL(import.meta.url), "utf8").split("\n").filter((l) => l.startsWith("//")).map((l) => l.slice(3)).join("\n"));
    if (!help) console.error(`\n${(e as Error).message}`);
    process.exit(help ? 0 : 1);
  }
  if (!o.targets.length) o.targets = DEFAULT_TARGETS;
  if (o.fake && o.out === DEFAULTS.out) {
    console.error("--fake makes tones, not speech: give a test folder with --out (never public/audio/voice).");
    process.exit(1);
  }
  const lines = catalog(o.targets);
  const sleep = (ms: number) => new Promise<void>((r) => setTimeout(r, ms));
  const log = (s: string) => console.log(s);
  let synth: Synth;
  if (o.fake) synth = async (l) => ({ pcm: fakePcm(l), rate: 24000 });
  else {
    const key = keyFromEnv();
    if (!key && !o.dryRun) {
      console.error("No key found. Set GEMINI_API_KEY for this command (see docs/VOICE.md). Nothing was recorded.");
      process.exit(1);
    }
    synth = geminiSynth(key ?? "", o.model, { fetch, sleep, log });
  }
  console.log(`Voice recording${o.dryRun ? " (dry run)" : o.fake ? " (fake tones)" : ""}: ${o.targets.join(", ")} -> ${path.normalize(o.out)}`);
  const r = await run(lines, o, { synth, files, log, sleep, now: () => new Date() });
  if (r.stopped && r.stopped !== "budget" && r.recorded === 0) process.exit(2);
}

void main();
