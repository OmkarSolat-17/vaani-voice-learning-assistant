// The Audio Maths Lab's activities and how to switch between them by voice.

import { LINE_HELP } from "./numberLine";
import { PIZZA_HELP } from "./fractions";
import { PERCENT_HELP } from "./percentBar";
import { CALC_HELP } from "./calculator";
import { TRICKS_HELP } from "./tricks";
import { GRAPH_HELP } from "./graph";
import { SOLVE_HELP } from "./solveExamples";

export type ActivityId = "line" | "pizza" | "percent" | "calc" | "tricks" | "graph" | "solve";

export interface Activity {
  id: ActivityId;
  name: string;
  /** One line for the activity list. */
  blurb: string;
  help: string;
}

export const ACTIVITIES: Activity[] = [
  { id: "line", name: "Number line", blurb: "Walk along numbers and hear where you are.", help: LINE_HELP },
  { id: "pizza", name: "Fraction pizza", blurb: "Cut a pizza into slices and compare fractions by ear.", help: PIZZA_HELP },
  { id: "percent", name: "Percentage bar", blurb: "Hear a percentage fill up, with ticks at each quarter.", help: PERCENT_HELP },
  { id: "calc", name: "Step-by-step calculator", blurb: "Say a sum and go through it one step at a time.", help: CALC_HELP },
  { id: "tricks", name: "Mental maths tricks", blurb: "Learn a shortcut, then build a streak.", help: TRICKS_HELP },
  { id: "graph", name: "Audio graphs", blurb: "Hear a line or curve, find where it crosses the axes by ear, and compare two lines.", help: GRAPH_HELP },
  { id: "solve", name: "Solve with me", blurb: "Work out an equation out loud, step by step; VaaNi checks every step.", help: SOLVE_HELP },
];

export const activityById = (id: ActivityId) => ACTIVITIES.find((a) => a.id === id)!;

/** "open the calculator", "fraction pizza", "go to activity 3" -> activity. */
export function parseActivity(text: string): ActivityId | null {
  const t = text
    .toLowerCase()
    .replace(/[^a-z0-9\s]/g, " ")
    .replace(/\s+/g, " ")
    .trim()
    .replace(/^(?:open|start|go to|switch to|use|try|play|i want|let s do|let s try)(?: the| a)? /, "");
  const n = t.match(/^(?:activity|number) (\d)$/);
  if (n) return ACTIVITIES[Number(n[1]) - 1]?.id ?? null;
  if (/^(?:the )?number line$/.test(t)) return "line";
  if (/^(?:fraction|fractions|pizza|fraction pizza|pizza fractions)$/.test(t)) return "pizza";
  if (/^(?:percentage bar|percent bar|percentages bar|percentage|bar)$/.test(t)) return "percent";
  if (/^(?:step by step )?calculator$|^calculate$|^steps$/.test(t)) return "calc";
  if (/^(?:audio )?graphs?$|^(?:graph|graphing|plot|plotting|coordinate plane|graph paper)$/.test(t)) return "graph";
  if (/^(?:solve with me|solve together|equations?|equation solver|step by step solving|solve step by step|work it out)$/.test(t)) return "solve";
  if (/^(?:mental maths?|mental math tricks|mental maths tricks|maths tricks|math tricks|tricks|drills?|speed maths?)$/.test(t)) return "tricks";
  return null;
}

export const LAB_INTRO =
  "Audio Maths Lab. Hear maths as sound. Headphones help: smaller numbers sound lower and on the left, bigger numbers higher and on the right. " +
  `There are ${ACTIVITIES.length} activities: ${ACTIVITIES.map((a, i) => `${i + 1}, ${a.name}`).join("; ")}. Say an activity's name to switch.`;
