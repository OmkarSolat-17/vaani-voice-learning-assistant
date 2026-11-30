// Splits streamed LLM text into complete sentences for low-latency TTS.
//
// A sentence ends at . ! or ? followed by whitespace (or a newline). Decimal
// points ("12.5"), abbreviations followed directly by a digit, and a trailing
// terminator with nothing after it yet (the stream may continue: "12." -> "5")
// are NOT treated as boundaries.

export interface SentenceSplit {
  sentences: string[];
  rest: string;
}

const BOUNDARY = /([.!?])(["')\]]*)(\s+)/g;

export function takeSentences(buffer: string): SentenceSplit {
  const sentences: string[] = [];
  let start = 0;
  BOUNDARY.lastIndex = 0;
  let m: RegExpExecArray | null;
  while ((m = BOUNDARY.exec(buffer)) !== null) {
    const end = m.index + m[1].length + m[2].length;
    const before = buffer[m.index - 1] ?? "";
    const after = buffer[m.index + m[0].length] ?? "";
    // "Rs. 50" / "approx. 3" — a period after a short word followed by a digit
    // is almost always an abbreviation, not the end of a sentence.
    if (m[1] === "." && /\d/.test(after) && /[a-z]/i.test(before)) {
      const word = buffer.slice(0, m.index).split(/\s/).pop() ?? "";
      if (word.length <= 6) continue;
    }
    const s = buffer.slice(start, end).trim();
    if (s) sentences.push(s);
    start = m.index + m[0].length;
  }
  // Newlines also end a spoken chunk (lists, short lines).
  const rest = buffer.slice(start);
  const nl = rest.lastIndexOf("\n");
  if (nl > 0) {
    rest
      .slice(0, nl)
      .split("\n")
      .map((x) => x.trim())
      .filter(Boolean)
      .forEach((x) => sentences.push(x));
    return { sentences, rest: rest.slice(nl + 1) };
  }
  return { sentences, rest };
}
