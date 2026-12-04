import { clientKey, type RateLimitResult } from "@/lib/tutor/rateLimit";
import { buildReaderMessages, parseReaderReply, parseReaderRequest, type ReaderConfig } from "./reader";

export interface ReaderHandlerDeps {
  getConfig: () => ReaderConfig | null;
  limiter: { check(key: string): RateLimitResult };
  fetchImpl?: typeof fetch;
}

const json = (body: unknown, status: number, headers: Record<string, string> = {}) =>
  Response.json(body, { status, headers: { "Cache-Control": "no-store", ...headers } });

export const NOT_CONFIGURED =
  "The camera reader needs an AI key, and this copy of VaaNi does not have one. Lessons, practice and the Maths Lab still work. A teacher can add a key: see docs/DEPLOY.md.";
const PROVIDER_FAILED = "I could not read the photo just now. Please try again in a minute.";
/** The provider's own limit (a free tier allows only so many photos a minute and a day). */
export const BUSY =
  "The AI that reads photos is busy, or has used up its free limit for now. Please try again in a minute. Lessons, practice and the Maths Lab still work without it.";
const SLOW = "Reading the photo took too long. Please try again, perhaps with a smaller or clearer photo.";

/**
 * POST /api/read: { image (data URL), mode, lang, question? } -> ReaderResult.
 * The photo is sent to the configured vision model and not stored.
 */
export function createReaderHandler(deps: ReaderHandlerDeps) {
  const fetchImpl = deps.fetchImpl ?? fetch;
  return async function POST(req: Request): Promise<Response> {
    const config = deps.getConfig();
    if (!config) return json({ error: "not-configured", message: NOT_CONFIGURED }, 503);

    const rl = deps.limiter.check(clientKey(req.headers));
    if (!rl.ok)
      return json({ error: "rate-limited", message: `Please wait ${rl.retryAfterSeconds} seconds before the next photo.` }, 429, {
        "Retry-After": String(rl.retryAfterSeconds),
      });

    const parsed = parseReaderRequest(await req.json().catch(() => null));
    if (!parsed.ok) return json({ error: "bad-request", message: parsed.error }, 400);

    let res: Response;
    try {
      res = await fetchImpl(`${config.baseUrl}/chat/completions`, {
        method: "POST",
        headers: { "Content-Type": "application/json", Authorization: `Bearer ${config.apiKey}` },
        body: JSON.stringify({
          model: config.model,
          messages: buildReaderMessages(parsed.data),
          temperature: 0.2,
          max_tokens: 4096,
          response_format: { type: "json_object" },
        }),
        signal: AbortSignal.timeout(config.timeoutMs),
      });
    } catch (e) {
      const slow = (e as Error)?.name === "TimeoutError";
      return json({ error: slow ? "timeout" : "provider", message: slow ? SLOW : PROVIDER_FAILED }, slow ? 504 : 502);
    }
    if (!res.ok) {
      const status = res.status;
      const message =
        status === 429 || status === 503
          ? BUSY
          : status === 401 || status === 403
            ? "The AI key was not accepted. A teacher should check the key in the settings of this deployment."
            : PROVIDER_FAILED;
      return json({ error: "provider", status, message }, 502);
    }
    const data = (await res.json().catch(() => null)) as { choices?: { message?: { content?: unknown } }[] } | null;
    const content = data?.choices?.[0]?.message?.content;
    const result = typeof content === "string" ? parseReaderReply(content) : null;
    if (!result) return json({ error: "empty", message: PROVIDER_FAILED }, 502);
    return json(result, 200);
  };
}
