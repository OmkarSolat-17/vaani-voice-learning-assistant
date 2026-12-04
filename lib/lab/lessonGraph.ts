// Audio Graphs inside a lesson: a section that carries `graph.plots` can be
// heard with "hear the graph" (voice) or the Hear the graph button. The sound
// plays first (left to right is x, pitch is y; a knock where it crosses the y
// axis, a chime where it crosses the x axis), then VaaNi describes it in
// words, so the student never has to rely on the sound alone.

import { describeBars } from "./bars";
import { START_GRAPH, applyGraph, barSounds, parseGraph, type GraphState } from "./graph";
import { soundsLength, type Sound } from "./sonify";

export interface LessonGraph {
  state: GraphState;
  sounds: Sound[];
  /** Spoken after the sounds: what the graph is and where it crosses the axes. */
  speech: string;
  /** How long the sounds last, in ms (speech starts after this). */
  ms: number;
}

/** Builds the graph for a lesson section, or null if a plot can't be read. */
export function lessonGraph(plots: readonly string[]): LessonGraph | null {
  let state = START_GRAPH;
  for (const [i, p] of plots.entries()) {
    const a = parseGraph(i === 0 ? p : `add ${p}`, state);
    if (!a || a.kind !== "plot") return null;
    state = applyGraph(state, a).state;
  }
  if (state.plots.length === 0) return null;
  const played = applyGraph(state, { kind: "play" });
  const described = applyGraph(state, { kind: "describe" });
  const ms = soundsLength(played.sounds);
  return {
    state,
    sounds: played.sounds,
    speech: `${described.speech} Say hear the graph to play it again, or open it in the Maths Lab to walk along it.`,
    ms,
  };
}

/** A lesson's bar chart: the tones first, then every bar in words with the tallest and shortest. */
export function lessonBars(b: { title: string; values: readonly number[]; labels?: readonly string[] }): Omit<LessonGraph, "state"> {
  const sounds = barSounds([...b.values]);
  return {
    sounds,
    speech: `${b.title}. ${describeBars(b.values, b.labels)} Say hear the graph to play it again, or open it in the Maths Lab to ask for the mean, median and mode.`,
    ms: soundsLength(sounds),
  };
}

export { labBarsHref, labGraphHref, labSolveHref, workedExampleSpeech } from "./lessonLinks";
