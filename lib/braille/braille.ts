// Braille take-home notes (pure, testable).
//
// English: uncontracted (Grade 1) Unified English Braille, the code most Indian
// schools for the blind teach first. Hindi and Gujarati: Bharati Braille, which
// uses the same cells for the same sounds across Indian scripts. Output is
// Unicode braille (for screens and braille displays) and BRF (North American
// ASCII braille, the file format embossers and braille note-takers read).
//
// Honest limit: these tables were written from the published codes, not
// checked by a braille transcriber. Contracted (Grade 2) English and Nemeth
// maths code are not produced.

const CELLS = " A1B'K2L@CIF/MSP\"E3H9O6R^DJG>NTQ,*5<-U8V.%[$+X!&;:4\\0Z7(_?W]#Y)=";

/** Unicode braille -> BRF (ASCII braille). Non-braille characters pass through. */
export function toBrf(unicode: string): string {
  return Array.from(unicode)
    .map((ch) => {
      const c = ch.codePointAt(0)!;
      if (c >= 0x2800 && c < 0x2840) return CELLS[c - 0x2800];
      return ch;
    })
    .join("");
}

/** Dots ("1345") -> one Unicode braille cell. */
const cell = (dots: string) => String.fromCodePoint(0x2800 + Array.from(dots).reduce((n, d) => n | (1 << (Number(d) - 1)), 0));
const cells = (...d: string[]) => d.map(cell).join("");

const LETTERS: Record<string, string> = {
  a: "1", b: "12", c: "14", d: "145", e: "15", f: "124", g: "1245", h: "125", i: "24", j: "245",
  k: "13", l: "123", m: "134", n: "1345", o: "135", p: "1234", q: "12345", r: "1235", s: "234", t: "2345",
  u: "136", v: "1236", w: "2456", x: "1346", y: "13456", z: "1356",
};
const DIGIT_LETTER = "jabcdefghi"; // 0..9
const NUM = cell("3456");
const CAP = cell("6");
const G1 = cell("56");

const PUNCT: Record<string, string> = {
  ",": cells("2"),
  ";": cells("23"),
  ":": cells("25"),
  ".": cells("256"),
  "!": cells("235"),
  "?": cells("236"),
  "'": cells("3"),
  "\u2019": cells("3"),
  "-": cells("36"),
  "(": cells("5", "126"),
  ")": cells("5", "345"),
  "/": cells("456", "34"),
  "+": cells("5", "235"),
  "=": cells("5", "2356"),
  "×": cells("5", "236"),
  "÷": cells("5", "34"),
  "%": cells("46", "356"),
  '"': cells("6", "2356"),
  "\u201c": cells("236"),
  "\u201d": cells("356"),
  "&": cells("4", "12346"),
  "*": cells("5", "35"),
  "#": cells("456", "1456"),
  "@": cells("4", "1"),
};

/** One line of English as uncontracted UEB (Unicode braille). */
export function uebGrade1(text: string): string {
  let out = "";
  let inNumber = false;
  const chars = Array.from(text.replace(/[–—]/g, "-").replace(/\u2212/g, "-"));
  for (let i = 0; i < chars.length; i++) {
    const ch = chars[i];
    const low = ch.toLowerCase();
    if (/\d/.test(ch)) {
      if (!inNumber) out += NUM;
      out += cell(LETTERS[DIGIT_LETTER[Number(ch)]]);
      inNumber = true;
      continue;
    }
    // decimal point and digit-group comma stay inside the number
    if (inNumber && (ch === "." || ch === ",") && /\d/.test(chars[i + 1] ?? "")) {
      out += ch === "." ? cell("256") : cell("2");
      continue;
    }
    if (LETTERS[low]) {
      // after a number, a-j would read as digits: the grade 1 indicator stops that
      if (inNumber && "abcdefghij".includes(low)) out += G1;
      inNumber = false;
      if (ch !== low) out += CAP;
      out += cell(LETTERS[low]);
      continue;
    }
    inNumber = false;
    if (ch === " " || ch === "\n") out += ch;
    else if (PUNCT[ch]) out += PUNCT[ch];
    // anything else (emoji, symbols) is dropped rather than guessed
  }
  return out;
}

// ---- Bharati Braille (Hindi, Gujarati) ----------------------------------------------

// Devanagari code points -> dots. Gujarati letters sit 0x180 above Devanagari
// with the same order, so one table serves both scripts.
const BHARATI: Record<number, string> = {
  0x0905: "1", 0x0906: "345", 0x0907: "24", 0x0908: "35", 0x0909: "136", 0x090a: "1256",
  0x090b: "5 1235", 0x090f: "15", 0x0910: "34", 0x0913: "135", 0x0914: "246", 0x090d: "15", 0x0911: "135",
  0x0915: "13", 0x0916: "46", 0x0917: "1245", 0x0918: "126", 0x0919: "346",
  0x091a: "14", 0x091b: "16", 0x091c: "245", 0x091d: "356", 0x091e: "25",
  0x091f: "23456", 0x0920: "2456", 0x0921: "1246", 0x0922: "123456", 0x0923: "3456",
  0x0924: "2345", 0x0925: "1456", 0x0926: "145", 0x0927: "2346", 0x0928: "1345",
  0x092a: "1234", 0x092b: "235", 0x092c: "12", 0x092d: "45", 0x092e: "134",
  0x092f: "13456", 0x0930: "1235", 0x0932: "123", 0x0933: "456", 0x0935: "1236",
  0x0936: "146", 0x0937: "12346", 0x0938: "234", 0x0939: "125",
  // vowel signs
  0x093e: "345", 0x093f: "24", 0x0940: "35", 0x0941: "136", 0x0942: "1256", 0x0943: "5 1235",
  0x0947: "15", 0x0948: "34", 0x094b: "135", 0x094c: "246", 0x0945: "15", 0x0949: "135",
  // signs
  0x0902: "56", 0x0903: "6", 0x0901: "3", 0x094d: "4", 0x093c: "5", 0x0964: "256", 0x0965: "256 256",
};

function bharatiDots(cp: number): string | null {
  if (cp >= 0x0a80 && cp <= 0x0aff) cp -= 0x180; // Gujarati -> Devanagari position
  return BHARATI[cp] ?? null;
}

/** Hindi or Gujarati text as Bharati Braille; Latin words and numbers use UEB. */
export function bharati(text: string): string {
  let out = "";
  let inNumber = false;
  for (const ch of Array.from(text)) {
    const cp = ch.codePointAt(0)!;
    // Devanagari and Gujarati digits
    const dev = cp >= 0x0966 && cp <= 0x096f ? cp - 0x0966 : cp >= 0x0ae6 && cp <= 0x0aef ? cp - 0x0ae6 : /\d/.test(ch) ? Number(ch) : -1;
    if (dev >= 0) {
      if (!inNumber) out += NUM;
      out += cell(LETTERS[DIGIT_LETTER[dev]]);
      inNumber = true;
      continue;
    }
    const d = bharatiDots(cp);
    if (d) {
      inNumber = false;
      out += d.split(" ").map(cell).join("");
      continue;
    }
    inNumber = false;
    if (ch === " " || ch === "\n") out += ch;
    else out += uebGrade1(ch);
  }
  return out;
}

// ---- pages --------------------------------------------------------------------------

export const CELLS_PER_LINE = 40;
export const LINES_PER_PAGE = 25;

/** Word-wraps braille lines to 40 cells and splits into 25-line pages. */
export function paginate(paragraphs: string[], width = CELLS_PER_LINE, height = LINES_PER_PAGE): string[][] {
  const lines: string[] = [];
  for (const p of paragraphs) {
    if (!p.trim()) {
      lines.push("");
      continue;
    }
    let line = "";
    for (const word of p.split(/\s+/).filter(Boolean)) {
      const w = Array.from(word);
      if (w.length > width) {
        // a very long word is split with a hyphen-free break (rare: URLs, long numbers)
        if (line) lines.push(line);
        for (let i = 0; i < w.length; i += width) lines.push(w.slice(i, i + width).join(""));
        line = "";
        continue;
      }
      const next = line ? `${line} ${word}` : word;
      if (Array.from(next).length > width) {
        lines.push(line);
        line = word;
      } else line = next;
    }
    if (line) lines.push(line);
    lines.push("");
  }
  while (lines.length && !lines[lines.length - 1]) lines.pop();
  const pages: string[][] = [];
  for (let i = 0; i < lines.length; i += height) pages.push(lines.slice(i, i + height));
  return pages.length ? pages : [[]];
}

export type BrailleLang = "en" | "hi" | "gu";

export interface BrailleDoc {
  unicode: string;
  brf: string;
  pages: number;
}

/** Paragraphs of text -> a braille document (Unicode and BRF), 40 x 25 pages. */
export function brailleDocument(paragraphs: string[], lang: BrailleLang = "en"): BrailleDoc {
  const conv = lang === "en" ? uebGrade1 : bharati;
  // English starts with the grade 1 passage indicator: the whole file is uncontracted.
  const lead = lang === "en" ? [cells("56", "56", "56")] : [];
  const pages = paginate([...lead, ...paragraphs.map(conv)]);
  const unicode = pages.map((p) => p.join("\n")).join("\n\f\n");
  const brf = pages.map((p) => p.map(toBrf).join("\r\n")).join("\r\n\f");
  return { unicode, brf, pages: pages.length };
}
