import { createTutorProvider } from "@/lib/tutor/client";
import { createTutorHandler } from "@/lib/tutor/handler";
import { createRateLimiter } from "@/lib/tutor/rateLimit";

// Server-only: LLM keys live in process.env and never reach the browser.
// The handler validates input, rate-limits, builds lesson-grounded prompts on
// the server, and streams NDJSON events (see lib/tutor/protocol.ts). With no
// LLM configured it answers from the lesson content (offline tutor).
// (Cache Components is enabled in Next 16, so legacy `runtime`/`dynamic`
// segment configs are omitted; this handler is dynamic because it reads the request.)

const limiter = createRateLimiter({ capacity: 20, refillPerMinute: 10 });

export const POST = createTutorHandler({
  getProvider: () => createTutorProvider(process.env),
  limiter,
});
