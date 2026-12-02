// Finding recorded lines inside longer spoken lines. Used only by the
// recorded-voice player, which loads only when the site has recordings.

import { findClip, type Clip, type VoiceManifest } from "./recorded";

/** One piece of a line: a recorded clip, or words for the browser voice. */
export interface LinePart {
  text: string;
  clip?: Clip & { url: string };
}

// Sentence ends: . ! ? or the Hindi danda, then optional closing quotes or
// brackets, then a space. "12.5" has no space after the point, so it stays whole.
const SENTENCE_END = /[.!?\u0964]["')\]]*\s+/g;

/**
 * Lines are often built from a recorded line plus a few new words, such as
 * "Correct! " before the next section or "Back to the question. " before a
 * prompt. This splits a line at sentence ends and finds the longest recorded
 * runs of sentences, so the recorded part still plays in the natural voice.
 * Returns a single browser part when nothing in the line was recorded.
 */
export function planClips(text: string, m: VoiceManifest | null): LinePart[] {
  const whole = findClip(text, m);
  if (whole) return [{ text, clip: whole }];
  if (!m || !Object.keys(m.clips).length) return [{ text }];
  const cuts = [0];
  SENTENCE_END.lastIndex = 0;
  let r: RegExpExecArray | null;
  while ((r = SENTENCE_END.exec(text))) if (r.index + r[0].length < text.length) cuts.push(r.index + r[0].length);
  cuts.push(text.length);
  if (cuts.length <= 2) return [{ text }];
  const parts: LinePart[] = [];
  let plain = "";
  let i = 0;
  while (i < cuts.length - 1) {
    let hit: { j: number; clip: Clip & { url: string } } | null = null;
    for (let j = cuts.length - 1; j > i; j--) {
      const piece = text.slice(cuts[i], cuts[j]);
      const clip = piece.trim() ? findClip(piece, m) : undefined;
      if (clip) {
        hit = { j, clip };
        break;
      }
    }
    if (hit) {
      if (plain.trim()) parts.push({ text: plain.trim() });
      plain = "";
      parts.push({ text: text.slice(cuts[i], cuts[hit.j]).trim(), clip: hit.clip });
      i = hit.j;
    } else {
      plain += text.slice(cuts[i], cuts[i + 1]);
      i++;
    }
  }
  if (plain.trim()) parts.push({ text: plain.trim() });
  return parts.some((x) => x.clip) ? parts : [{ text }];
}
