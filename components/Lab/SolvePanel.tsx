"use client";

import type { SolveState } from "@/lib/lab/stepSolve";

/** The solver module, loaded by the lab after the page opens (keeps the page light). */
export type SolveEngine = Pick<typeof import("@/lib/lab/stepSolve"), "SOLVE_PROBLEMS" | "showLine">;

interface Props {
  solve: SolveState | null;
  run: (text: string) => void;
}

const pretty = (s: string) => s.replace(/\(1\/(\d+)\)x/g, "x/$1").replace(/\((\d+)\/(\d+)\)x/g, "$1x/$2");

// The working so far, like lines in an exercise book, plus quick buttons.
export function SolvePanel({ solve, run, engine }: Props & { engine: SolveEngine }) {
  const { SOLVE_PROBLEMS, showLine } = engine;
  if (!solve) {
    return (
      <div className="flex flex-col gap-3">
        <p>Say or type an equation to solve together, or pick one:</p>
        <ul className="flex flex-wrap gap-2">
          {SOLVE_PROBLEMS.slice(0, 8).map((p) => (
            <li key={p.text}>
              <button type="button" className="btn" onClick={() => run(`solve ${p.text}`)}>
                {p.text}
                <span className="text-sm text-muted"> ({p.level})</span>
              </button>
            </li>
          ))}
        </ul>
      </div>
    );
  }
  return (
    <div className="flex flex-col gap-3">
      <p className="text-lg">
        Solving <strong>{solve.startText}</strong>
        {solve.mistakes ? ` · slips caught: ${solve.mistakes}` : ""}
        {solve.hints ? ` · hints: ${solve.hints}` : ""}
      </p>
      <ol className="flex flex-col gap-1 rounded-lg border-2 border-line p-3 font-mono text-xl" aria-label="Your working" data-testid="solve-lines">
        {solve.lines.map((l, i) => (
          <li key={i} aria-current={i === solve.lines.length - 1 ? "step" : undefined} className={i === solve.lines.length - 1 ? "font-bold" : ""}>
            <span className="sr-only">{i === 0 ? "Start: " : `${l.how}: `}</span>
            {i === 0 && solve.hasBrackets ? solve.startText : pretty(showLine(l.eq))}
            {i > 0 ? (
              <span aria-hidden="true" className="ml-3 font-sans text-sm text-muted">
                ({l.how})
              </span>
            ) : null}
          </li>
        ))}
      </ol>
      {solve.done ? (
        <p className="text-lg font-semibold" data-testid="solve-done">
          Solved ✓
        </p>
      ) : null}
      <div className="flex flex-wrap gap-2">
        {!solve.done ? (
          <>
            <button type="button" className="btn btn-primary" onClick={() => run("hint")}>
              Hint
            </button>
            <button type="button" className="btn" onClick={() => run("undo")} disabled={solve.lines.length < 2}>
              Undo
            </button>
          </>
        ) : null}
        <button type="button" className="btn" onClick={() => run("read all")}>
          Read my working
        </button>
        <button type="button" className={`btn ${solve.done ? "btn-primary" : ""}`} onClick={() => run("new problem")}>
          New problem
        </button>
        {!solve.done ? (
          <button type="button" className="btn" onClick={() => run("show me the answer")}>
            Show a worked solution
          </button>
        ) : null}
      </div>
    </div>
  );
}
