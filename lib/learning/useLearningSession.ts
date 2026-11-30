"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import type { Lesson, Question } from "@/lib/lessons/types";
import { useAnnouncer } from "@/components/AccessibleUI/Announcer";
import type { EntryTone, TranscriptEntry } from "@/components/Learn/TranscriptLog";
import { useVoice } from "@/lib/speech/useVoice";
import { takeSentences } from "@/lib/speech/sentences";
import { useTutor } from "@/lib/tutor/useTutor";
import type { TutorMode } from "@/lib/tutor/prompts";
import { COMMAND_HELP, parseCommand, parseConfirmation } from "@/lib/tutor/commands";
import { evaluateAnswer } from "@/lib/quiz/evaluate";
import { offlineAnswer } from "@/lib/tutor/offline";
import { useSettings } from "@/lib/settings/useSettings";
import { clampRate, clampVolume } from "@/lib/settings/settings";
import { playEarcon, vibrate, type Earcon } from "@/lib/audio/earcons";
import { shortcutHelpText } from "@/lib/a11y/shortcuts";
import type { SttAlternative } from "@/lib/speech/types";
import { confirmPrompt, shouldConfirmAnswer } from "@/lib/speech/confirm";
import { isGeneratedId } from "@/lib/practice/generators";
import { contextHelp, orientationText, spellOut } from "./orientation";
import { breakMessage, shouldOfferBreak } from "./breaks";
import {
  adhocCheck,
  canRetry,
  conceptOf,
  currentQuestion,
  gotoQuiz,
  isAnswering,
  morePractice,
  nextStep,
  previousStep,
  targetedFollowUp,
  retry,
  startFlow,
  type LessonStep,
} from "./flow";
import { lessonMastery, recordAttempt, type MasteryMap } from "./mastery";
import { recommendNext, type LessonMeta, type Recommendation } from "./recommend";
import { getProgressRepository, getStudentId } from "@/lib/progress/store";
import { migrateProgress, newProgress, type LessonProgressV2 } from "@/lib/progress/model";

// The Adaptive Voice Learning Loop:
//
//   listen to a grounded explanation -> ask (voice or keyboard) -> intent +
//   misconception detection -> simpler explanation / example -> short
//   verification question -> deterministic evaluation -> mastery update ->
//   targeted remediation or next step -> saved after every step (resume).
//
// Grading and mastery are deterministic. The LLM (when available) only
// explains and answers questions, grounded in the lesson; without it the
// offline tutor answers from the lesson text.

interface SessionState {
  step: LessonStep;
  started: boolean;
  concepts: MasteryMap;
  quizScores: { questionId: string; correct: boolean }[];
  asked: string[];
  /** Hints revealed per question id in this run. */
  hints: Record<string, number>;
  entries: TranscriptEntry[];
  startedAt: string;
  completed: boolean;
}

export interface SessionSummary {
  correct: number;
  total: number;
  mastered: number;
  concepts: number;
  needsRevision: string[];
  recommendation: Recommendation | null;
}

let entryId = 0;

/** "What is a percentage?" stays as is; "Percent of a number" gets a full stop. */
const withStop = (t: string) => (/[.?!:]$/.test(t.trim()) ? t.trim() : `${t.trim()}.`);

/** Seed for a generated question (read in event handlers, never during render). */
function newSeed(): number {
  return Math.floor(Math.random() * 2 ** 31);
}

export function useLearningSession(lesson: Lesson, catalog: LessonMeta[]) {
  const announce = useAnnouncer();
  const [settings, updateSettings] = useSettings();
  const voice = useVoice(announce, {
    lang: settings.lang,
    rate: settings.rate,
    volume: settings.volume,
    earcons: settings.earcons,
  });
  const tutor = useTutor(lesson);

  const [s, setS] = useState<SessionState>(() => ({
    step: startFlow(),
    started: false,
    concepts: {},
    quizScores: [],
    asked: [],
    hints: {},
    entries: [],
    // Set when the lesson starts (reading the clock during render would break
    // the static prerender under Cache Components).
    startedAt: "",
    completed: false,
  }));
  const sRef = useRef(s);
  const update = useCallback((fn: (prev: SessionState) => SessionState) => {
    const next = fn(sRef.current);
    sRef.current = next;
    setS(next);
    return next;
  }, []);

  const [loaded, setLoaded] = useState(false);
  const [saved, setSaved] = useState<LessonProgressV2 | null>(null);
  const [persistent, setPersistent] = useState(true);
  const [summary, setSummary] = useState<SessionSummary | null>(null);

  const settingsRef = useRef(settings);
  const lastSpoken = useRef("");
  useEffect(() => {
    settingsRef.current = settings;
  });

  // ---------- output ----------

  const cue = useCallback((e: Earcon) => {
    if (settingsRef.current.earcons) playEarcon(e);
    if (settingsRef.current.haptics) vibrate(e);
  }, []);

  const addEntry = useCallback(
    (e: Omit<TranscriptEntry, "id">) => {
      const id = ++entryId;
      update((p) => ({ ...p, entries: [...p.entries, { ...e, id }].slice(-100) }));
      return id;
    },
    [update],
  );

  const ttsOk = useRef<boolean | null>(null);
  useEffect(() => {
    ttsOk.current = voice.ttsSupported;
  }, [voice.ttsSupported]);
  /** App voice on? Off in screen-reader mode, when auto-speak is off, or without TTS. */
  const appVoiceOn = useCallback(
    () => settingsRef.current.autoSpeak && !settingsRef.current.screenReaderMode && ttsOk.current !== false,
    [],
  );

  /** Speak (or announce, in screen-reader mode) and add to the transcript. */
  const say = useCallback(
    (text: string, opts: { tone?: EntryTone; queue?: boolean; log?: boolean } = {}) => {
      if (!text.trim()) return;
      lastSpoken.current = text;
      if (opts.log !== false) addEntry({ role: "tutor", text, tone: opts.tone, source: "lesson" });
      if (appVoiceOn()) voice.speak(text, { queue: opts.queue });
      else announce(text);
    },
    [addEntry, announce, appVoiceOn, voice],
  );

  // ---------- presenting steps ----------

  const stepText = useCallback(
    (step: LessonStep, st: SessionState): string => {
      switch (step.kind) {
        case "welcome":
          return `Welcome to ${lesson.topic}. In this lesson you will learn to: ${lesson.objectives
            .map((o) => o.replace(/\.$/, ""))
            .join("; ")}. Say next, or press N, to begin. You can ask me a question at any time.`;
        case "section": {
          const sec = lesson.sections[step.index];
          const tip = step.index === 0 ? " Say next to continue, or ask me anything." : "";
          return `${withStop(sec.title)} ${sec.narration}${tip}`;
        }
        case "check": {
          const q = currentQuestion(step, lesson);
          return `Quick check. ${q?.prompt ?? ""}`;
        }
        case "practice": {
          const q = lesson.practice[step.index];
          return `Practice ${step.index + 1} of ${lesson.practice.length}. ${q?.prompt ?? ""}`;
        }
        case "quiz": {
          const q = lesson.quiz[step.index];
          return `Question ${step.index + 1} of ${lesson.quiz.length}. ${q?.prompt ?? ""}`;
        }
        case "summary": {
          const correct = st.quizScores.filter((x) => x.correct).length;
          return `That's the end of ${lesson.topic}. You answered ${correct} of ${lesson.quiz.length} quiz questions correctly.`;
        }
      }
    },
    [lesson],
  );

  // "Your turn" cue: played once VaaNi has finished asking a question (or at
  // once in screen-reader mode, where the reader speaks instead).
  const turnPending = useRef(false);
  const sessionStartMs = useRef<number | null>(null);
  const lastBreakMs = useRef<number | null>(null);

  const present = useCallback(
    (step: LessonStep, opts: { prefix?: string; queue?: boolean } = {}) => {
      let suffix = "";
      if (step.kind === "section" && sessionStartMs.current !== null) {
        const now = Date.now();
        if (shouldOfferBreak(sessionStartMs.current, now, lastBreakMs.current)) {
          lastBreakMs.current = now;
          suffix = ` ${breakMessage(sessionStartMs.current, now)}`;
        }
      }
      say(`${opts.prefix ?? ""}${stepText(step, sRef.current)}${suffix}`, { queue: opts.queue });
      if (isAnswering(step)) {
        if (appVoiceOn()) turnPending.current = true;
        else cue("yourTurn");
      }
    },
    [appVoiceOn, cue, say, stepText],
  );

  // ---------- persistence ----------

  // The revision schedule belongs to the revision queue; lesson saves keep it.
  const reviewRef = useRef<LessonProgressV2["review"]>(undefined);

  const buildRecord = useCallback(
    (st: SessionState): LessonProgressV2 => ({
      ...newProgress(lesson.id, getStudentId(), st.startedAt),
      position: st.step,
      completed: st.completed,
      completedSections: lesson.sections
        .filter((_, i) => st.completed || (st.step.kind === "section" ? i < st.step.index : st.step.kind !== "welcome"))
        .map((x) => x.id),
      concepts: st.concepts,
      quizScores: st.quizScores,
      asked: st.asked,
      review: reviewRef.current,
      startedAt: st.startedAt,
      lastVisited: new Date().toISOString(),
    }),
    [lesson],
  );

  // Load saved progress (resume) once.
  useEffect(() => {
    let alive = true;
    const repo = getProgressRepository();
    repo
      .get(lesson.id, getStudentId())
      .then((raw) => {
        if (!alive) return;
        const rec = raw ? migrateProgress(raw, lesson) : null;
        reviewRef.current = rec?.review;
        setSaved(rec);
        if (rec) update((p) => ({ ...p, concepts: rec.concepts }));
      })
      .catch(() => undefined)
      .finally(() => {
        if (!alive) return;
        setPersistent(repo.persistent);
        setLoaded(true);
      });
    return () => {
      alive = false;
    };
  }, [lesson, update]);

  // Save after every meaningful change once the lesson has started.
  useEffect(() => {
    if (!s.started) return;
    const repo = getProgressRepository();
    repo
      .save(buildRecord(s))
      .then(() => setPersistent(repo.persistent))
      .catch(() => setPersistent(false));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [s.started, s.step, s.concepts, s.quizScores, s.asked, s.completed]);

  // ---------- transitions ----------

  const finish = useCallback(
    async (st: SessionState) => {
      cue("complete");
      const correct = st.quizScores.filter((x) => x.correct).length;
      const m = lessonMastery(lesson, st.concepts);
      const repo = getProgressRepository();
      let rec: Recommendation | null = null;
      try {
        await repo.save(buildRecord(st));
        const all = await repo.list(getStudentId());
        rec = recommendNext(catalog, all);
      } catch {
        rec = recommendNext(catalog, [{ ...buildRecord(st) }]);
      }
      const weak = lesson.concepts.filter((c) => m.needsRevision.includes(c.id)).map((c) => c.title);
      setSummary({
        correct,
        total: lesson.quiz.length,
        mastered: m.mastered,
        concepts: m.total,
        needsRevision: m.needsRevision,
        recommendation: rec,
      });
      const parts = [
        stepText({ kind: "summary" }, st),
        `You have mastered ${m.mastered} of ${m.total} concepts.`,
        weak.length ? `${weak.join(" and ")} could use a little more practice. Say more practice for new questions.` : "",
        rec ? `What next? ${rec.reason}` : "",
        repo.persistent ? "Your progress is saved." : "",
      ];
      say(parts.filter(Boolean).join(" "), { tone: "notice", queue: true });
    },
    [buildRecord, catalog, cue, lesson, say, stepText],
  );

  const goTo = useCallback(
    (step: LessonStep, opts: { present?: boolean; queue?: boolean; prefix?: string } = {}) => {
      const st = update((p) => ({ ...p, step, completed: p.completed || step.kind === "summary" }));
      // Returning silently to the summary (after extra practice) must not
      // re-read the whole summary.
      if (step.kind === "summary" && opts.present !== false) void finish(st);
      else if (opts.present !== false) present(step, { queue: opts.queue, prefix: opts.prefix });
    },
    [finish, present, update],
  );

  const advance = useCallback(
    (opts: { queue?: boolean } = {}) => {
      const st = sRef.current;
      const next = nextStep(st.step, lesson, new Set(st.asked));
      if (st.step.kind === "check" && st.step.adhoc) {
        // Return to where the student was. Re-ask an open question; otherwise
        // don't re-read the section, just offer to continue.
        if (isAnswering(next)) {
          goTo(next, { queue: true, prefix: "Back to the question. " });
        } else {
          goTo(next, { present: false });
          const extra = isGeneratedId(st.step.questionId);
          say(
            next.kind === "summary"
              ? "Say another one for more practice, or go back to review."
              : extra
                ? "Say another one for more practice, or next to carry on."
                : "Say next when you're ready to continue.",
            { queue: true },
          );
        }
        return;
      }
      goTo(next, { queue: opts.queue });
    },
    [goTo, lesson, say],
  );

  // ---------- tutor (LLM or offline) ----------

  const runTutor = useCallback(
    async (mode: TutorMode, text?: string) => {
      const st = sRef.current;
      const conceptId = conceptOf(st.step, lesson);
      voice.cancelSpeech();
      cue("thinking");
      const id = addEntry({ role: "tutor", text: "", source: "llm" });
      let buffer = "";
      let full = "";
      const speakNow = appVoiceOn();
      const reply = await tutor.ask(mode, { text, conceptId }, (chunk) => {
        full += chunk;
        update((p) => ({ ...p, entries: p.entries.map((e) => (e.id === id ? { ...e, text: full } : e)) }));
        if (speakNow) {
          buffer += chunk;
          const { sentences, rest } = takeSentences(buffer);
          sentences.forEach((x) => voice.speak(x, { queue: true }));
          buffer = rest;
        }
      });
      if (!reply) return; // interrupted
      if (speakNow && buffer.trim()) voice.speak(buffer.trim(), { queue: true });
      if (!speakNow) announce(full);
      lastSpoken.current = full;
      update((p) => ({
        ...p,
        entries: p.entries.map((e) =>
          e.id === id ? { ...e, text: full.trim(), source: reply.source === "llm" ? "llm" : "lesson" } : e,
        ),
      }));

      // Adaptive loop: verify understanding after an explanation.
      if (reply.kind !== "unsupported") {
        const now = sRef.current;
        const check = adhocCheck(now.step, lesson, new Set(now.asked));
        if (check) {
          update((p) => ({ ...p, step: check }));
          say(`Let's check you've got it. ${currentQuestion(check, lesson)?.prompt ?? ""}`, { queue: true });
        }
      }
    },
    [addEntry, announce, appVoiceOn, cue, lesson, say, tutor, update, voice],
  );

  // ---------- answering ----------

  const answer = useCallback(
    (text: string) => {
      const st = sRef.current;
      const q = currentQuestion(st.step, lesson);
      if (!q) return;
      const r = evaluateAnswer(q, text, lesson.misconceptions);
      if (r.empty) {
        say(r.feedback);
        return;
      }
      const hintUsed = (st.hints[q.id] ?? 0) > 0;
      const concepts = recordAttempt(st.concepts, q.conceptId, {
        correct: r.correct,
        hintUsed,
        misconceptionId: r.misconceptionId,
        at: new Date().toISOString(),
      });
      update((p) => ({
        ...p,
        concepts,
        asked: p.asked.includes(q.id) ? p.asked : [...p.asked, q.id],
        quizScores:
          p.step.kind === "quiz" ? [...p.quizScores.filter((x) => x.questionId !== q.id), { questionId: q.id, correct: r.correct }] : p.quizScores,
      }));

      if (r.correct) {
        cue("correct");
        say(r.feedback, { tone: "correct" });
        advance({ queue: true });
        return;
      }

      cue("incorrect");
      const remediation = lesson.misconceptions.find((m) => m.id === r.misconceptionId)?.remediation;
      if (canRetry(st.step)) {
        const hintIdx = st.hints[q.id] ?? 0;
        const help = remediation ?? q.hints[hintIdx] ?? "Think about the explanation again.";
        update((p) => ({ ...p, step: retry(p.step), hints: remediation ? p.hints : { ...p.hints, [q.id]: hintIdx + 1 } }));
        say(`Not quite. ${help} Try again: ${q.prompt}`, { tone: "incorrect" });
        if (appVoiceOn()) turnPending.current = true;
        return;
      }

      const explanation = remediation ? `${remediation} ${q.explanation}` : q.explanation;
      say(`Not quite. ${explanation}`, { tone: "incorrect" });
      // Same mistake, new numbers: one more question that can reveal it again.
      if (r.misconceptionId) {
        const then = nextStep(st.step, lesson, new Set(sRef.current.asked));
        const follow = targetedFollowUp(st.step, lesson, q.id, r.misconceptionId, then, newSeed());
        if (follow) {
          goTo(follow, { queue: true, prefix: "Let's try one more like that, with new numbers. " });
          return;
        }
      }
      // Targeted follow-up when the concept now needs revision.
      if (st.step.kind === "check" && concepts[q.conceptId]?.status === "needs-revision") {
        const simple = offlineAnswer(lesson, { mode: "simplify", conceptId: q.conceptId }).text;
        say(`Let's look at it another way. ${simple}`, { tone: "notice", queue: true });
      }
      advance({ queue: true });
    },
    [advance, appVoiceOn, cue, goTo, lesson, say, update],
  );

  const skip = useCallback(() => {
    const st = sRef.current;
    const q = currentQuestion(st.step, lesson);
    if (!q) return advance();
    update((p) => ({
      ...p,
      concepts: recordAttempt(p.concepts, q.conceptId, { correct: false, at: new Date().toISOString() }),
      asked: p.asked.includes(q.id) ? p.asked : [...p.asked, q.id],
      quizScores: p.step.kind === "quiz" ? [...p.quizScores, { questionId: q.id, correct: false }] : p.quizScores,
    }));
    say(`No problem. ${q.explanation}`, { tone: "notice" });
    advance({ queue: true });
  }, [advance, lesson, say, update]);

  const hint = useCallback(() => {
    const st = sRef.current;
    const q: Question | undefined = currentQuestion(st.step, lesson);
    if (!q) {
      void runTutor("example");
      return;
    }
    const idx = st.hints[q.id] ?? 0;
    const h = q.hints[idx] ?? q.hints.at(-1) ?? "Think about the explanation we just heard.";
    update((p) => ({ ...p, hints: { ...p.hints, [q.id]: idx + 1 } }));
    say(`Hint: ${h}`, { tone: "notice" });
  }, [lesson, runTutor, say, update]);

  // ---------- commands ----------

  const stop = useCallback(() => {
    tutor.abort();
    voice.cancelSpeech();
    if (voice.listening) voice.stopListening();
  }, [tutor, voice]);

  const setRate = useCallback(
    (delta: number) => {
      const rate = clampRate(settingsRef.current.rate + delta);
      updateSettings({ rate });
      announce(`Speed ${rate.toFixed(1)}.`);
    },
    [announce, updateSettings],
  );

  const setVolume = useCallback(
    (delta: number) => {
      const volume = clampVolume(settingsRef.current.volume + delta);
      updateSettings({ volume });
      const msg =
        delta > 0 && volume >= 1
          ? "This is the loudest I can speak. Turn up your device volume for more."
          : `Volume ${Math.round(volume * 100)} percent.`;
      // Speak at the new volume so the student hears the change.
      if (appVoiceOn()) voice.speak(msg, { volume });
      else announce(msg);
    },
    [announce, appVoiceOn, updateSettings, voice],
  );

  const back = useCallback(() => {
    const prev = previousStep(sRef.current.step, lesson);
    if (!prev) return say("This is the start of the lesson. Say next to begin.");
    goTo(prev, { prefix: "Going back. " });
  }, [goTo, lesson, say]);

  const whereAmI = useCallback(() => {
    say(orientationText(sRef.current.step, lesson, catalog), { tone: "notice" });
  }, [catalog, lesson, say]);

  const readQuestion = useCallback(() => {
    const st = sRef.current;
    const q = currentQuestion(st.step, lesson);
    say(q ? q.prompt : stepText(st.step, st), { log: false });
  }, [lesson, say, stepText]);

  const spell = useCallback(() => {
    const q = currentQuestion(sRef.current.step, lesson);
    const source = q?.prompt ?? lastSpoken.current;
    if (!/\d/.test(source)) return say("There are no numbers to spell out here.", { log: false });
    say(spellOut(source), { tone: "notice" });
  }, [lesson, say]);

  // Misheard-answer confirmation: a wrong-sounding answer waits here until
  // the student says yes (grade it), no, or gives a new answer.
  const pendingAnswer = useRef<{ text: string; questionId: string } | null>(null);

  const more = useCallback(() => {
    const st = sRef.current;
    // From the summary, practise the weakest concept.
    const weakest =
      st.step.kind === "summary" ? (lessonMastery(lesson, st.concepts).needsRevision[0] ?? undefined) : undefined;
    const step = morePractice(st.step, lesson, newSeed(), weakest);
    if (!step) return say("I don't have extra practice for this part yet.");
    goTo(step, { prefix: "Here's a new one. " });
  }, [goTo, lesson, say]);

  const repeat = useCallback(() => {
    const text = lastSpoken.current || stepText(sRef.current.step, sRef.current);
    say(text, { log: false });
  }, [say, stepText]);

  const handleInput = useCallback(
    (text: string, source: "voice" | "typed", alternatives?: SttAlternative[]) => {
      const t = text.trim();
      if (!t) return;
      addEntry({ role: "student", text: t });
      const st = sRef.current;
      if (!st.started) return;

      const q = currentQuestion(st.step, lesson);
      const pending = pendingAnswer.current;
      let confirmed = false;
      if (pending) {
        pendingAnswer.current = null;
        if (q?.id === pending.questionId) {
          const yn = parseConfirmation(t);
          if (yn === "yes") return answer(pending.text);
          if (yn === "no") return say("Okay. Say your answer again.");
          // Anything else is a fresh answer (graded as heard) or a command.
          confirmed = true;
        }
      }

      const cmd = parseCommand(t, { answering: isAnswering(st.step) });
      switch (cmd.kind) {
        case "answer":
          if (q && source === "voice" && !confirmed) {
            const d = shouldConfirmAnswer(q, cmd.text, alternatives, lesson.misconceptions);
            if (d.confirm) {
              pendingAnswer.current = { text: cmd.text, questionId: q.id };
              cue("notice");
              return say(confirmPrompt(d.heard));
            }
          }
          return answer(cmd.text);
        case "question":
          return void runTutor("ask", cmd.text);
        case "simplify":
          return void runTutor("simplify");
        case "example":
          return void runTutor("example");
        case "hint":
          return hint();
        case "skip":
          return skip();
        case "next":
          return isAnswering(st.step) ? skip() : advance();
        case "repeat":
          return repeat();
        case "quiz":
          return st.step.kind === "quiz" ? undefined : goTo(gotoQuiz(lesson));
        case "stop":
          return stop();
        case "pause":
          return voice.pauseSpeech();
        case "resume":
          return voice.resumeSpeech();
        case "help": {
          const now = contextHelp(st.step);
          return say(
            source === "typed"
              ? `${now} ${COMMAND_HELP} ${shortcutHelpText(settingsRef.current.shortcutKeys)}`
              : `${now} ${COMMAND_HELP}`,
          );
        }
        case "slower":
          return setRate(-0.1);
        case "faster":
          return setRate(0.1);
        case "back":
          return back();
        case "where":
          return whereAmI();
        case "readQuestion":
          return readQuestion();
        case "spell":
          return spell();
        case "louder":
          return setVolume(0.2);
        case "quieter":
          return setVolume(-0.2);
        case "more":
          return more();
      }
    },
    [
      addEntry,
      advance,
      answer,
      back,
      cue,
      goTo,
      hint,
      lesson,
      more,
      readQuestion,
      repeat,
      runTutor,
      say,
      setRate,
      setVolume,
      skip,
      spell,
      stop,
      voice,
      whereAmI,
    ],
  );

  // Route finalised speech to the session.
  const lastResult = useRef(0);
  useEffect(() => {
    const r = voice.finalResult;
    if (r && r.id !== lastResult.current) {
      lastResult.current = r.id;
      handleInput(r.text, "voice", r.alternatives);
    }
  }, [voice.finalResult, handleInput]);

  // Hands-free (experimental): listen again when VaaNi finishes speaking.
  const voiceRef = useRef(voice);
  const busyRef = useRef(tutor.busy);
  useEffect(() => {
    voiceRef.current = voice;
    busyRef.current = tutor.busy;
  });
  const wasSpeaking = useRef(false);
  useEffect(() => {
    const was = wasSpeaking.current;
    wasSpeaking.current = voice.speaking;
    if (!was || voice.speaking) return;
    if (turnPending.current && isAnswering(sRef.current.step)) {
      turnPending.current = false;
      cue("yourTurn");
    }
    const t = setTimeout(() => {
      const st = sRef.current;
      const v = voiceRef.current;
      if (!settingsRef.current.handsFree || !st.started || st.step.kind === "summary") return;
      if (v.speaking || v.listening || busyRef.current || !v.sttSupported) return;
      v.startListening();
    }, 450);
    return () => clearTimeout(t);
  }, [voice.speaking, cue]);

  // ---------- starting ----------

  const begin = useCallback(
    (step: LessonStep, opts: { fresh: boolean; prefix?: string }) => {
      setSummary(null);
      const base = sRef.current;
      update(() => ({
        ...base,
        started: true,
        step,
        completed: false,
        quizScores: opts.fresh ? [] : (saved?.quizScores ?? []),
        asked: opts.fresh ? [] : (saved?.asked ?? []),
        hints: {},
        startedAt: opts.fresh || !saved ? new Date().toISOString() : saved.startedAt,
      }));
      sessionStartMs.current = Date.now();
      lastBreakMs.current = null;
      present(step, { prefix: opts.prefix });
    },
    [present, saved, update],
  );

  const startFresh = useCallback(() => begin(startFlow(), { fresh: true }), [begin]);
  const resume = useCallback(() => {
    if (!saved) return startFresh();
    begin(saved.position, { fresh: false, prefix: "Welcome back. Let's continue. " });
  }, [begin, saved, startFresh]);
  const reviseConcept = useCallback(
    (conceptId: string) => {
      const index = lesson.sections.findIndex((x) => x.conceptId === conceptId);
      begin(index >= 0 ? { kind: "section", index } : startFlow(), { fresh: true, prefix: "Let's revise. " });
    },
    [begin, lesson],
  );

  return {
    // state
    step: s.step,
    started: s.started,
    entries: s.entries,
    concepts: s.concepts,
    quizScores: s.quizScores,
    loaded,
    saved,
    persistent,
    summary,
    settings,
    voice,
    tutor,
    // actions
    startFresh,
    resume,
    reviseConcept,
    handleInput,
    next: () => (isAnswering(sRef.current.step) ? skip() : advance()),
    repeat,
    simplify: () => void runTutor("simplify"),
    example: () => void runTutor("example"),
    hint,
    quiz: () => goTo(gotoQuiz(lesson)),
    stop,
    pauseResume: () => (voice.paused ? voice.resumeSpeech() : voice.pauseSpeech()),
    slower: () => setRate(-0.1),
    faster: () => setRate(0.1),
    toggleMic: () => (voice.listening ? voice.stopListening() : voice.startListening()),
    help: () =>
      say(`${contextHelp(sRef.current.step)} ${COMMAND_HELP} ${shortcutHelpText(settingsRef.current.shortcutKeys)}`),
    back,
    whereAmI,
    readQuestion,
    spell,
    more,
    louder: () => setVolume(0.2),
    quieter: () => setVolume(-0.2),
  };
}
