// Sound number line: move by voice ("move 3 right", "plus 4", "go to minus 2")
// or with the arrow keys. Pure state + speech; sounds come from ./sonify.

import { moveSounds, pointSound, type Sound } from "./sonify";

export interface LineState {
  pos: number;
  min: number;
  max: number;
}

export const START_LINE: LineState = { pos: 0, min: -20, max: 20 };

export type LineAction =
  | { kind: "move"; by: number }
  | { kind: "goto"; to: number }
  | { kind: "where" }
  | { kind: "range"; min: number; max: number };

const say = (n: number) => (n < 0 ? `minus ${-n}` : String(n));
const num = String.raw`(-?\d+)`;

/** Understands number-line phrases (already normalised: digits, lower case). */
export function parseLine(text: string): LineAction | null {
  const t = text
    .toLowerCase()
    .replace(/\bminus (\d)/g, "-$1")
    .replace(/\bnegative (\d)/g, "-$1")
    .replace(/[.?!]$/, "")
    .trim();
  let m: RegExpMatchArray | null;
  if (/^(?:where am i|where|which number|what number)(?: am i on| is it)?$/.test(t)) return { kind: "where" };
  if ((m = t.match(new RegExp(`^(?:move |go |step |jump )?(\\d+)?(?: steps?| places?)? ?(right|left|up|down|forward|back|backwards)(?: by (\\d+))?$`)))) {
    const n = Number(m[1] ?? m[3] ?? 1);
    return { kind: "move", by: /right|up|forward/.test(m[2]) ? n : -n };
  }
  if ((m = t.match(/^(?:move |go |step |jump )?(right|left|up|down|forward|back|backwards) (\d+)(?: steps?| places?)?$/))) {
    const n = Number(m[2]);
    return { kind: "move", by: /right|up|forward/.test(m[1]) ? n : -n };
  }
  if ((m = t.match(/^(?:add|plus|\+) ?(\d+)$/))) return { kind: "move", by: Number(m[1]) };
  if ((m = t.match(/^(?:subtract|take away|-) ?(\d+)$/))) return { kind: "move", by: -Number(m[1]) };
  if ((m = t.match(new RegExp(`^(?:go to|jump to|move to|start at|start from|show|put me on|on) ${num}$`)))) return { kind: "goto", to: Number(m[1]) };
  if ((m = t.match(new RegExp(`^${num}$`)))) return { kind: "goto", to: Number(m[1]) };
  if ((m = t.match(new RegExp(`^(?:from|range|line from) ${num} to ${num}$`)))) {
    const a = Number(m[1]);
    const b = Number(m[2]);
    return { kind: "range", min: Math.min(a, b), max: Math.max(a, b) };
  }
  return null;
}

export interface LineResult {
  state: LineState;
  speech: string;
  sounds: Sound[];
}

export function applyLine(s: LineState, a: LineAction): LineResult {
  switch (a.kind) {
    case "where":
      return { state: s, speech: `At ${say(s.pos)}.`, sounds: pointSound(s.pos, s.min, s.max) };
    case "range": {
      if (a.max - a.min < 2 || a.max - a.min > 1000)
        return { state: s, speech: "Choose a range between 2 and 1000 numbers long, like from minus 10 to 10.", sounds: [] };
      const pos = Math.min(a.max, Math.max(a.min, s.pos));
      return {
        state: { pos, min: a.min, max: a.max },
        speech: `The number line now goes from ${say(a.min)} to ${say(a.max)}. You are at ${say(pos)}.`,
        sounds: pointSound(pos, a.min, a.max),
      };
    }
    case "goto":
    case "move": {
      const target = a.kind === "goto" ? a.to : s.pos + a.by;
      const to = Math.min(s.max, Math.max(s.min, target));
      const edge = to !== target ? ` That's the end of the line: it goes from ${say(s.min)} to ${say(s.max)}.` : "";
      if (to === s.pos) return { state: s, speech: `Still at ${say(s.pos)}.${edge}`, sounds: pointSound(s.pos, s.min, s.max) };
      const by = to - s.pos;
      const sum =
        a.kind === "move" && !edge
          ? ` ${say(s.pos)} ${by > 0 ? "plus" : "minus"} ${Math.abs(by)} is ${say(to)}.`
          : "";
      const steps = Math.abs(by);
      const head =
        a.kind === "goto"
          ? `${say(to)}.`
          : `${steps} ${steps === 1 ? "step" : "steps"} ${by > 0 ? "right" : "left"}, to ${say(to)}.`;
      const zero = s.pos * to < 0 ? " You crossed zero." : "";
      return { state: { ...s, pos: to }, speech: `${head}${sum}${zero}${edge}`, sounds: moveSounds(s.pos, to, s.min, s.max) };
    }
  }
}

/** Arrow keys and friends on the number line slider. */
export function keyToLine(key: string, shift: boolean, s: LineState): LineAction | null {
  switch (key) {
    case "ArrowRight":
    case "ArrowUp":
      return { kind: "move", by: shift ? 10 : 1 };
    case "ArrowLeft":
    case "ArrowDown":
      return { kind: "move", by: shift ? -10 : -1 };
    case "PageUp":
      return { kind: "move", by: 5 };
    case "PageDown":
      return { kind: "move", by: -5 };
    case "Home":
      return { kind: "goto", to: s.min };
    case "End":
      return { kind: "goto", to: s.max };
    case "0":
      return { kind: "goto", to: 0 };
    case "Enter":
    case " ":
      return { kind: "where" };
    default:
      return null;
  }
}

export const LINE_HELP =
  "Number line. Use the left and right arrow keys, or say move 3 right, left 2, plus 4, go to minus 5, or where am I. Higher numbers sound higher and further to the right. Zero is a click, and every ten rings a chime.";
