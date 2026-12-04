"use client";

import Link from "next/link";
import type { LessonSection } from "@/lib/lessons/types";
import { labBarsHref, labGraphHref, labSolveHref } from "@/lib/lab/lessonLinks";

/** Spoken form for link text: "2x - 4 = 0" -> "2x minus 4 equals 0" (screen readers skip some symbols). */
const sayEq = (e: string) =>
  e
    .replace(/\s*=\s*/g, " equals ")
    .replace(/\s*\+\s*/g, " plus ")
    .replace(/\s+-\s+/g, " minus ")
    .replace(/\^2/g, " squared")
    .replace(/\s+/g, " ")
    .trim();

/**
 * Under a section's narration: its worked example, and for maths sections
 * the Hear the graph button and links into the Maths Lab. Every action also
 * has a voice command ("hear the graph", "worked example").
 */
export function SectionTools({
  section,
  onHearGraph,
  onWorkedExample,
}: {
  section: LessonSection;
  onHearGraph: () => void;
  onWorkedExample: () => void;
}) {
  const { graph, bars, solve, workedExample } = section;
  if (!graph && !bars && !solve && !workedExample) return null;
  return (
    <div className="flex flex-col gap-4">
      {workedExample ? (
        <section aria-labelledby={`we-${section.id}`} className="card flex flex-col gap-2" data-testid="worked-example">
          <h3 id={`we-${section.id}`} className="font-semibold">
            Worked example
          </h3>
          <p>{workedExample.problem}</p>
          <ol className="ml-5 list-decimal">
            {workedExample.steps.map((s) => (
              <li key={s}>{s}</li>
            ))}
          </ol>
          <p>
            <strong>Answer:</strong> {workedExample.answer}
          </p>
          <p>
            <button type="button" className="btn" onClick={onWorkedExample}>
              Read the worked example aloud
            </button>
          </p>
        </section>
      ) : null}
      {graph || bars || solve ? (
        <div role="group" aria-label="Maths tools for this section" className="flex flex-wrap gap-2">
          {graph ? (
            <>
              <button type="button" className="btn btn-primary" onClick={onHearGraph} data-testid="hear-graph">
                Hear the graph
              </button>
              <Link
                href={labGraphHref(graph.plots)}
                className="btn"
                aria-label={`Explore the graph in the Maths Lab: ${graph.plots.map(sayEq).join(" and ")}`}
              >
                Explore the graph in the Maths Lab
              </Link>
            </>
          ) : null}
          {bars ? (
            <>
              <button type="button" className="btn btn-primary" onClick={onHearGraph} data-testid="hear-bars">
                Hear the bar chart
              </button>
              <Link href={labBarsHref(bars.values)} className="btn" aria-label={`Explore the bar chart in the Maths Lab: ${bars.title}`}>
                Explore the bar chart in the Maths Lab
              </Link>
            </>
          ) : null}
          {solve ? (
            <Link href={labSolveHref(solve)} className="btn" data-testid="solve-link" aria-label={`Solve with me: ${solve}, that is ${sayEq(solve)}`}>
              Solve with me: {solve}
            </Link>
          ) : null}
        </div>
      ) : null}
    </div>
  );
}
