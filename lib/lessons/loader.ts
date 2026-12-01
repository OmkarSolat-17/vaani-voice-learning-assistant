import type { Lesson } from "./types";
import { parseLesson } from "./schema";
import fractionsDecimals from "@/content/lessons/math/fractions-decimals.json";
import percentages from "@/content/lessons/math/percentages.json";
import profitLossDiscount from "@/content/lessons/math/profit-loss-discount.json";
import ratioProportion from "@/content/lessons/math/ratio-proportion.json";
import rationalNumbers from "@/content/lessons/math/rational-numbers.json";
import linearEquations from "@/content/lessons/math/linear-equations.json";
import mensuration from "@/content/lessons/math/mensuration.json";

// Registry of available lessons. Every lesson is validated against the schema
// when this module loads — during `next build` that means a malformed lesson
// fails the build instead of breaking a student's session at runtime.
// Add a lesson: drop a JSON file in content/lessons/<subject>/ and list it here.
const sources: [file: string, raw: unknown][] = [
  ["content/lessons/math/fractions-decimals.json", fractionsDecimals],
  ["content/lessons/math/percentages.json", percentages],
  ["content/lessons/math/ratio-proportion.json", ratioProportion],
  ["content/lessons/math/profit-loss-discount.json", profitLossDiscount],
  ["content/lessons/math/rational-numbers.json", rationalNumbers],
  ["content/lessons/math/linear-equations.json", linearEquations],
  ["content/lessons/math/mensuration.json", mensuration],
];

const byId: Record<string, Lesson> = {};
for (const [file, raw] of sources) {
  const lesson = parseLesson(raw, file);
  if (byId[lesson.id]) throw new Error(`Duplicate lesson id "${lesson.id}" in ${file}`);
  byId[lesson.id] = lesson;
}

/**
 * Orders lessons so every lesson comes after its prerequisites (a learning
 * path). Throws on unknown prerequisites or cycles, so bad content fails CI.
 */
export function orderByPrerequisites(all: Record<string, Lesson>): Lesson[] {
  const ordered: Lesson[] = [];
  const state: Record<string, "visiting" | "done"> = {};
  const visit = (id: string, from?: string) => {
    const lesson = all[id];
    if (!lesson) throw new Error(`Lesson "${from}" lists unknown prerequisite "${id}"`);
    if (state[id] === "done") return;
    if (state[id] === "visiting") throw new Error(`Prerequisite cycle involving "${id}"`);
    state[id] = "visiting";
    lesson.prerequisites.forEach((p) => visit(p, id));
    state[id] = "done";
    ordered.push(lesson);
  };
  Object.keys(all).forEach((id) => visit(id));
  return ordered;
}

/** Every buildsOn reference must name a real concept (fails CI otherwise). */
export function checkConceptRefs(all: Record<string, Lesson>): void {
  for (const lesson of Object.values(all)) {
    for (const c of lesson.concepts) {
      for (const ref of c.buildsOn) {
        const [lid, cid] = ref.split("/");
        if (!all[lid]?.concepts.some((x) => x.id === cid))
          throw new Error(`Lesson "${lesson.id}" concept "${c.id}" builds on unknown concept "${ref}"`);
      }
    }
  }
}

const ordered = orderByPrerequisites(byId);
checkConceptRefs(byId);

export function getLesson(id: string): Lesson | undefined {
  return byId[id];
}

/** Lesson ids in learning-path order (prerequisites first). */
export function listLessonIds(): string[] {
  return ordered.map((l) => l.id);
}

/** Lessons in learning-path order (prerequisites first). */
export function listLessons(): Lesson[] {
  return ordered;
}
