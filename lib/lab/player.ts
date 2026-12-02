// Renders Sound descriptions with Web Audio (stereo panning, no files, works
// offline). Silently does nothing where Web Audio is missing.

import type { Sound } from "./sonify";

let ctx: AudioContext | null = null;
let live: AudioScheduledSourceNode[] = [];

function getCtx(): AudioContext | null {
  if (typeof window === "undefined") return null;
  const AC =
    window.AudioContext ?? (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
  if (!AC) return null;
  if (!ctx) ctx = new AC();
  if (ctx.state === "suspended") void ctx.resume();
  return ctx;
}

export function stopSounds(): void {
  for (const n of live) {
    try {
      n.stop();
    } catch {
      /* already stopped */
    }
  }
  live = [];
}

export function playSounds(sounds: Sound[], volume = 1): void {
  const ac = getCtx();
  if (!ac) return;
  stopSounds();
  const t0 = ac.currentTime + 0.03;
  for (const s of sounds) {
    const start = t0 + s.at / 1000;
    const end = start + s.dur / 1000;
    const osc = ac.createOscillator();
    const gain = ac.createGain();
    osc.type = s.wave ?? (s.kind === "click" ? "square" : s.kind === "chime" ? "triangle" : "sine");
    osc.frequency.setValueAtTime(s.freq, start);
    if (s.kind === "sweep" && s.freq2) osc.frequency.exponentialRampToValueAtTime(s.freq2, end);
    const peak = Math.max(0.0001, s.gain * volume);
    gain.gain.setValueAtTime(0.0001, start);
    gain.gain.exponentialRampToValueAtTime(peak, start + Math.min(0.015, s.dur / 4000));
    gain.gain.setValueAtTime(peak, Math.max(start + 0.016, end - 0.03));
    gain.gain.exponentialRampToValueAtTime(0.0001, end);
    let out: AudioNode = gain;
    if (typeof ac.createStereoPanner === "function") {
      const pan = ac.createStereoPanner();
      pan.pan.setValueAtTime(s.pan, start);
      gain.connect(pan);
      out = pan;
    }
    osc.connect(gain);
    out.connect(ac.destination);
    osc.start(start);
    osc.stop(end + 0.02);
    live.push(osc);
  }
}
