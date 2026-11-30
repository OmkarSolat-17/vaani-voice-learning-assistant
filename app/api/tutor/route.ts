import type { NextRequest } from "next/server";
import { createTutorClient, type TutorMessage } from "@/lib/tutor/client";

// Server-only: the LLM key lives here (process.env), never in the browser.
// (Cache Components is enabled in Next 16, so the legacy `runtime`/`dynamic`
// segment configs are omitted; route handlers default to the Node.js runtime
// and become dynamic automatically when they read the request / stream.)

export async function POST(req: NextRequest) {
  const body = (await req.json().catch(() => null)) as { messages?: TutorMessage[] } | null;
  const messages = body?.messages;
  if (!Array.isArray(messages) || messages.length === 0) {
    return new Response("messages required", { status: 400 });
  }

  if (!process.env.LLM_API_KEY) {
    return Response.json(
      { error: "LLM_API_KEY is not set. Copy .env.example to .env.local and add your key." },
      { status: 500 },
    );
  }

  const client = createTutorClient();
  const encoder = new TextEncoder();
  const stream = new ReadableStream<Uint8Array>({
    async start(controller) {
      try {
        for await (const token of client.streamReply(messages)) {
          controller.enqueue(encoder.encode(token));
        }
      } catch (e) {
        controller.enqueue(
          encoder.encode(`\n[error] ${e instanceof Error ? e.message : "tutor error"}`),
        );
      } finally {
        controller.close();
      }
    },
  });

  return new Response(stream, {
    headers: {
      "Content-Type": "text/plain; charset=utf-8",
      "Cache-Control": "no-cache, no-transform",
    },
  });
}
