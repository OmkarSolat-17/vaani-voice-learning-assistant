// Provider-agnostic LLM tutor client with token streaming.
// Phase 0 ships an OpenAI-compatible implementation (works with OpenAI and many
// others via LLM_BASE_URL). To add Anthropic/Google-native behaviour, implement
// the TutorClient interface and add a case in createTutorClient().

export type TutorRole = "system" | "user" | "assistant";

export interface TutorMessage {
  role: TutorRole;
  content: string;
}

export interface TutorClient {
  readonly provider: string;
  streamReply(
    messages: TutorMessage[],
    opts?: { signal?: AbortSignal },
  ): AsyncIterable<string>;
}

interface OpenAiChunk {
  choices?: { delta?: { content?: string } }[];
}

class OpenAiCompatibleClient implements TutorClient {
  readonly provider: string;

  constructor(
    private readonly baseUrl: string,
    private readonly apiKey: string,
    private readonly model: string,
  ) {
    this.provider = `openai-compatible:${new URL(baseUrl).host}`;
  }

  async *streamReply(
    messages: TutorMessage[],
    opts?: { signal?: AbortSignal },
  ): AsyncIterable<string> {
    if (!this.apiKey) {
      throw new Error("LLM_API_KEY is not set. Configure it in .env.local to enable the tutor.");
    }
    const res = await fetch(`${this.baseUrl.replace(/\/$/, "")}/chat/completions`, {
      method: "POST",
      signal: opts?.signal,
      headers: {
        "Content-Type": "application/json",
        Authorization: `Bearer ${this.apiKey}`,
      },
      body: JSON.stringify({ model: this.model, messages, stream: true, temperature: 0.4 }),
    });
    if (!res.ok || !res.body) {
      const detail = await res.text().catch(() => "");
      throw new Error(`LLM request failed (${res.status}): ${detail.slice(0, 200)}`);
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
          const json = JSON.parse(data) as OpenAiChunk;
          const token = json.choices?.[0]?.delta?.content;
          if (token) yield token;
        } catch {
          // skip keep-alive / partial lines
        }
      }
    }
  }
}

export function createTutorClient(): TutorClient {
  const provider = process.env.LLM_PROVIDER ?? "openai";
  const baseUrl = process.env.LLM_BASE_URL ?? "https://api.openai.com/v1";
  const apiKey = process.env.LLM_API_KEY ?? "";
  const model = process.env.LLM_MODEL ?? "gpt-4o-mini";

  switch (provider) {
    case "openai":
    case "google":
    case "openai-compatible":
      return new OpenAiCompatibleClient(baseUrl, apiKey, model);
    default:
      return new OpenAiCompatibleClient(baseUrl, apiKey, model);
  }
}
