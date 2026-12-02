// Moment 3's Gujarati lines, taken from the real lesson translation (server only).
import { getTranslation } from "@/lib/lessons/translations";
import type { GujaratiLines } from "./script";

export const DEMO_LESSON = "math-linear-two-variables";
export const DEMO_SECTION = "meeting-the-axes";

export function demoGujarati(): GujaratiLines {
  const gu = getTranslation(DEMO_LESSON, "gu-IN")?.sections[DEMO_SECTION];
  if (!gu?.simpler || !gu.examples?.length) throw new Error("demo: the Gujarati lesson text is missing");
  return { title: gu.title, narration: gu.narration, simpler: gu.simpler, example: gu.examples[0] };
}
