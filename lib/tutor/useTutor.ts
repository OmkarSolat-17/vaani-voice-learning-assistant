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

/** No reply at all for this long: answer from the lesson (the server itself gives up after 8 s). */
export const WAIT_FIRST_MS = 15_000;
/** The answer stopped part-way for this long. */
export const WAIT_MORE_MS = 12_000;

export class TutorHttpError extends Error {
  constructor(
    message: string,
    readonly status: number,
  ) {
    super(message);
  }
}

/** What the student hears when the tutor can't answer, in plain words. */
export function failNotice(e: unknown, timedOut: boolean): string {
  if (timedOut) return "The answer is taking too long, so I'm answering from the lesson.";
  if (e instanceof TutorHttpError && e.status === 429) return "You're asking very quickly, so this time I'm answering from the lesson.";
  return "I can't reach the server, so I'm answering from the lesson.";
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

      // Watchdog: a student listening cannot see a spinner, so never wait in silence.
      let watchdog = false;
      let heard = false;
      let timer: ReturnType<typeof setTimeout> | undefined;
      const arm = () => {
        clearTimeout(timer);
        timer = setTimeout(() => {
          watchdog = true;
          ac.abort();
        }, heard ? WAIT_MORE_MS : WAIT_FIRST_MS);
      };
      arm();
      try {
        const res = await fetch("/api/tutor", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          signal: ac.signal,
          body: JSON.stringify({ lessonId: lesson.id, mode, ...opts, history: history.current }),
        });
        if (!res.ok || !res.body) {
          const detail = await res.json().catch(() => null);
          throw new TutorHttpError((detail as { error?: string } | null)?.error ?? `Tutor request failed (${res.status}).`, res.status);
        }
        const reader = res.body.getReader();
        const decoder = new TextDecoder();
        const decode = createEventDecoder();
        const reply: TutorReply = { text: "", kind: "explanation", source: "llm" };
        let finished = false;
        while (!finished) {
          const { done, value } = await reader.read();
          arm();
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
              heard = true;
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
        if (ac.signal.aborted && !watchdog) return null;
        // Network down, server error, too slow or too many questions: answer on-device from the lesson.
        const a = await answerOffline(lesson, { mode, ...opts });
        const notice = failNotice(e, watchdog);
        setError(e instanceof Error && !watchdog ? e.message : notice);
        onText(heard ? ` ... ${notice} ${a.text}` : `${notice} ${a.text}`);
        const reply: TutorReply = { text: a.text, kind: a.kind, source: "offline", notice };
        remember(reply);
        return reply;
      } finally {
        clearTimeout(timer);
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
