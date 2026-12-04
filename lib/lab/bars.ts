// Bar charts by ear: the numbers behind "mean", "median", "mode" and "range"
// (pure, testable). Used by the Maths Lab's bar chart and by lessons that carry
// a bar chart, so the student hears the same words in both.

import { sayNum } from "@/lib/math/rational";

export type BarStat = "mean" | "median" | "mode" | "range" | "max" | "min" | "order" | "total" | "count";

export const sum = (v: readonly number[]) => v.reduce((a, b) => a + b, 0);
export const mean = (v: readonly number[]) => sum(v) / v.length;
export function median(v: readonly number[]): number {
  const s = [...v].sort((a, b) => a - b);
  const m = Math.floor(s.length / 2);
  return s.length % 2 ? s[m] : (s[m - 1] + s[m]) / 2;
}
/** The values that come most often; empty when every value comes equally often. */
export function modes(v: readonly number[]): number[] {
  const count = new Map<number, number>();
  for (const x of v) count.set(x, (count.get(x) ?? 0) + 1);
  const top = Math.max(...count.values());
  if ([...count.values()].every((c) => c === top)) return [];
  return [...count].filter(([, c]) => c === top).map(([x]) => x).sort((a, b) => a - b);
}
export const range = (v: readonly number[]) => Math.max(...v) - Math.min(...v);

/** "bar 2" or, with labels, "bar 2, Tuesday". */
export const barName = (i: number, labels?: readonly string[]) => (labels?.[i] ? `bar ${i + 1}, ${labels[i]}` : `bar ${i + 1}`);
const list = (xs: string[]) => (xs.length < 2 ? xs.join("") : `${xs.slice(0, -1).join(", ")} and ${xs.at(-1)}`);
/** Exact when it is a whole number or ends in .5; otherwise "about", to 2 decimal places. */
const sayMean = (x: number) => (Math.abs(x * 2 - Math.round(x * 2)) < 1e-9 ? sayNum(x) : `about ${sayNum(x)}`);

/** One statistic, in words a student can check: how it was found, then the answer. */
export function barStatWords(stat: BarStat, v: readonly number[], labels?: readonly string[]): string {
  const sorted = [...v].sort((a, b) => a - b);
  switch (stat) {
    case "count":
      return `There are ${v.length} bars.`;
    case "total":
      return `The total is ${sayNum(sum(v))}.`;
    case "mean":
      return `Add them up: the total is ${sayNum(sum(v))}. There are ${v.length} bars. ${sayNum(sum(v))} divided by ${v.length} gives a mean of ${sayMean(mean(v))}.`;
    case "median": {
      const m = Math.floor(v.length / 2);
      return v.length % 2
        ? `In order: ${sorted.map(sayNum).join(", ")}. The middle one, number ${m + 1} of ${v.length}, is ${sayNum(sorted[m])}. So the median is ${sayNum(sorted[m])}.`
        : `In order: ${sorted.map(sayNum).join(", ")}. With ${v.length} values there are two in the middle, ${sayNum(sorted[m - 1])} and ${sayNum(sorted[m])}. Halfway between them is ${sayNum(median(v))}, so the median is ${sayNum(median(v))}.`;
    }
    case "mode": {
      const ms = modes(v);
      if (!ms.length) return "There is no mode: every value comes the same number of times.";
      const times = v.filter((x) => x === ms[0]).length;
      return ms.length === 1
        ? `The mode is ${sayNum(ms[0])}. It comes ${times} times, more than any other value.`
        : `There are ${ms.length} modes: ${list(ms.map(sayNum))}. Each comes ${times} times.`;
    }
    case "range":
      return `The highest is ${sayNum(Math.max(...v))} and the lowest is ${sayNum(Math.min(...v))}. ${sayNum(Math.max(...v))} minus ${sayNum(Math.min(...v))} gives a range of ${sayNum(range(v))}.`;
    case "max":
    case "min": {
      const target = stat === "max" ? Math.max(...v) : Math.min(...v);
      const at = v.flatMap((x, i) => (x === target ? [barName(i, labels)] : []));
      return `The ${stat === "max" ? "tallest" : "shortest"} is ${list(at)}, at ${sayNum(target)}.`;
    }
    case "order":
      return `From smallest to largest: ${sorted.map(sayNum).join(", ")}.`;
  }
}

/** The bar chart described: every bar, the tallest and shortest, and the mean. */
export function describeBars(v: readonly number[], labels?: readonly string[]): string {
  const bars = labels?.length === v.length ? v.map((x, i) => `${labels[i]} ${sayNum(x)}`).join(", ") : v.map(sayNum).join(", ");
  return `${v.length} bars, from left to right: ${bars}. ${barStatWords("max", v, labels)} ${barStatWords("min", v, labels)}`;
}
