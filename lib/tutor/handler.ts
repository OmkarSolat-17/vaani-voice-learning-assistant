import { getLesson } from "@/lib/lessons/loader";
import { ProviderError, type TutorProvider } from "./client";
import { offlineAnswer } from "./offline";
import { buildTutorMessages, createKindParser } from "./prompts";
import { encodeEvent, type TutorEvent } from "./protocol";
import { clientKey, type RateLimitResult } from "./rateLimit";
import { parseTutorRequest } from "./validate";

export interface TutorHandlerDeps {
  getProvider: () => TutorProvider | null;
  limiter: { check(key: string): RateLimitResult };
  /** If the AI says nothing for this long, the lesson answers instead (ms). */
  firstWordMs?: number;
}

/** A student waiting in silence cannot see a spinner: answer from the lesson after this. */
export const FIRST_WORD_MS = 8_000;

const json = (body: unknown, status: number, headers: Record<string, string> = {}) =>
  Response.json(body, { status, headers: { "Cache-Control": "no-store", ...headers } });

const FALLBACK_NOTICE = "The AI tutor is not available right now, so I am answering from the lesson.";
const BUSY_NOTICE = "The AI tutor is busy right now, so I am answering from the lesson.";
const SLOW_NOTICE = "The AI tutor is taking too long, so I am answering from the lesson.";
const STOPPED_NOTE = "The AI stopped part-way, so here is the answer from the lesson.";

/** What to tell the student, in plain words, when the AI fails before saying anything. */
export function fallbackNotice(e: unknown, slow: boolean): string {
  if (slow || (e instanceof ProviderError && /too long/.test(e.message))) return SLOW_NOTICE;
  if (e instanceof ProviderError && (e.status === 429 || e.status === 503)) return BUSY_NOTICE;
  return FALLBACK_NOTICE;
}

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
          let slow = false;
          const parser = createKindParser(
            (kind) => send({ type: "meta", kind, source: "llm" }),
            (text) => {
              if (!text) return;
              sentText = true;
              send({ type: "text", text });
            },
          );
          // Stop the AI if it has said nothing in time (free-tier queues can be long),
          // or when the student leaves.
          const stop = new AbortController();
          const timer = setTimeout(() => {
            if (sentText) return;
            slow = true;
            stop.abort();
          }, deps.firstWordMs ?? FIRST_WORD_MS);
          const signal = AbortSignal.any([req.signal, stop.signal]);
          // Raced against the deadline, so even a provider that ignores the signal cannot hang the reply.
          const tooSlow = new Promise<never>((_, reject) =>
            stop.signal.addEventListener("abort", () => reject(new ProviderError("The AI tutor took too long to respond.")), { once: true }),
          );
          tooSlow.catch(() => {});
          const tokens = provider.stream(buildTutorMessages(lesson, data), { signal })[Symbol.asyncIterator]();
          try {
            for (;;) {
              const r = await Promise.race([tokens.next(), tooSlow]);
              if (r.done) break;
              parser.push(r.value);
            }
            parser.end();
            if (!sentText) sendOffline(FALLBACK_NOTICE);
            else send({ type: "done" });
          } catch (e) {
            if (req.signal.aborted) return;
            if (!sentText) sendOffline(fallbackNotice(e, slow));
            else {
              // Half an answer is worse than none: finish with the lesson's answer.
              const a = offlineAnswer(lesson, data);
              send({ type: "text", text: ` ... ${STOPPED_NOTE} ${a.text}` });
              send({ type: "done" });
            }
          } finally {
            clearTimeout(timer);
            if (slow) void tokens.return?.()?.catch?.(() => {});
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
