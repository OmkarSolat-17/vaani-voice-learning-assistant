import type { ResponseKind } from "./prompts";

// Wire format of POST /api/tutor: newline-delimited JSON events, so the reply
// can stream token-by-token AND carry structure (kind, source, notices).
export type TutorSource = "llm" | "offline";

export type TutorEvent =
  | { type: "meta"; kind: ResponseKind; source: TutorSource; notice?: string }
  | { type: "text"; text: string }
  | { type: "done" }
  | { type: "error"; message: string };

export function encodeEvent(e: TutorEvent): string {
  return JSON.stringify(e) + "\n";
}

/** Incremental NDJSON decoder: feed chunks, get complete events. */
export function createEventDecoder() {
  let buffer = "";
  return (chunk: string, final = false): TutorEvent[] => {
    buffer += chunk;
    const lines = buffer.split("\n");
    buffer = final ? "" : (lines.pop() ?? "");
    const out: TutorEvent[] = [];
    for (const line of lines) {
      if (!line.trim()) continue;
      try {
        out.push(JSON.parse(line) as TutorEvent);
      } catch {
        /* ignore malformed line */
      }
    }
    return out;
  };
}
