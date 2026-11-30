// Normalises spoken (speech-to-text) or typed answers so they can be graded
// deterministically. Speech recognisers return "twenty five", "three
// quarters", "zero point two five" or "4 is to 7" — all of which must match
// the authored answers "25", "3/4", "0.25" and "4:7".

const UNITS: Record<string, number> = {
  zero: 0, one: 1, two: 2, three: 3, four: 4, five: 5, six: 6, seven: 7, eight: 8, nine: 9,
  ten: 10, eleven: 11, twelve: 12, thirteen: 13, fourteen: 14, fifteen: 15, sixteen: 16,
  seventeen: 17, eighteen: 18, nineteen: 19,
};
const TENS: Record<string, number> = {
  twenty: 20, thirty: 30, forty: 40, fourty: 40, fifty: 50, sixty: 60, seventy: 70, eighty: 80, ninety: 90,
};
const SCALES: Record<string, number> = {
  thousand: 1_000, lakh: 100_000, lakhs: 100_000, crore: 10_000_000, crores: 10_000_000,
};
const DIGITS: Record<string, string> = {
  zero: "0", oh: "0", one: "1", two: "2", three: "3", four: "4", five: "5", six: "6", seven: "7", eight: "8", nine: "9",
};
/** Denominator words: "three quarters" -> 3/4, "a fifth" -> 1/5. */
const ORDINALS: Record<string, number> = {
  half: 2, halves: 2, third: 3, thirds: 3, quarter: 4, quarters: 4, fourth: 4, fourths: 4,
  fifth: 5, fifths: 5, sixth: 6, sixths: 6, seventh: 7, sevenths: 7, eighth: 8, eighths: 8,
  ninth: 9, ninths: 9, tenth: 10, tenths: 10, hundredth: 100, hundredths: 100,
};
const YES = new Set(["yes", "yeah", "yep", "yup", "haan", "han", "haa", "ha", "ji"]);
const NO = new Set(["no", "nope", "nah", "nahi", "nahin", "naa"]);

const isNumWord = (w: string) => w in UNITS || w in TENS || w === "hundred" || w in SCALES;

/** "two thousand three hundred and five" -> "2305"; "zero point two five" -> "0.25". */
export function wordsToDigits(text: string): string {
  const t = text.split(/\s+/).filter(Boolean);
  const out: string[] = [];
  let i = 0;
  while (i < t.length) {
    const w = t[i];
    const startsNumber =
      isNumWord(w) ||
      (w === "a" && (t[i + 1] === "hundred" || t[i + 1] in SCALES)) ||
      (w === "point" && t[i + 1] in DIGITS);
    if (!startsNumber) {
      out.push(w);
      i++;
      continue;
    }
    let total = 0;
    let current = 0;
    let any = false;
    while (i < t.length) {
      const x = t[i];
      if (x === "a" && (t[i + 1] === "hundred" || t[i + 1] in SCALES)) {
        current = current || 1;
        i++;
        continue;
      }
      if (x in UNITS) current += UNITS[x];
      else if (x in TENS) current += TENS[x];
      else if (x === "hundred") current = (current || 1) * 100;
      else if (x in SCALES) {
        total += (current || 1) * SCALES[x];
        current = 0;
      } else if (
        x === "and" &&
        any &&
        (t[i - 1] === "hundred" || t[i - 1] in SCALES) &&
        i + 1 < t.length &&
        isNumWord(t[i + 1])
      ) {
        /* "one hundred and five" (but "four and two" stays two numbers) */
      } else break;
      any = true;
      i++;
    }
    let num = any ? String(total + current) : "0";
    if (t[i] === "point" && t[i + 1] in DIGITS) {
      i++;
      let dec = "";
      while (i < t.length && t[i] in DIGITS) dec += DIGITS[t[i++]];
      num += "." + dec;
    }
    out.push(num);
  }
  return out.join(" ");
}

function fractionWords(text: string): string {
  const t = text.split(" ").filter(Boolean);
  const out: string[] = [];
  for (let i = 0; i < t.length; i++) {
    const w = t[i];
    const prev = out[out.length - 1];
    if (w in ORDINALS && prev !== undefined && /^\d+$/.test(prev)) {
      out[out.length - 1] = `${prev}/${ORDINALS[w]}`;
    } else if (w in ORDINALS && prev === "a") {
      out[out.length - 1] = `1/${ORDINALS[w]}`;
    } else if (w === "half" || w === "quarter") {
      out.push(`1/${ORDINALS[w]}`);
    } else out.push(w);
  }
  return out.join(" ");
}

/** Canonical form used for comparing answers. */
export function normalizeAnswer(text: string): string {
  let s = ` ${text.toLowerCase()} `;
  s = s.replace(/₹/g, " rupees ").replace(/%/g, " percent ");
  s = s.replace(/(\d),(?=\d{3}\b)/g, "$1"); // 1,200 -> 1200
  s = s.replace(/(\d)\s*([:/])\s*(\d)/g, "$1$2$3");
  s = s.replace(/[^a-z0-9.:/\s]/g, " ");
  s = s.replace(/(?<!\d)[.:/]|[.:/](?!\d)/g, " "); // keep . : / only inside numbers
  s = s.replace(/\s+/g, " ").trim();
  s = wordsToDigits(s);
  s = fractionWords(s);
  s = s.replace(/(\d+(?:\.\d+)?) (?:by|over) (\d+(?:\.\d+)?)/g, "$1/$2");
  s = s.replace(/(\d+(?:\.\d+)?) (?:is to|to|colon|ratio) (\d+(?:\.\d+)?)/g, "$1:$2");
  s = s
    .split(" ")
    .map((w) => (YES.has(w) ? "yes" : NO.has(w) ? "no" : w))
    .join(" ");
  return s.trim();
}

const NUMBER_TOKEN = /-?\d+(?:\.\d+)?(?:\/\d+(?:\.\d+)?)?/g;

/** All numeric values in an (already normalised or raw) answer. Fractions become decimals. */
export function extractNumbers(text: string): number[] {
  const s = normalizeAnswer(text);
  return (s.match(NUMBER_TOKEN) ?? [])
    .map((tok) => {
      const [a, b] = tok.split("/");
      if (b === undefined) return parseFloat(a);
      const den = parseFloat(b);
      return den === 0 ? NaN : parseFloat(a) / den;
    })
    .filter((n) => Number.isFinite(n));
}

/**
 * The value a student most likely means: the LAST number they said.
 * ("500 minus 100 is 400" -> 400; "I think 25 percent" -> 25.)
 */
export function lastNumber(text: string): number | null {
  const all = extractNumbers(text);
  return all.length ? all[all.length - 1] : null;
}
