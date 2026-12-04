// Tiny helpers for lesson pages (no graph engine, so the lesson bundle stays small).

/** Link into the Maths Lab with this graph already plotted. */
export function labGraphHref(plots: readonly string[]): string {
  return `/lab?graph=${encodeURIComponent(plots[0])}${plots[1] ? `&graph2=${encodeURIComponent(plots[1])}` : ""}`;
}

/** Link into the Maths Lab's bar chart with these values already playing. */
export function labBarsHref(values: readonly number[]): string {
  return `/lab?bars=${values.join(",")}`;
}

/** Link into Solve with me with this equation already started. */
export function labSolveHref(equation: string): string {
  return `/lab?solve=${encodeURIComponent(equation)}`;
}

/** A worked example read aloud: problem, numbered steps, answer. */
export function workedExampleSpeech(w: { problem: string; steps: string[]; answer: string }): string {
  const steps = w.steps.map((s, i) => `Step ${i + 1}. ${s}`).join(" ");
  return `Worked example. ${w.problem} ${steps} Answer: ${w.answer}`;
}
