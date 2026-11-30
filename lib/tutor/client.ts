// Provider-independent LLM access with token streaming (server-side only —
// API keys are read from process.env and never reach the browser).
//
// LLM_PROVIDER:
//   openai | openai-compatible | google | groq | openrouter | ollama
//       -> any OpenAI-compatible /chat/completions endpoint (LLM_BASE_URL)
//   mock    -> deterministic fake provider for tests and demos (no network)
//   offline -> no LLM; VaaNi answers from the lesson content only
//
// To add a native provider (e.g. Anthropic Messages API), implement
// TutorProvider and add a case in createTutorProvider().

export type TutorRole = "system" | "user" | "assistant";

export interface TutorMessage {
  role: TutorRole;
  content: string;
}

export interface TutorProvider {
  readonly name: string;
  stream(messages: TutorMessage[], opts?: { signal?: AbortSignal }): AsyncIterable<string>;
}

export class ProviderError extends Error {
  constructor(
    message: string,
    readonly status?: number,
  ) {
    super(message);
    this.name = "ProviderError";
  }
}

interface OpenAiChunk {
  choices?: { delta?: { content?: string } }[];
}

function withTimeout(signal: AbortSignal | undefined, ms: number): AbortSignal {
  const timeout = AbortSignal.timeout(ms);
  return signal ? AbortSignal.any([signal, timeout]) : timeout;
}

export class OpenAiCompatibleProvider implements TutorProvider {
  readonly name: string;

  constructor(
    private readonly baseUrl: string,
    private readonly apiKey: string,
    private readonly model: string,
    private readonly timeoutMs = 20_000,
    private readonly fetchImpl: typeof fetch = fetch,
  ) {
    this.name = `openai-compatible:${new URL(baseUrl).host}`;
  }

  async *stream(messages: TutorMessage[], opts?: { signal?: AbortSignal }): AsyncIterable<string> {
    let res: Response;
    try {
      res = await this.fetchImpl(`${this.baseUrl.replace(/\/$/, "")}/chat/completions`, {
        method: "POST",
        signal: withTimeout(opts?.signal, this.timeoutMs),
        headers: {
          "Content-Type": "application/json",
          ...(this.apiKey ? { Authorization: `Bearer ${this.apiKey}` } : {}),
        },
        body: JSON.stringify({ model: this.model, messages, stream: true, temperature: 0.3, max_tokens: 400 }),
      });
    } catch (e) {
      const name = (e as Error)?.name;
      if (name === "TimeoutError") throw new ProviderError("The AI tutor took too long to respond.");
      if (name === "AbortError") throw e;
      throw new ProviderError("Could not reach the AI tutor service.");
    }
    if (!res.ok || !res.body) {
      // Never forward provider error bodies to the client (may echo keys/ids).
      throw new ProviderError(`AI tutor service error (${res.status}).`, res.status);
    }

    const reader = res.body.getReader();
    const decoder = new TextDecoder();
    let buffer = "";
    while (true) {
      const { done, value } = await reader.read();
      if (done) break;
      buffer += decoder.decode(value, { stream: true });
      const lines = buffer.split("\n");
      buffer = lines.pop() ?? "";
      for (const line of lines) {
        const trimmed = line.trim();
        if (!trimmed.startsWith("data:")) continue;
        const data = trimmed.slice(5).trim();
        if (data === "[DONE]") return;
        try {
          const token = (JSON.parse(data) as OpenAiChunk).choices?.[0]?.delta?.content;
          if (token) yield token;
        } catch {
          // skip keep-alive / partial lines
        }
      }
    }
  }
}

/** Deterministic provider for tests, CI and offline demos. */
export class MockProvider implements TutorProvider {
  readonly name = "mock";
  constructor(private readonly reply?: (messages: TutorMessage[]) => string) {}

  async *stream(messages: TutorMessage[]): AsyncIterable<string> {
    const last = messages[messages.length - 1]?.content ?? "";
    const asked = /<student>([\s\S]*?)<\/student>/.exec(last)?.[1]?.trim();
    const text =
      this.reply?.(messages) ??
      `KIND: explanation\nThis is a mock tutor reply for testing. ${
        asked ? `You asked: ${asked.replace(/\s+/g, " ")}` : "You asked for another explanation."
      } Set LLM_PROVIDER to openai or ollama for real answers.`;
    for (const word of text.split(/(?<=\s)/)) yield word;
  }
}

export type ProviderEnv = Record<string, string | undefined>;

/**
 * Returns the configured provider, or null when no LLM is configured — the
 * tutor then answers from lesson content only (offline mode).
 */
export function createTutorProvider(env: ProviderEnv = process.env): TutorProvider | null {
  const provider = (env.LLM_PROVIDER ?? "openai").toLowerCase();
  const timeout = Number(env.LLM_TIMEOUT_MS) || 20_000;
  switch (provider) {
    case "mock":
      return new MockProvider();
    case "offline":
    case "none":
      return null;
    case "ollama":
      return new OpenAiCompatibleProvider(
        env.LLM_BASE_URL ?? "http://localhost:11434/v1",
        env.LLM_API_KEY ?? "",
        env.LLM_MODEL ?? "llama3.1",
        timeout,
      );
    default: {
      if (!env.LLM_API_KEY) return null;
      return new OpenAiCompatibleProvider(
        env.LLM_BASE_URL ?? "https://api.openai.com/v1",
        env.LLM_API_KEY,
        env.LLM_MODEL ?? "gpt-4o-mini",
        timeout,
      );
    }
  }
}
