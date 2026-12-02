"use client";

import type { KeyboardEvent, RefObject } from "react";
import { evalPoly } from "@/lib/math/expr";
import { describePlot, sayLabel, yRange, type GraphState } from "@/lib/lab/graph";
import { sayNum } from "@/lib/math/rational";

interface Props {
  graph: GraphState;
  run: (text: string) => void;
  onKey: (e: KeyboardEvent<HTMLDivElement>) => void;
  walkerRef: RefObject<HTMLDivElement | null>;
}

const W = 600;
const H = 360;
const M = 28;

function download(name: string, body: string, type: string) {
  const url = URL.createObjectURL(new Blob([body], { type }));
  const a = document.createElement("a");
  a.href = url;
  a.download = name;
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

// The visible graph, the keyboard walker and quick buttons for the audio graph.
// The picture is for sighted helpers; everything it shows is also spoken.
export function GraphPanel({ graph, run, onKey, walkerRef }: Props) {
  const { min: yMin, max: yMax } = yRange(graph);
  const X = (x: number) => M + ((x - graph.xMin) / (graph.xMax - graph.xMin)) * (W - 2 * M);
  const Y = (y: number) => H - M - ((y - yMin) / (yMax - yMin)) * (H - 2 * M);
  const cur = graph.plots[graph.on] ?? graph.plots[0];
  const cy = cur ? evalPoly(cur.poly, graph.cursor) : 0;
  const summary = graph.bars
    ? `Bar chart of ${graph.bars.join(", ")}`
    : graph.plots.length
      ? graph.plots.map(describePlot).join(" ")
      : "Empty graph. Plot a line to begin.";

  const path = (i: number) => {
    const p = graph.plots[i].poly;
    const pts: string[] = [];
    for (let k = 0; k <= 120; k++) {
      const x = graph.xMin + ((graph.xMax - graph.xMin) * k) / 120;
      const y = Math.min(yMax, Math.max(yMin, evalPoly(p, x)));
      pts.push(`${k ? "L" : "M"}${X(x).toFixed(1)} ${Y(y).toFixed(1)}`);
    }
    return pts.join(" ");
  };

  const x0 = X(Math.min(Math.max(0, graph.xMin), graph.xMax));
  const y0 = Y(Math.min(Math.max(0, yMin), yMax));

  return (
    <div className="flex flex-col gap-3">
      <div
        ref={walkerRef}
        role="slider"
        tabIndex={0}
        aria-label={cur ? `Walk along ${sayLabel(cur)}` : "Graph walker: plot a line first"}
        aria-valuemin={graph.xMin}
        aria-valuemax={graph.xMax}
        aria-valuenow={graph.cursor}
        aria-valuetext={cur ? `x ${sayNum(graph.cursor)}, y ${sayNum(cy)}` : "no line yet"}
        aria-describedby="graph-keys"
        onKeyDown={onKey}
        className="rounded-lg border-2 border-line p-2 focus-visible:outline focus-visible:outline-4 focus-visible:outline-accent"
        data-testid="graph-walker"
      >
        <svg role="img" aria-label={summary} viewBox={`0 0 ${W} ${H}`} className="w-full" data-testid="graph-svg">
          {graph.bars ? (
            graph.bars.map((v, i) => {
              const n = graph.bars!.length;
              const max = Math.max(...graph.bars!, 1);
              const bw = (W - 2 * M) / n;
              const h = (Math.max(0, v) / max) * (H - 2 * M);
              return <rect key={i} x={M + i * bw + 6} y={H - M - h} width={bw - 12} height={h} fill="var(--accent)" />;
            })
          ) : (
            <>
              <line x1={M} y1={y0} x2={W - M} y2={y0} stroke="currentColor" strokeWidth="2" />
              <line x1={x0} y1={M} x2={x0} y2={H - M} stroke="currentColor" strokeWidth="2" />
              <text x={W - M + 6} y={y0 + 4} fontSize="14" fill="currentColor">
                x
              </text>
              <text x={x0 + 6} y={M - 8} fontSize="14" fill="currentColor">
                y
              </text>
              {graph.plots.map((_, i) => (
                <path
                  key={i}
                  d={path(i)}
                  fill="none"
                  stroke={i === 0 ? "var(--accent)" : "currentColor"}
                  strokeWidth="3"
                  strokeDasharray={i === 1 ? "8 6" : undefined}
                />
              ))}
              {cur ? <circle cx={X(graph.cursor)} cy={Y(Math.min(yMax, Math.max(yMin, cy)))} r="8" fill="var(--accent)" stroke="currentColor" strokeWidth="2" /> : null}
            </>
          )}
        </svg>
        {cur ? (
          <p className="text-center text-xl font-bold" aria-hidden="true">
            x {graph.cursor}, y {Math.round(cy * 100) / 100}
          </p>
        ) : null}
      </div>
      <p id="graph-keys" className="text-sm text-muted">
        Left and right arrows walk along the line (Shift: 5 steps). Up or down switches line. Home and End go to the edges; 0 goes to the y axis. Enter plays the graph.
      </p>
      {graph.plots.length ? (
        <ul className="flex flex-col gap-1" aria-label="Lines on the graph">
          {graph.plots.map((p, i) => (
            <li key={i} className="font-semibold">
              {i === 0 ? "Line 1 (solid)" : "Line 2 (dashed)"}: {p.label.replace(/\^2/g, "²").replace(/\^3/g, "³")}
            </li>
          ))}
        </ul>
      ) : null}
      <div className="flex flex-wrap gap-2">
        {graph.plots.length ? (
          <>
            <button type="button" className="btn btn-primary" onClick={() => run("play")}>
              Play graph
            </button>
            <button type="button" className="btn" onClick={() => run("describe")}>
              Describe
            </button>
            <button type="button" className="btn" onClick={() => run("where does it cross the x axis")}>
              Crosses x axis
            </button>
            <button type="button" className="btn" onClick={() => run("where does it cross the y axis")}>
              Crosses y axis
            </button>
            <button type="button" className="btn" onClick={() => run("table")}>
              Table of values
            </button>
            {graph.plots.length === 2 ? (
              <button type="button" className="btn" onClick={() => run("where do they meet")}>
                Where they meet
              </button>
            ) : (
              <button type="button" className="btn" onClick={() => run("compare with y equals x")}>
                Compare with y = x
              </button>
            )}
            <button
              type="button"
              className="btn"
              onClick={() => void import("@/lib/lab/tactile").then(({ tactileSvg }) => download("vaani-tactile-graph.svg", tactileSvg(graph), "image/svg+xml"))}
              aria-describedby="tactile-note"
            >
              Download tactile graph
            </button>
          </>
        ) : (
          <>
            <button type="button" className="btn btn-primary" onClick={() => run("plot y equals 2 x plus 1")}>
              Try y = 2x + 1
            </button>
            <button type="button" className="btn" onClick={() => run("plot y equals x squared minus 4")}>
              Try y = x² − 4
            </button>
            <button type="button" className="btn" onClick={() => run("bar chart 4, 7, 2, 9")}>
              Try a bar chart
            </button>
          </>
        )}
      </div>
      {graph.plots.length ? (
        <p id="tactile-note" className="text-sm text-muted">
          The tactile graph is a black-and-white picture for swell paper or an embosser, with thick axes, braille labels, a solid first line and a dashed second line.
        </p>
      ) : null}
    </div>
  );
}

export { download };
