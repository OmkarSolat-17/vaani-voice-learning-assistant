// Normalises spoken (speech-to-text) or typed answers so they can be graded
// deterministically. Speech recognisers return "twenty five", "three
// quarters", "zero point two five" or "4 is to 7" — all of which must match
// the authored answers "25", "3/4", "0.25" and "4:7".

import { indicToLatin } from "@/lib/i18n/indic";

const UNITS: Record<string, number> = {
  zero: 0, nought: 0, naught: 0, one: 1, two: 2, three: 3, four: 4, five: 5, six: 6, seven: 7, eight: 8, nine: 9,
  ten: 10, eleven: 11, twelve: 12, thirteen: 13, fourteen: 14, fifteen: 15, sixteen: 16,
  seventeen: 17, eighteen: 18, nineteen: 19,
};
const TENS: Record<string, number> = {
  twenty: 20, thirty: 30, forty: 40, fourty: 40, fifty: 50, sixty: 60, seventy: 70, eighty: 80, ninety: 90,
};
const SCALES: Record<string, number> = {
  thousand: 1_000, thousands: 1_000, lakh: 100_000, lakhs: 100_000, lac: 100_000, lacs: 100_000,
  crore: 10_000_000, crores: 10_000_000, million: 1_000_000, millions: 1_000_000, billion: 1_000_000_000,
};
const DIGITS: Record<string, string> = {
  zero: "0", nought: "0", naught: "0", oh: "0", one: "1", two: "2", three: "3", four: "4", five: "5", six: "6", seven: "7", eight: "8", nine: "9",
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
const DIGIT_TOKEN = /^\d+(?:\.\d+)?$/;
const isScale = (w: string | undefined) => w !== undefined && (w === "hundred" || w in SCALES);

/**
 * "two thousand three hundred and five" -> "2305"; "zero point two five" -> "0.25".
 * Indian system: "two lakh fifty thousand", "2 lakh 50 thousand" and "1.5 lakh" all
 * become "250000" / "150000" (digits before a scale word join the number).
 */
export function wordsToDigits(text: string): string {
  const t = text.split(/\s+/).filter(Boolean);
  const out: string[] = [];
  let i = 0;
  while (i < t.length) {
    const w = t[i];
    const startsNumber =
      isNumWord(w) ||
      (DIGIT_TOKEN.test(w) && isScale(t[i + 1])) ||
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
      if (DIGIT_TOKEN.test(x) && isScale(t[i + 1])) current += Number(x);
      else if (DIGIT_TOKEN.test(x) && total > 0 && current === 0 && Number(x) < 1000 && any) {
        /* "2 lakh 500" -> 200500 */
        current += Number(x);
        any = true;
        i++;
        break;
      } else if (x in UNITS) current += UNITS[x];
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
    let num = any ? String(Math.round((total + current) * 1e6) / 1e6) : "0";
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

/**
 * Decimals said with digits: "0 point 25", "zero point 25" (the recogniser
 * mixes words and digits), "0 point 2 5" and a bare "point 25" -> "0.25".
 */
export function pointDigits(text: string): string {
  const t = text.split(" ").filter(Boolean);
  const out: string[] = [];
  for (let i = 0; i < t.length; i++) {
    if (t[i] === "point" && /^\d+$/.test(t[i + 1] ?? "")) {
      const prev = out[out.length - 1];
      const whole = prev !== undefined && /^\d+$/.test(prev) ? out.pop()! : "0";
      let dec = t[++i];
      if (dec.length === 1) while (/^\d$/.test(t[i + 1] ?? "")) dec += t[++i];
      out.push(`${whole}.${dec}`);
    } else out.push(t[i]);
  }
  return out.join(" ");
}

/**
 * "minus 3", "negative 3" -> "-3", but only when no number comes just before
 * ("500 minus 100 is 400" keeps its subtraction).
 */
export function negatives(text: string): string {
  const t = text.split(" ").filter(Boolean);
  const out: string[] = [];
  for (let i = 0; i < t.length; i++) {
    const prev = out[out.length - 1];
    if ((t[i] === "minus" || t[i] === "negative") && /^\d/.test(t[i + 1] ?? "") && !(prev !== undefined && /\d$/.test(prev))) {
      out.push(`-${t[++i]}`);
    } else out.push(t[i]);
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

/** Removes grouping commas: "1,200" and Indian "1,50,000" / "12,34,567" -> digits only. */
export function stripDigitCommas(s: string): string {
  return s.replace(/(\d),(?=\d{2,3}(?:[^\d]|$))/g, "$1");
}

/** 150000 -> "1,50,000" (Indian grouping: last 3 digits, then pairs). */
export function formatIndian(n: number): string {
  const neg = n < 0;
  const [int, dec] = String(Math.abs(n)).split(".");
  const last3 = int.slice(-3);
  const rest = int.slice(0, -3).replace(/\B(?=(\d{2})+(?!\d))/g, ",");
  return `${neg ? "-" : ""}${rest ? `${rest},` : ""}${last3}${dec ? `.${dec}` : ""}`;
}

/**
 * Spoken Indian number: 150000 -> "1 lakh 50 thousand", 12500000 -> "1 crore 25 lakh".
 * Numbers under one lakh (and non-integers) are returned as plain digits.
 */
export function indianWords(n: number): string {
  if (!Number.isInteger(n) || Math.abs(n) < 100_000) return String(n);
  const neg = n < 0;
  let x = Math.abs(n);
  const parts: string[] = [];
  for (const [size, word] of [
    [10_000_000, "crore"],
    [100_000, "lakh"],
    [1_000, "thousand"],
  ] as const) {
    const q = Math.floor(x / size);
    if (q) parts.push(`${size === 10_000_000 && q >= 100_000 ? indianWords(q) : q} ${word}`);
    x %= size;
  }
  if (x) parts.push(String(x));
  return `${neg ? "minus " : ""}${parts.join(" ")}`;
}

/** Canonical form used for comparing answers. */
export function normalizeAnswer(text: string): string {
  // Hindi / Gujarati: native digits, number words and phrases -> English forms.
  let s = ` ${indicToLatin(text).toLowerCase()} `;
  s = s.replace(/₹/g, " rupees ").replace(/%/g, " percent ");
  s = stripDigitCommas(s); // 1,200 -> 1200; Indian 1,50,000 -> 150000
  // A sign with no number before it is a negative number ("-3", "is −3"); "5 - 3" stays a sum.
  s = s.replace(/(^|[^\d\s])(\s*)[-−–](\s?)(?=\d)/g, "$1$2 negative ");
  s = s.replace(/(\d)\s*([:/])\s*(\d)/g, "$1$2$3");
  s = s.replace(/[^a-z0-9.:/\s-]/g, " ").replace(/-(?!\d)|(?<=\S)-/g, " ");
  s = s.replace(/(?<!\d)[.:/]|[.:/](?!\d)/g, " "); // keep . : / only inside numbers
  s = s.replace(/\s+/g, " ").trim();
  s = wordsToDigits(s);
  s = pointDigits(s);
  s = negatives(s);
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
