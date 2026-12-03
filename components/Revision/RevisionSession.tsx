"use client";

import Link from "next/link";
import { useCallback, useEffect, useRef, useState } from "react";
import type { Misconception } from "@/lib/lessons/types";
import { useAnnouncer } from "@/components/AccessibleUI/Announcer";
import { AnswerInput } from "@/components/Learn/AnswerInput";
import { VoiceStatus, type VoiceState } from "@/components/Learn/VoiceStatus";
import { TranscriptLog, type EntryTone, type TranscriptEntry } from "@/components/Learn/TranscriptLog";
import { useVoice } from "@/lib/speech/useVoice";
import { useSettings } from "@/lib/settings/useSettings";
import { playEarcon, vibrate, type Earcon } from "@/lib/audio/earcons";
import { evaluateAnswer } from "@/lib/quiz/evaluate";
import { COMMAND_HELP, parseCommand, parseConfirmation } from "@/lib/tutor/commands";
import { confirmPrompt, shouldConfirmAnswer } from "@/lib/speech/confirm";
import type { SttAlternative } from "@/lib/speech/types";
import { spellOut } from "@/lib/learning/orientation";
import type { LessonMeta } from "@/lib/learning/recommend";
import { getProgressRepository, getStudentId } from "@/lib/progress/store";
import {
  applyRevisionResult,
  dueCards,
  nextDue,
  revisionInvite,
  whenInWords,
} from "@/lib/learning/revision";
import { buildRevision, type RevisionItem } from "@/lib/learning/revisionSession";

type Phase = "loading" | "ready" | "asking" | "done";

let entryId = 0;

// Daily spaced revision: a few fresh questions on concepts that are due,
// one try each (retrieval practice), then the Leitner box moves.
export function RevisionSession({
  catalog,
  misconceptions,
}: {
  catalog: LessonMeta[];
  misconceptions: Record<string, Misconception[]>;
}) {
  const announce = useAnnouncer();
  const [settings] = useSettings();
  const voice = useVoice(announce, {
    lang: settings.lang,
    rate: settings.rate,
    volume: settings.volume,
    earcons: settings.earcons,
    speechOnDevice: settings.speechOnDevice,
  });
  const [phase, setPhase] = useState<Phase>("loading");
  const [items, setItems] = useState<RevisionItem[]>([]);
  const [index, setIndex] = useState(0);
  const [results, setResults] = useState<boolean[]>([]);
  const [entries, setEntries] = useState<TranscriptEntry[]>([]);
  const [next, setNext] = useState<string | null>(null);
  const headingRef = useRef<HTMLHeadingElement>(null);
  const settingsRef = useRef(settings);
  const lastSpoken = useRef("");
  const pending = useRef<string | null>(null);
  const turnPending = useRef(false);
  const saveQueue = useRef<Promise<void>>(Promise.resolve());
  const st = useRef({ items, index, results });
  useEffect(() => {
    settingsRef.current = settings;
    st.current = { items, index, results };
  });

  // Load what is due.
  useEffect(() => {
    let alive = true;
    const now = new Date().toISOString();
    getProgressRepository()
      .list(getStudentId())
      .catch(() => [])
      .then((rows) => {
        if (!alive) return;
        setItems(buildRevision(dueCards(catalog, rows, now), Math.floor(Math.random() * 2 ** 31)));
        setNext(nextDue(catalog, rows, now));
        setPhase("ready");
      });
    return () => {
      alive = false;
    };
  }, [catalog]);

  const appVoiceOn = () => {
    const s = settingsRef.current;
    return s.autoSpeak && !s.screenReaderMode && voice.ttsSupported !== false;
  };
  const cue = (e: Earcon) => {
    if (settingsRef.current.earcons) playEarcon(e);
    if (settingsRef.current.haptics) vibrate(e);
  };
  const say = useCallback(
    (text: string, opts: { tone?: EntryTone; queue?: boolean; log?: boolean } = {}) => {
      lastSpoken.current = text;
      if (opts.log !== false) setEntries((e) => [...e, { id: ++entryId, role: "tutor" as const, text, tone: opts.tone }].slice(-60));
      const s = settingsRef.current;
      if (s.autoSpeak && !s.screenReaderMode && voice.ttsSupported !== false) voice.speak(text, { queue: opts.queue });
      else announce(text);
    },
    [announce, voice],
  );

  const ask = (i: number, opts: { queue?: boolean; prefix?: string } = {}) => {
    const item = st.current.items[i];
    if (!item) return;
    say(`${opts.prefix ?? ""}Question ${i + 1} of ${st.current.items.length}. Topic: ${item.card.title}. ${item.question.prompt}`, {
      queue: opts.queue,
    });
    if (appVoiceOn()) turnPending.current = true;
    else cue("yourTurn");
  };

  // "Your turn" cue once the question has been spoken.
  const wasSpeaking = useRef(false);
  useEffect(() => {
    const was = wasSpeaking.current;
    wasSpeaking.current = voice.speaking;
    if (was && !voice.speaking && turnPending.current) {
      turnPending.current = false;
      if (settingsRef.current.earcons) playEarcon("yourTurn");
    }
  }, [voice.speaking]);

  const start = () => {
    setPhase("asking");
    setIndex(0);
    setResults([]);
    st.current = { ...st.current, index: 0, results: [] };
    ask(0, { prefix: `${revisionInvite(st.current.items.length)} ` });
    setTimeout(() => headingRef.current?.focus(), 0);
  };

  const finish = async (all: boolean[]) => {
    setPhase("done");
    const right = all.filter(Boolean).length;
    let when = "";
    try {
      await saveQueue.current;
      const now = new Date().toISOString();
      const rows = await getProgressRepository().list(getStudentId());
      const n = nextDue(catalog, rows, now);
      setNext(n);
      if (n) when = ` Your next revision is ${whenInWords(n, now)}.`;
    } catch {
      /* storage unavailable: still finish */
    }
    cue("complete");
    say(`Revision done. You got ${right} of ${all.length} right.${when}`, { tone: "notice", queue: true });
    setTimeout(() => headingRef.current?.focus(), 0);
  };

  const grade = (text: string, skipped = false) => {
    const { items: its, index: i, results: rs } = st.current;
    const item = its[i];
    if (!item) return;
    const mis = misconceptions[item.card.lessonId] ?? [];
    const r = skipped ? null : evaluateAnswer(item.question, text, mis);
    if (r?.empty) return say(r.feedback);
    const correct = Boolean(r?.correct);
    if (correct) {
      cue("correct");
      say(r!.feedback, { tone: "correct" });
    } else {
      cue("incorrect");
      const remediation = mis.find((m) => m.id === r?.misconceptionId)?.remediation;
      say(`${skipped ? "No problem." : "Not quite."} ${remediation ? `${remediation} ` : ""}${item.question.explanation}`, {
        tone: "incorrect",
      });
    }
    // Save mastery and the Leitner box. Queued, so quick answers on two ideas
    // from the same lesson can't overwrite each other.
    const misconceptionId = r?.misconceptionId;
    saveQueue.current = saveQueue.current.then(async () => {
      try {
        const repo = getProgressRepository();
        const rec = await repo.get(item.card.lessonId, getStudentId());
        if (rec) await repo.save(applyRevisionResult(rec, item.card.conceptId, { correct, misconceptionId }, new Date().toISOString()));
      } catch {
        /* keep going even if storage fails */
      }
    });
    const all = [...rs, correct];
    setResults(all);
    st.current = { ...st.current, results: all, index: i + 1 };
    if (i + 1 < its.length) {
      setIndex(i + 1);
      ask(i + 1, { queue: true });
    } else {
      void finish(all);
    }
  };

  const handleInput = (text: string, source: "voice" | "typed", alternatives?: SttAlternative[]) => {
    const t = text.trim();
    if (!t || phase !== "asking") return;
    setEntries((e) => [...e, { id: ++entryId, role: "student" as const, text: t }].slice(-60));
    const item = st.current.items[st.current.index];
    if (!item) return;
    let confirmed = false;
    if (pending.current) {
      const held = pending.current;
      pending.current = null;
      const yn = parseConfirmation(t);
      if (yn === "yes") return void grade(held);
      if (yn === "no") return say("Okay. Say your answer again.");
      confirmed = true;
    }
    const cmd = parseCommand(t, { answering: true });
    switch (cmd.kind) {
      case "answer": {
        if (source === "voice" && !confirmed) {
          const d = shouldConfirmAnswer(item.question, cmd.text, alternatives, misconceptions[item.card.lessonId]);
          if (d.confirm) {
            pending.current = cmd.text;
            cue("notice");
            return say(confirmPrompt(d.heard));
          }
        }
        return void grade(cmd.text);
      }
      case "skip":
        return void grade("", true);
      case "hint":
        return say(`Hint: ${item.question.hints[0] ?? "Think about what you learned in the lesson."}`, { tone: "notice" });
      case "repeat":
        return say(lastSpoken.current, { log: false });
      case "readQuestion":
        return say(item.question.prompt, { log: false });
      case "spell":
        return say(spellOut(item.question.prompt), { tone: "notice" });
      case "where":
        return say(`Revision, question ${st.current.index + 1} of ${st.current.items.length}, on ${item.card.title} from ${item.card.topic}.`);
      case "stop":
        voice.cancelSpeech();
        return voice.listening ? voice.stopListening() : undefined;
      case "help":
        return say(`Say your answer. Or say hint, read the question, spell it, or skip. ${COMMAND_HELP}`);
      case "inHindi":
      case "inGujarati":
      case "inEnglish":
        return say(
          "Revision questions are in English, but you can answer in Hindi or Gujarati. Hindi explanations are inside each lesson: say Hindi mein samjhao there.",
        );
      case "question":
        return say("In revision I only check answers. You can ask questions inside the lesson. Say your answer, or skip.");
      default:
        return say("Say your answer, or say hint or skip.");
    }
  };

  // Finalised speech -> answer.
  const lastResult = useRef(0);
  const handleRef = useRef(handleInput);
  useEffect(() => {
    handleRef.current = handleInput;
  });
  useEffect(() => {
    const r = voice.finalResult;
    if (r && r.id !== lastResult.current) {
      lastResult.current = r.id;
      handleRef.current(r.text, "voice", r.alternatives);
    }
  }, [voice.finalResult]);

  const state: VoiceState = voice.listening ? "listening" : voice.paused ? "paused" : voice.speaking ? "speaking" : "ready";
  const item = items[index];
  const right = results.filter(Boolean).length;

  return (
    <div className="flex flex-col gap-6">
      <h1 className="text-3xl font-bold">Daily revision</h1>

      {phase === "loading" ? <p className="text-muted" role="status">Finding the ideas that are due today…</p> : null}

      {phase === "ready" ? (
        items.length === 0 ? (
          <section className="card flex flex-col gap-3" data-testid="revision-empty">
            <p className="text-lg">No revision due today. Well done!</p>
            {next ? <p>Your next revision is {whenInWords(next, new Date().toISOString())}.</p> : <p>Finish a lesson first, and VaaNi will plan your revision.</p>}
            <p>
              <Link href="/" className="btn btn-primary">
                Back to lessons
              </Link>
            </p>
          </section>
        ) : (
          <section className="card flex flex-col gap-3 border-2 border-accent" data-testid="revision-ready">
            <p className="text-lg">{revisionInvite(items.length)}</p>
            <p className="text-muted">
              Fresh questions with new numbers, one try each. Ideas: {[...new Set(items.map((x) => x.card.title))].join(", ")}.
            </p>
            <p>
              <button type="button" className="btn btn-primary btn-lg" onClick={start}>
                Start revision
              </button>
            </p>
          </section>
        )
      ) : null}

      {phase === "asking" && item ? (
        <>
          <section aria-labelledby="rev-q" className="card flex flex-col gap-2">
            <h2 id="rev-q" ref={headingRef} tabIndex={-1} className="text-xl font-semibold">
              Question {index + 1} of {items.length}: {item.card.title}
            </h2>
            <p className="text-sm text-muted">{item.card.topic}</p>
            <p className="text-lg" data-testid="revision-prompt">
              {item.question.prompt}
            </p>
          </section>
          <VoiceStatus state={state} transcript={voice.listening ? voice.transcript : undefined} />
          <AnswerInput
            answering
            listening={voice.listening}
            micAvailable={voice.sttSupported === true}
            onSubmit={(t) => handleInput(t, "typed")}
            onToggleMic={() => (voice.listening ? voice.stopListening() : voice.startListening())}
            onPushToTalk={(down) => {
              if (down && !voice.listening) voice.startListening();
              else if (!down && voice.listening) voice.stopListening();
            }}
          />
        </>
      ) : null}

      {phase === "done" ? (
        <section aria-labelledby="rev-done" className="card flex flex-col gap-3" data-testid="revision-done">
          <h2 id="rev-done" ref={headingRef} tabIndex={-1} className="text-xl font-semibold">
            Revision done: {right} of {results.length} right
          </h2>
          {next ? <p>Your next revision is {whenInWords(next, new Date().toISOString())}.</p> : null}
          <p className="flex flex-wrap gap-2">
            <Link href="/" className="btn btn-primary">
              Continue learning
            </Link>
            <Link href="/progress" className="btn">
              See my progress
            </Link>
          </p>
        </section>
      ) : null}

      {entries.length ? <TranscriptLog entries={entries} /> : null}
    </div>
  );
}
