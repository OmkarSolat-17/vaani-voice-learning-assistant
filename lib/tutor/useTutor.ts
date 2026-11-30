"use client";

import { useCallback, useRef, useState } from "react";
import type { TutorMessage } from "@/lib/tutor/client";

// Client-side tutor session: keeps the conversation history and streams the
// assistant's reply from the /api/tutor route (which holds the LLM key).
// `onToken` is called for each streamed chunk so the UI can feed it to TTS.
export function useTutor(initialSystem: TutorMessage) {
  const [messages, setMessages] = useState<TutorMessage[]>([initialSystem]);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const lastAssistant = useRef("");

  const ask = useCallback(
    async (text: string, onToken: (t: string) => void) => {
      setError(null);
      const next = [...messages, { role: "user" as const, content: text }];
      setMessages(next);
      setBusy(true);
      try {
        const res = await fetch("/api/tutor", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ messages: next }),
        });
        if (!res.ok || !res.body) {
          const detail = await res.text().catch(() => "");
          throw new Error(detail || `Request failed (${res.status})`);
        }
        const reader = res.body.getReader();
        const decoder = new TextDecoder();
        let acc = "";
        while (true) {
          const { done, value } = await reader.read();
          if (done) break;
          const chunk = decoder.decode(value, { stream: true });
          acc += chunk;
          onToken(chunk);
        }
        lastAssistant.current = acc;
        setMessages([...next, { role: "assistant" as const, content: acc }]);
      } catch (e) {
        setError(e instanceof Error ? e.message : "Tutor error");
      } finally {
        setBusy(false);
      }
    },
    [messages],
  );

  const repeat = useCallback(() => lastAssistant.current, []);

  const simplify = useCallback(
    async (onToken: (t: string) => void) => {
      return ask(
        "Please explain that again, more simply, using an everyday example a school student would understand.",
        onToken,
      );
    },
    [ask],
  );

  return { ask, repeat, simplify, busy, error };
}
