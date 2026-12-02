// Demo mode: Asha's three moments, for judges and visitors.
//
// Nothing here is pre-written for VaaNi's side: every VaaNi line comes from
// the same engines the student uses (the Audio Graph, the Solve-with-me
// checker and the Gujarati lesson text). Built on the server, so the demo
// page ships plain data and no maths engines.

import { START_GRAPH, applyGraph, parseGraph, type GraphState } from "@/lib/lab/graph";
import { applyStep, parseStep, sayProblem, startSolve, type SolveState } from "@/lib/lab/stepSolve";
import type { Sound } from "@/lib/lab/sonify";
import { soundsLength } from "@/lib/lab/sonify";

export type DemoSpeaker = "asha" | "vaani" | "guide";

export interface DemoStep {
  who: DemoSpeaker;
  text: string;
  /** BCP-47 language the line is spoken in. */
  lang: string;
  /** Sounds played before the words (Audio Graph sweeps, chimes). */
  sounds?: Sound[];
  /** Shown on screen when it differs from what is spoken (e.g. a typed equation). */
  shown?: string;
}

export interface DemoMoment {
  id: "graph" | "solve" | "gujarati";
  title: string;
  /** One line under the heading: what the judge is about to hear. */
  summary: string;
  steps: DemoStep[];
  tryHref: string;
  tryLabel: string;
}

/** Gujarati lesson text used in moment 3 (from the real translation). */
export interface GujaratiLines {
  title: string;
  narration: string;
  simpler: string;
  example: string;
}

// Tell the judge what is happening; keep VaaNi's own words untouched apart
// from dropping "Say walk…"-style instructions meant for a student at the keys.
const trimHelp = (s: string) =>
  s
    .split(/(?<=[.!?])\s+/)
    .filter((x) => !/^Say (walk|play|hint|undo)/.test(x))
    .join(" ");

function graphMoment(): DemoMoment {
  let g: GraphState = START_GRAPH;
  const ask = (text: string): DemoStep => {
    const action = parseGraph(text, g);
    if (!action) throw new Error(`demo: graph did not understand "${text}"`);
    const r = applyGraph(g, action);
    g = r.state;
    return { who: "vaani", text: trimHelp(r.speech), lang: "en-IN", sounds: r.sounds.length ? r.sounds : undefined };
  };
  return {
    id: "graph",
    title: "Moment 1: Asha hears a graph",
    summary: "The line y = 2x + 1 becomes a rising sound. Low pitch is low on the graph, left ear is left. A knock marks the y axis, a chime the x axis.",
    steps: [
      { who: "guide", text: "Moment 1. Asha hears a graph. Listen for a sound that rises from your left ear to your right.", lang: "en-IN" },
      { who: "asha", text: "Plot y equals 2 x plus 1.", lang: "en-IN", shown: "plot y = 2x + 1" },
      ask("plot y = 2x + 1"),
      { who: "asha", text: "Where does it meet the y axis?", lang: "en-IN" },
      ask("where does it meet the y axis"),
      { who: "asha", text: "And the x axis?", lang: "en-IN" },
      ask("where does it cross the x axis"),
    ],
    tryHref: "/lab?graph=2x%2B1",
    tryLabel: "Try the Audio Graph yourself",
  };
}

function solveMoment(): DemoMoment {
  const start = startSolve("solve 2x + 5 = 13");
  if (!start || "error" in start) throw new Error("demo: the solver could not start");
  let s: SolveState = start;
  const step = (text: string): DemoStep => {
    const input = parseStep(text);
    if (!input) throw new Error(`demo: the solver did not understand "${text}"`);
    const r = applyStep(s, input);
    s = r.state;
    return { who: "vaani", text: r.speech, lang: "en-IN" };
  };
  return {
    id: "solve",
    title: "Moment 2: Asha solves out loud",
    summary: "Asha works an equation by voice. She slips on purpose; VaaNi names the exact step and the reason, then checks the answer.",
    steps: [
      { who: "guide", text: "Moment 2. Asha solves an equation out loud, one step at a time, with no pen and paper.", lang: "en-IN" },
      { who: "asha", text: "Solve 2 x plus 5 equals 13.", lang: "en-IN", shown: "solve 2x + 5 = 13" },
      { who: "vaani", text: `${sayProblem(s)}. What will you do first?`, lang: "en-IN" },
      { who: "asha", text: "2 x equals 18.", lang: "en-IN", shown: "2x = 18" },
      step("2x = 18"),
      { who: "asha", text: "Oh. Subtract 5 from both sides.", lang: "en-IN" },
      step("subtract 5 from both sides"),
      { who: "asha", text: "Divide both sides by 2.", lang: "en-IN" },
      step("divide both sides by 2"),
    ],
    tryHref: "/lab?solve=2x%2B5%3D13",
    tryLabel: "Try Solve with me yourself",
  };
}

function gujaratiMoment(gu: GujaratiLines): DemoMoment {
  return {
    id: "gujarati",
    title: "Moment 3: Asha switches to Gujarati",
    summary: "Asha studies in Gujarati medium. One sentence and the same lesson continues in Gujarati; she asks for it simpler and for an example.",
    steps: [
      { who: "guide", text: "Moment 3. Asha studies in Gujarati medium. She asks VaaNi to explain in Gujarati.", lang: "en-IN" },
      { who: "asha", text: "ગુજરાતીમાં સમજાવો.", lang: "gu-IN", shown: "ગુજરાતીમાં સમજાવો (Gujarati ma samjavo)" },
      { who: "vaani", text: `${gu.title}. ${gu.narration}`, lang: "gu-IN" },
      { who: "asha", text: "સરળ રીતે કહો.", lang: "gu-IN", shown: "સરળ રીતે કહો (say it simply)" },
      { who: "vaani", text: gu.simpler, lang: "gu-IN" },
      { who: "asha", text: "ઉદાહરણ આપો.", lang: "gu-IN", shown: "ઉદાહરણ આપો (give an example)" },
      { who: "vaani", text: gu.example, lang: "gu-IN" },
      { who: "guide", text: "That was VaaNi. Graphs by ear, maths out loud, in the student's own language, even offline.", lang: "en-IN" },
    ],
    tryHref: "/learn/math-linear-two-variables",
    tryLabel: "Open the lesson and press ગુજરાતી",
  };
}

export function buildDemo(gu: GujaratiLines): DemoMoment[] {
  return [graphMoment(), solveMoment(), gujaratiMoment(gu)];
}

// Rough speaking time: about 2.6 words a second in English at rate 1; Indian
// language words are longer, so count characters for them.
export function estimateMs(step: DemoStep, rate = 1): number {
  const words = step.text.trim().split(/\s+/).length;
  const speech = step.lang.startsWith("en") ? (words / 2.6) * 1000 : (step.text.length / 11) * 1000;
  const sounds = step.sounds ? soundsLength(step.sounds) + 150 : 0;
  return Math.round(speech / rate + sounds + 400);
}

export const demoMs = (moments: DemoMoment[], rate = 1) =>
  moments.reduce((t, m) => t + m.steps.reduce((u, s) => u + estimateMs(s, rate), 0), 0);
