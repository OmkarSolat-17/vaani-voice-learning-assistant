import { getLesson } from "@/lib/lessons/loader";
import type { TutorProvider } from "./client";
import { offlineAnswer } from "./offline";
import { buildTutorMessages, createKindParser } from "./prompts";
import { encodeEvent, type TutorEvent } from "./protocol";
import { clientKey, type RateLimitResult } from "./rateLimit";
import { parseTutorRequest } from "./validate";

export interface TutorHandlerDeps {
  getProvider: () => TutorProvider | null;
  limiter: { check(key: string): RateLimitResult };
}

const json = (body: unknown, status: number, headers: Record<string, string> = {}) =>
  Response.json(body, { status, headers: { "Cache-Control": "no-store", ...headers } });

const FALLBACK_NOTICE = "The AI tutor is not available right now, so I am answering from the lesson.";

/**
 * POST /api/tutor handler (framework-agnostic so it can be unit-tested).
 * Validates input, rate-limits, builds lesson-grounded messages on the server,
 * streams structured NDJSON, and falls back to the deterministic offline tutor
 * whenever no provider is configured or the provider fails before replying.
 */
export function createTutorHandler(deps: TutorHandlerDeps) {
  return async function POST(req: Request): Promise<Response> {
    const rl = deps.limiter.check(clientKey(req.headers));
    if (!rl.ok) {
      return json({ error: "Too many requests. Please wait a moment." }, 429, {
        "Retry-After": String(rl.retryAfterSeconds),
      });
    }

    const body = await req.json().catch(() => null);
    const parsed = parseTutorRequest(body);
    if (!parsed.ok) return json({ error: parsed.error }, 400);
    const data = parsed.data;

    const lesson = getLesson(data.lessonId);
    if (!lesson) return json({ error: "Unknown lesson." }, 404);

    const provider = deps.getProvider();
    const encoder = new TextEncoder();

    const stream = new ReadableStream<Uint8Array>({
      async start(controller) {
        const send = (e: TutorEvent) => controller.enqueue(encoder.encode(encodeEvent(e)));
        const sendOffline = (notice?: string) => {
          const a = offlineAnswer(lesson, data);
          send({ type: "meta", kind: a.kind, source: "offline", ...(notice ? { notice } : {}) });
          send({ type: "text", text: a.text });
          send({ type: "done" });
        };

        try {
          if (!provider) {
            sendOffline();
            return;
          }
          let sentText = false;
          const parser = createKindParser(
            (kind) => send({ type: "meta", kind, source: "llm" }),
            (text) => {
              if (!text) return;
              sentText = true;
              send({ type: "text", text });
            },
          );
          try {
            for await (const token of provider.stream(buildTutorMessages(lesson, data), { signal: req.signal })) {
              parser.push(token);
            }
            parser.end();
            if (!sentText) sendOffline(FALLBACK_NOTICE);
            else send({ type: "done" });
          } catch (e) {
            if (req.signal.aborted) return;
            if (!sentText) sendOffline(FALLBACK_NOTICE);
            else send({ type: "error", message: e instanceof Error ? e.message : "Tutor error." });
          }
        } finally {
          try {
            controller.close();
          } catch {
            /* already closed (client aborted) */
          }
        }
      },
    });

    return new Response(stream, {
      headers: {
        "Content-Type": "application/x-ndjson; charset=utf-8",
        "Cache-Control": "no-store, no-transform",
        "X-Content-Type-Options": "nosniff",
      },
    });
  };
}
