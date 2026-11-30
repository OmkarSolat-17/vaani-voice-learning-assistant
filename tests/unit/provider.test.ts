import { describe, expect, it } from "vitest";
import { MockProvider, OpenAiCompatibleProvider, ProviderError, createTutorProvider } from "@/lib/tutor/client";

async function collect(it: AsyncIterable<string>) {
  let s = "";
  for await (const t of it) s += t;
  return s;
}

function sseResponse(chunks: string[]): Response {
  const body = chunks.map((c) => `data: ${JSON.stringify({ choices: [{ delta: { content: c } }] })}\n\n`).join("") + "data: [DONE]\n\n";
  return new Response(body, { status: 200 });
}

describe("createTutorProvider", () => {
  it("returns null (offline mode) when no key is configured", () => {
    expect(createTutorProvider({})).toBeNull();
    expect(createTutorProvider({ LLM_PROVIDER: "offline", LLM_API_KEY: "x" })).toBeNull();
  });

  it("builds the mock and OpenAI-compatible providers", () => {
    expect(createTutorProvider({ LLM_PROVIDER: "mock" })?.name).toBe("mock");
    expect(createTutorProvider({ LLM_API_KEY: "k" })?.name).toBe("openai-compatible:api.openai.com");
    expect(createTutorProvider({ LLM_PROVIDER: "ollama" })?.name).toBe("openai-compatible:localhost:11434");
  });
});

describe("OpenAiCompatibleProvider", () => {
  it("parses streamed SSE tokens", async () => {
    const p = new OpenAiCompatibleProvider("https://x.test/v1", "k", "m", 1000, async () => sseResponse(["Hel", "lo."]));
    expect(await collect(p.stream([{ role: "user", content: "hi" }]))).toBe("Hello.");
  });

  it("hides provider error bodies", async () => {
    const p = new OpenAiCompatibleProvider("https://x.test/v1", "k", "m", 1000, async () =>
      new Response("secret key sk-123 invalid", { status: 401 }),
    );
    await expect(collect(p.stream([]))).rejects.toThrow(ProviderError);
    await expect(collect(p.stream([]))).rejects.not.toThrow(/sk-123/);
  });

  it("times out slow providers with a friendly error", async () => {
    const slow: typeof fetch = (_u, init) =>
      new Promise((_r, reject) => init?.signal?.addEventListener("abort", () => reject(init.signal!.reason)));
    const p = new OpenAiCompatibleProvider("https://x.test/v1", "k", "m", 30, slow);
    await expect(collect(p.stream([]))).rejects.toThrow(/took too long/);
  });

  it("reports network failures", async () => {
    const p = new OpenAiCompatibleProvider("https://x.test/v1", "k", "m", 1000, async () => {
      throw new TypeError("fetch failed");
    });
    await expect(collect(p.stream([]))).rejects.toThrow(/Could not reach/);
  });
});

describe("MockProvider", () => {
  it("streams a deterministic reply", async () => {
    const text = await collect(new MockProvider(() => "KIND: hint\nTry dividing.").stream([]));
    expect(text).toBe("KIND: hint\nTry dividing.");
  });
});
