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
    // 503 is the provider saying it is overloaded: the student hears "busy".
    expect(meta).toMatchObject({ source: "offline", notice: expect.stringMatching(/busy right now/) });
    expect(text(evs).length).toBeGreaterThan(20);
  });

  it("finishes with the lesson's answer if the provider fails mid-reply", async () => {
    const partial: TutorProvider = {
      name: "partial",
      async *stream() {
        yield "KIND: explanation\nHalf an ans";
        throw new ProviderError("cut");
      },
    };
    const evs = await events(await handler(partial)(req(ask)));
    expect(text(evs)).toMatch(/^Half an ans \.\.\. The AI stopped part-way, so here is the answer from the lesson\. ./);
    expect(evs.some((e) => e.type === "error")).toBe(false);
    expect(evs.at(-1)).toEqual({ type: "done" });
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

// ---- quota and failures degrade gracefully (Phase 13) -----------------------------------
import { fallbackNotice } from "@/lib/tutor/handler";
import { OpenAiCompatibleProvider } from "@/lib/tutor/client";

describe("when the free AI is busy, slow or failing", () => {
  const providerWith = (fetchImpl: typeof fetch, timeoutMs = 20_000) =>
    new OpenAiCompatibleProvider("https://ai.test/v1", "k", "m", timeoutMs, fetchImpl);
  const quick = (provider: TutorProvider, firstWordMs = 8_000) =>
    createTutorHandler({ getProvider: () => provider, limiter: createRateLimiter({ capacity: 100, refillPerMinute: 1 }), firstWordMs });
  const offlineMeta = (evs: TutorEvent[]) => evs.find((e) => e.type === "meta");

  it("a quota 429 from the provider: 'busy', then the lesson's answer", async () => {
    const f = (async () => new Response('{"error":{"code":429,"status":"RESOURCE_EXHAUSTED"}}', { status: 429 })) as typeof fetch;
    const evs = await events(await quick(providerWith(f))(req(ask)));
    expect(offlineMeta(evs)).toMatchObject({ source: "offline", notice: "The AI tutor is busy right now, so I am answering from the lesson." });
    expect(text(evs)).toMatch(/percent means out of one hundred/i);
    expect(evs.at(-1)).toEqual({ type: "done" });
  });

  it("a wrong key (401) or a server error: 'not available', never the provider's message", async () => {
    for (const status of [401, 500]) {
      const f = (async () => new Response("secret details key=abc", { status })) as typeof fetch;
      const res = await quick(providerWith(f))(req(ask));
      const body = await res.text();
      expect(body).toMatch(/not available right now/);
      expect(body).not.toMatch(/secret|abc/);
    }
  });

  it("a provider that never answers: the lesson answers after the first-word deadline", async () => {
    const hang = (async (_u: unknown, init?: RequestInit) =>
      new Promise<Response>((_, reject) => init?.signal?.addEventListener("abort", () => reject(Object.assign(new Error("aborted"), { name: "AbortError" }))))) as typeof fetch;
    const t = Date.now();
    const evs = await events(await quick(providerWith(hang), 50)(req(ask)));
    expect(Date.now() - t).toBeLessThan(2000);
    expect(offlineMeta(evs)).toMatchObject({ source: "offline", notice: expect.stringMatching(/taking too long/) });
    expect(text(evs)).toMatch(/percent/i);
  });

  it("even a provider that ignores the stop signal cannot hang the reply", async () => {
    const deaf: TutorProvider = {
      name: "deaf",
      async *stream() {
        await new Promise(() => {});
        yield "never";
      },
    };
    const evs = await events(await quick(deaf, 30)(req(ask)));
    expect(offlineMeta(evs)).toMatchObject({ notice: expect.stringMatching(/taking too long/) });
  });

  it("the provider's own timeout is 'taking too long' too", async () => {
    const slow = (async (_u: unknown, init?: RequestInit) =>
      new Promise<Response>((_, reject) => init?.signal?.addEventListener("abort", () => reject(Object.assign(new Error("t"), { name: "TimeoutError" }))))) as typeof fetch;
    const evs = await events(await quick(providerWith(slow, 20), 5_000)(req(ask)));
    expect(offlineMeta(evs)).toMatchObject({ notice: expect.stringMatching(/taking too long/) });
  });

  it("fallbackNotice in plain words", () => {
    expect(fallbackNotice(new ProviderError("x", 429), false)).toMatch(/busy/);
    expect(fallbackNotice(new ProviderError("x", 503), false)).toMatch(/busy/);
    expect(fallbackNotice(new ProviderError("x", 401), false)).toMatch(/not available/);
    expect(fallbackNotice(new Error("x"), true)).toMatch(/too long/);
  });
});
