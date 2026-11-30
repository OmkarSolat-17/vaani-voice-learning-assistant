import { describe, expect, it } from "vitest";
import { createTutorHandler } from "@/lib/tutor/handler";
import { MockProvider, ProviderError, type TutorProvider } from "@/lib/tutor/client";
import { createRateLimiter } from "@/lib/tutor/rateLimit";
import { createEventDecoder, type TutorEvent } from "@/lib/tutor/protocol";

const req = (body: unknown, headers: Record<string, string> = {}) =>
  new Request("http://test/api/tutor", {
    method: "POST",
    headers: { "Content-Type": "application/json", ...headers },
    body: typeof body === "string" ? body : JSON.stringify(body),
  });

async function events(res: Response): Promise<TutorEvent[]> {
  return createEventDecoder()(await res.text(), true);
}

const text = (evs: TutorEvent[]) => evs.map((e) => (e.type === "text" ? e.text : "")).join("");

function handler(provider: TutorProvider | null, capacity = 100) {
  return createTutorHandler({
    getProvider: () => provider,
    limiter: createRateLimiter({ capacity, refillPerMinute: 1 }),
  });
}

const ask = { lessonId: "math-percentages", mode: "ask", text: "Why do we divide by 100?" };

describe("POST /api/tutor", () => {
  it("streams a structured LLM reply", async () => {
    const h = handler(new MockProvider(() => "KIND: explanation\nBecause percent means out of 100."));
    const res = await h(req(ask));
    expect(res.headers.get("content-type")).toMatch(/ndjson/);
    const evs = await events(res);
    expect(evs[0]).toEqual({ type: "meta", kind: "explanation", source: "llm" });
    expect(text(evs)).toBe("Because percent means out of 100.");
    expect(evs.at(-1)).toEqual({ type: "done" });
  });

  it("builds the prompt on the server, grounded in the lesson", async () => {
    let seen = "";
    const h = handler(new MockProvider((m) => ((seen = m[0].content), "KIND: hint\nok")));
    await events(await h(req(ask)));
    expect(seen).toContain("Understanding Percentages");
    expect(seen).toContain("RULES");
  });

  it("answers from the lesson when no LLM is configured", async () => {
    const evs = await events(await handler(null)(req(ask)));
    expect(evs[0]).toMatchObject({ type: "meta", source: "offline" });
    expect(text(evs)).toMatch(/percent means out of one hundred/i);
  });

  it("falls back to the offline tutor when the provider fails", async () => {
    const failing: TutorProvider = {
      name: "failing",
      async *stream() {
        throw new ProviderError("down", 503);
      },
    };
    const evs = await events(await handler(failing)(req(ask)));
    const meta = evs.filter((e) => e.type === "meta").at(-1);
    expect(meta).toMatchObject({ source: "offline", notice: expect.stringMatching(/not available/) });
    expect(text(evs).length).toBeGreaterThan(20);
  });

  it("reports an error if the provider fails mid-reply", async () => {
    const partial: TutorProvider = {
      name: "partial",
      async *stream() {
        yield "KIND: explanation\nHalf an ans";
        throw new ProviderError("cut");
      },
    };
    const evs = await events(await handler(partial)(req(ask)));
    expect(evs.at(-1)).toEqual({ type: "error", message: "cut" });
  });

  it("rejects invalid JSON, invalid shape and unknown lessons", async () => {
    const h = handler(null);
    expect((await h(req("{not json"))).status).toBe(400);
    expect((await h(req({ messages: [{ role: "system", content: "x" }] }))).status).toBe(400);
    expect((await h(req({ ...ask, lessonId: "nope" }))).status).toBe(404);
  });

  it("rate-limits per client", async () => {
    const h = handler(null, 2);
    const ip = { "x-forwarded-for": "9.9.9.9" };
    expect((await h(req(ask, ip))).status).toBe(200);
    expect((await h(req(ask, ip))).status).toBe(200);
    const blocked = await h(req(ask, ip));
    expect(blocked.status).toBe(429);
    expect(blocked.headers.get("retry-after")).toBeTruthy();
  });
});
