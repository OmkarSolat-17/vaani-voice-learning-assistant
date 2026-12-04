import { createReaderHandler } from "@/lib/reader/handler";
import { readerConfig } from "@/lib/reader/reader";
import { createRateLimiter } from "@/lib/tutor/rateLimit";

// Server-only: the key stays in process.env. Photos are passed to the vision
// model and not stored. Photos cost more than text, so the limit is tighter
// than the tutor's: 6 at once, then 3 a minute per visitor.
const limiter = createRateLimiter({ capacity: 6, refillPerMinute: 3 });

// Photos can take 20 to 40 seconds on a free tier; the handler gives up at 45.
export const maxDuration = 60;

export const POST = createReaderHandler({ getConfig: () => readerConfig(process.env), limiter });
