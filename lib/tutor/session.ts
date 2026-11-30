import type { TutorClient, TutorMessage } from "./client";
import { buildSystemPrompt } from "./prompts";
import type { Lesson } from "@/lib/lessons/types";

// Holds one tutoring conversation: system prompt + rolling history.
// Streams assistant tokens as they arrive so the UI can feed them to TTS
// sentence-by-sentence (never generate-then-speak).
export class TutorSession {
  private messages: TutorMessage[] = [];
  private readonly client: TutorClient;
  private readonly lesson: Lesson;

  constructor(client: TutorClient, lesson: Lesson) {
    this.client = client;
    this.lesson = lesson;
    this.messages.push(buildSystemPrompt(lesson));
  }

  async *reply(userText: string, opts?: { signal?: AbortSignal }): AsyncIterable<string> {
    this.messages.push({ role: "user", content: userText });
    let assistant = "";
    for await (const token of this.client.streamReply(this.messages, opts)) {
      assistant += token;
      yield token;
    }
    if (assistant) this.messages.push({ role: "assistant", content: assistant });
    this.trim();
  }

  private trim(max = 20): void {
    if (this.messages.length > max) {
      const system = this.messages[0];
      this.messages = [system, ...this.messages.slice(this.messages.length - (max - 1))];
    }
  }

  reset(): void {
    this.messages = [buildSystemPrompt(this.lesson)];
  }
}
