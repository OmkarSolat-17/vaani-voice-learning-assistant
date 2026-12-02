"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import type { Lesson } from "@/lib/lessons/types";
import type { ResponseKind, TutorMode } from "./prompts";
import { createEventDecoder, type TutorSource } from "./protocol";
import { currentSettings } from "@/lib/settings/useSettings";

/** Why the tutor answers from the lesson without asking the server, or null to ask it. */
export function localReason(online: boolean, dataSaver: boolean): string | null {
  if (!online) return "You're offline, so I'm answering from the lesson.";
  if (dataSaver) return "Data saver is on, so I'm answering from the lesson.";
  return null;
}

export interface TutorReply {
  text: string;
  kind: ResponseKind;
  source: TutorSource;
  notice?: string;
}

interface Turn {
  role: "user" | "assistant";
  content: string;
}

// Client side of the tutor. Streams structured events from /api/tutor and
// hands text chunks to the caller (for sentence-by-sentence TTS). Supports
// interruption (abort) and falls back to the on-device offline tutor if the
// network or server is unavailable — the lesson never dead-ends.
// The on-device tutor loads on its own, then stays in memory. It is fetched as
// soon as a lesson opens (while online), so it is ready when the network drops.
type OfflineModule = typeof import("./offline");
let offlineMod: Promise<OfflineModule> | null = null;
function loadOffline(): Promise<OfflineModule> {
  offlineMod ??= import("./offline").catch((e) => {
    offlineMod = null; // try again next time
    throw e;
  });
  return offlineMod;
}

/** The on-device answer; never throws (a short honest line if it cannot load). */
async function answerOffline(lesson: Lesson, req: { mode: TutorMode; text?: string; conceptId?: string }) {
  try {
    return (await loadOffline()).offlineAnswer(lesson, req);
  } catch {
    return { kind: "unsupported" as ResponseKind, text: "I can't answer that right now. Say repeat to hear this part again." };
  }
}

export function useTutor(lesson: Lesson) {
  useEffect(() => {
    void loadOffline().catch(() => {});
  }, []);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const history = useRef<Turn[]>([]);
  const controller = useRef<AbortController | null>(null);

  const abort = useCallback(() => {
    controller.current?.abort();
    controller.current = null;
    setBusy(false);
  }, []);

  const ask = useCallback(
    async (
      mode: TutorMode,
      opts: { text?: string; conceptId?: string },
      onText: (chunk: string) => void,
    ): Promise<TutorReply | null> => {
      controller.current?.abort();
      const ac = new AbortController();
      controller.current = ac;
      setBusy(true);
      setError(null);

      const remember = (reply: TutorReply) => {
        if (opts.text) history.current.push({ role: "user", content: opts.text });
        history.current.push({ role: "assistant", content: reply.text });
        history.current = history.current.slice(-6);
      };

      // Offline or data saver: answer at once from the lesson (no waiting for a timeout).
      const local = localReason(navigator.onLine, currentSettings().dataSaver);
      if (local) {
        const a = await answerOffline(lesson, { mode, ...opts });
        onText(`${local} ${a.text}`);
        const reply: TutorReply = { text: a.text, kind: a.kind, source: "offline", notice: local };
        remember(reply);
        if (controller.current === ac) {
          controller.current = null;
          setBusy(false);
        }
        return reply;
      }

      try {
        const res = await fetch("/api/tutor", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          signal: ac.signal,
          body: JSON.stringify({ lessonId: lesson.id, mode, ...opts, history: history.current }),
        });
        if (!res.ok || !res.body) {
          const detail = await res.json().catch(() => null);
          throw new Error((detail as { error?: string } | null)?.error ?? `Tutor request failed (${res.status}).`);
        }
        const reader = res.body.getReader();
        const decoder = new TextDecoder();
        const decode = createEventDecoder();
        const reply: TutorReply = { text: "", kind: "explanation", source: "llm" };
        let finished = false;
        while (!finished) {
          const { done, value } = await reader.read();
          const events = decode(done ? "" : decoder.decode(value, { stream: true }), done);
          for (const ev of events) {
            if (ev.type === "meta") {
              reply.kind = ev.kind;
              reply.source = ev.source;
              if (ev.notice) {
                reply.notice = ev.notice;
                onText(ev.notice + " ");
              }
            } else if (ev.type === "text") {
              reply.text += ev.text;
              onText(ev.text);
            } else if (ev.type === "error") {
              setError(ev.message);
            }
          }
          if (done) finished = true;
        }
        remember(reply);
        return reply;
      } catch (e) {
        if (ac.signal.aborted) return null;
        // Network down / server error: answer on-device from the lesson.
        const a = await answerOffline(lesson, { mode, ...opts });
        const notice = "I can't reach the server, so I'm answering from the lesson.";
        setError(e instanceof Error ? e.message : "Tutor unavailable.");
        onText(`${notice} ${a.text}`);
        const reply: TutorReply = { text: a.text, kind: a.kind, source: "offline", notice };
        remember(reply);
        return reply;
      } finally {
        if (controller.current === ac) {
          controller.current = null;
          setBusy(false);
        }
      }
    },
    [lesson],
  );

  return { ask, abort, busy, error };
}
