// Small in-memory token-bucket rate limiter for the tutor API. Protects the
// LLM key from abuse on a single-server deployment. (For multi-instance
// serverless deployments, swap in a shared store such as Redis/Upstash
// behind the same interface.)

export interface RateLimitResult {
  ok: boolean;
  remaining: number;
  retryAfterSeconds: number;
}

export function createRateLimiter(opts: { capacity: number; refillPerMinute: number; maxKeys?: number }) {
  const buckets = new Map<string, { tokens: number; updated: number }>();
  const perMs = opts.refillPerMinute / 60_000;
  const maxKeys = opts.maxKeys ?? 10_000;

  return {
    check(key: string, now = Date.now()): RateLimitResult {
      let b = buckets.get(key);
      if (!b) {
        if (buckets.size >= maxKeys) {
          // Evict the oldest entry to bound memory.
          const first = buckets.keys().next().value;
          if (first !== undefined) buckets.delete(first);
        }
        b = { tokens: opts.capacity, updated: now };
        buckets.set(key, b);
      }
      b.tokens = Math.min(opts.capacity, b.tokens + (now - b.updated) * perMs);
      b.updated = now;
      if (b.tokens >= 1) {
        b.tokens -= 1;
        return { ok: true, remaining: Math.floor(b.tokens), retryAfterSeconds: 0 };
      }
      return { ok: false, remaining: 0, retryAfterSeconds: Math.ceil((1 - b.tokens) / perMs / 1000) };
    },
    size: () => buckets.size,
  };
}

/** Best-effort client key from proxy headers. */
export function clientKey(headers: Headers): string {
  const fwd = headers.get("x-forwarded-for")?.split(",")[0]?.trim();
  return fwd || headers.get("x-real-ip") || "local";
}
