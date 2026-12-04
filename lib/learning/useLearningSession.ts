"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import type { CommandKind } from "@/lib/tutor/commands";
import type { Lesson, Question } from "@/lib/lessons/types";
import { useAnnouncer } from "@/components/AccessibleUI/Announcer";
import type { EntryTone, TranscriptEntry } from "@/components/Learn/TranscriptLog";
import { useVoice } from "@/lib/speech/useVoice";
import { takeSentences } from "@/lib/speech/sentences";
import { useTutor } from "@/lib/tutor/useTutor";
import type { TutorMode } from "@/lib/tutor/prompts";
import { COMMAND_HELP, parseCommand, parseConfirmation } from "@/lib/tutor/commands";
import { evaluateAnswer } from "@/lib/quiz/evaluate";
import { useSettings } from "@/lib/settings/useSettings";
import { clampRate, clampVolume } from "@/lib/settings/settings";
import { playEarcon, playTune, vibrate, type Earcon } from "@/lib/audio/earcons";
import { shortcutHelpText } from "@/lib/a11y/shortcuts";
import type { SttAlternative } from "@/lib/speech/types";
import { confirmPrompt, shouldConfirmAnswer } from "@/lib/speech/confirm";
import { isGeneratedId } from "@/lib/practice/generators";
import { contextHelp, orientationText, spellOut } from "./orientation";
import { scriptLang } from "@/lib/i18n/indic";
import { workedExampleSpeech } from "@/lib/lab/lessonLinks";
import { questionStepText, sectionTextEn } from "./stepSpeech";
import { parseTalk, talkOfflineFollowUp, talkStartLine, talkStopLine, type TalkLang } from "./talk";
import { reviewText } from "./review";
import { LOCAL_UI, localQuestion, localRemediation, localWelcome } from "./localLesson";
import { hasVoiceFor } from "@/lib/speech/adapters/browserTts";
import {
  effectiveExplain,
  exampleLocal,
  sectionTextLocal,
  simplerLocal,
  switchMessage,
  type Explain,
  type Translations,
} from "./explainLang";
import { applyRevisionResult } from "./revision";
import {
  improvementText,
  planAfterWarmup,
  warmupIntro,
  warmupOffer,
  warmupQuestions,
  type PretestResult,
} from "./pretest";
import {
  closingText,
  introText,
  offerText,
  pickRefresher,
  refresherKey,
  refresherQuestions,
  type Refresher,
} from "./repair";
import { breakMessage, shouldOfferBreak } from "./breaks";
import {
  adhocCheck,
  canRetry,
  conceptCheck,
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
  sanitizeStep,
} from "./flow";
import { lessonMastery, recordAttempt, type MasteryMap } from "./mastery";
import { recommendNext, type LessonMeta, type Recommendation } from "./recommend";
import { getProgressRepository, getStudentId } from "@/lib/progress/store";
import { migrateProgress, newProgress, type LessonProgressV2 } from "@/lib/progress/model";
import { logPilot, type StartMode } from "@/lib/pilot/record";
import { currentRewards, rewardAnswer, rewardLesson } from "@/lib/motivation/store";
import { celebrationText, localDay, rewardsReply, type RewardEvent } from "@/lib/motivation/rewards";
import { parseRewardsCommand } from "@/lib/motivation/commands";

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
  /** Before/after comparison with this run's warm-up, if there was one. */
  improvement?: string;
}

/** The warm-up in progress (not saved: a reload goes back to the start panel). */
export interface WarmupState {
  items: Question[];
  index: number;
  results: { conceptId: string; correct: boolean }[];
}

let entryId = 0;

/** "What is a percentage?" stays as is; "Percent of a number" gets a full stop. */

/** Seed for a generated question (read in event handlers, never during render). */
function newSeed(): number {
  return Math.floor(Math.random() * 2 ** 31);
}

/** A prerequisite refresher in progress (not saved: a reload returns to the lesson). */
export interface RepairState {
  r: Refresher;
  items: Question[];
  index: number;
  correct: number;
  /** Where to go afterwards. */
  returnTo: LessonStep;
  /** Offered after a struggle (then retry the idea), or asked for by the student. */
  auto: boolean;
}

export function useLearningSession(
  lesson: Lesson,
  catalog: LessonMeta[],
  refreshers: Record<string, Refresher[]> = {},
  translations: Translations = {},
) {
  const announce = useAnnouncer();
  const [settings, updateSettings] = useSettings();
  const voice = useVoice(announce, {
    lang: settings.lang,
    rate: settings.rate,
    volume: settings.volume,
    earcons: settings.earcons,
    speechOnDevice: settings.speechOnDevice,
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

  // Anonymised pilot study log (docs/PILOT.md): a no-op unless a researcher
  // turned it on in /pilot. Records what happened, never what was said.
  const openedAtMs = useRef<number | null>(null);
  const inputSource = useRef<"voice" | "typed">("typed");
  useEffect(() => {
    openedAtMs.current = Date.now();
    logPilot({ type: "open", lesson: lesson.id });
  }, [lesson.id]);
  const logStart = useCallback(
    (mode: StartMode) =>
      logPilot({ type: "start", lesson: lesson.id, mode, msFromOpen: openedAtMs.current === null ? 0 : Date.now() - openedAtMs.current }),
    [lesson.id],
  );
  const update = useCallback((fn: (prev: SessionState) => SessionState) => {
    const next = fn(sRef.current);
    sRef.current = next;
    setS(next);
    return next;
  }, []);

  // Undo: the state just before the last graded answer (one level).
  const undoRef = useRef<SessionState | null>(null);
  const [canUndo, setCanUndo] = useState(false);
  const keepUndo = useCallback((st: SessionState | null) => {
    undoRef.current = st;
    setCanUndo(st !== null);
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

  // Explanation language ("Hindi mein samjhao"); null follows the speech setting.
  const [explainChoice, setExplainChoice] = useState<Explain | null>(null);
  const explainRef = useRef<Explain | null>(null);
  const explainNow = useCallback(
    () => effectiveExplain(explainRef.current, settingsRef.current.lang, translations),
    [translations],
  );
  /** The translation in use, when explaining in Hindi or Gujarati. */
  const localT = useCallback(() => translations[explainNow() as keyof Translations], [explainNow, translations]);
  const exampleCount = useRef(0);

  // ---------- output ----------

  const cue = useCallback((e: Earcon) => {
    if (settingsRef.current.earcons) playEarcon(e);
    if (settingsRef.current.haptics) vibrate(e);
  }, []);

  // Rewards earned after a wrong answer wait for the next good moment, so a
  // celebration never lands on top of "not quite".
  const pendingRewards = useRef<{ text: string; tune: [number, number, number][] | null }>({ text: "", tune: null });
  const celebrate = useCallback((e: RewardEvent | null, now: boolean): string => {
    if (!settingsRef.current.rewards) return "";
    const p = pendingRewards.current;
    const text = [p.text, e ? celebrationText(e) : ""].filter(Boolean).join(" ");
    const tune = e?.newBadges.length ? e.newBadges[e.newBadges.length - 1].tune : p.tune;
    if (!now) {
      pendingRewards.current = { text, tune };
      return "";
    }
    pendingRewards.current = { text: "", tune: null };
    // after the "correct" or "complete" sound has finished
    if (text && tune && settingsRef.current.earcons) window.setTimeout(() => playTune(tune), 700);
    return text;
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
      // Hindi or Gujarati text is spoken with a voice for that language.
      const lang = scriptLang(text);
      if (opts.log !== false) addEntry({ role: "tutor", text, tone: opts.tone, source: "lesson", lang });
      if (appVoiceOn()) voice.speak(text, { queue: opts.queue, lang });
      else announce(text);
    },
    [addEntry, announce, appVoiceOn, voice],
  );

  // ---------- presenting steps ----------

  const stepText = useCallback(
    (step: LessonStep, st: SessionState): string => {
      switch (step.kind) {
        case "welcome": {
          const lw = localT();
          const welcomeLocal = lw ? localWelcome(lesson, lw) : undefined;
          if (welcomeLocal) return welcomeLocal;
          const n = warmupQuestions(lesson, 1).length;
          const pos = catalog.findIndex((l) => l.id === lesson.id);
          const where = pos >= 0 ? `, lesson ${pos + 1} of ${catalog.length}` : "";
          return `Welcome to ${lesson.topic}${where}. In this lesson you will learn to: ${lesson.objectives
            .map((o) => o.replace(/\.$/, ""))
            .join("; ")}. Say next to begin. ${n >= 2 ? `${warmupOffer(n)} ` : ""}You can ask me a question at any time.`;
        }
        case "section": {
          const local = translations[explainNow() as keyof Translations];
          if (local) return sectionTextLocal(lesson, step.index, local);
          return sectionTextEn(lesson, step.index);
        }
        case "check": {
          const q = currentQuestion(step, lesson);
          return q ? questionStepText("check", q, 1, 1, localT()) : "Quick check.";
        }
        case "review":
          return reviewText(lesson, translations[explainNow() as keyof Translations]);
        case "practice": {
          const q = lesson.practice[step.index];
          return q ? questionStepText("practice", q, step.index + 1, lesson.practice.length, localT()) : "";
        }
        case "quiz": {
          const q = lesson.quiz[step.index];
          return q ? questionStepText("quiz", q, step.index + 1, lesson.quiz.length, localT()) : "";
        }
        case "summary": {
          const correct = st.quizScores.filter((x) => x.correct).length;
          const ls = localT();
          if (ls?.objectives?.length) return LOCAL_UI[ls.language].end(ls.topic, correct, lesson.quiz.length);
          return `That's the end of ${lesson.topic}. You answered ${correct} of ${lesson.quiz.length} quiz questions correctly.`;
        }
      }
    },
    [catalog, explainNow, lesson, localT, translations],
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
      const body = stepText(step, sRef.current);
      if (opts.prefix && scriptLang(body) !== scriptLang(opts.prefix)) {
        // Feedback in English, then the Hindi section, each in its own voice.
        say(opts.prefix.trim(), { queue: opts.queue });
        say(`${body}${suffix}`, { queue: true });
      } else say(`${opts.prefix ?? ""}${body}${suffix}`, { queue: opts.queue });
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
  // Warm-up result, and the concepts it showed the student already knows.
  const pretestRef = useRef<PretestResult | undefined>(undefined);
  const knownRef = useRef<string[]>([]);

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
      pretest: pretestRef.current,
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
        const rec = raw ? migrateProgress(raw, lesson, sanitizeStep) : null;
        reviewRef.current = rec?.review;
        pretestRef.current = rec?.pretest;
        knownRef.current = rec?.pretest?.known ?? [];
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
      logPilot({ type: "complete", lesson: lesson.id, quizCorrect: correct, quizTotal: lesson.quiz.length, mastered: m.mastered, concepts: m.total });
      const won = celebrate(
        rewardLesson(
          { id: lesson.id, topic: lesson.topic, subject: lesson.subject, correct, total: lesson.quiz.length },
          m.total > 0 && m.mastered === m.total,
        ),
        true,
      );
      // Compare with a warm-up taken right before this run started.
      const pre = pretestRef.current;
      const gap = pre ? Date.parse(st.startedAt) - Date.parse(pre.at) : NaN;
      const improvement =
        pre && gap >= 0 && gap < 60_000 && lesson.quiz.length
          ? improvementText(pre, { correct, total: lesson.quiz.length })
          : undefined;
      setSummary({
        improvement,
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
        improvement ?? "",
        weak.length ? `${weak.join(" and ")} could use a little more practice. Say more practice for new questions.` : "",
        won,
        won ? "Say certificate to hear your certificate." : "",
        rec ? `What next? ${rec.reason}` : "",
        repo.persistent ? "Your progress is saved." : "",
      ];
      say(parts.filter(Boolean).join(" "), { tone: "notice", queue: true });
    },
    [buildRecord, catalog, celebrate, cue, lesson, say, stepText],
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
      const next = nextStep(st.step, lesson, new Set(st.asked), new Set(knownRef.current));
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

  const begin = useCallback(
    (step: LessonStep, opts: { fresh: boolean; prefix?: string }) => {
      setSummary(null);
      keepUndo(null);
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
    [keepUndo, present, saved, update],
  );

  // ---------- warm-up (pretest) ----------

  const [warm, setWarmState] = useState<WarmupState | null>(null);
  const warmRef = useRef<WarmupState | null>(null);
  const setWarm = useCallback((v: WarmupState | null) => {
    warmRef.current = v;
    setWarmState(v);
  }, []);

  const startWarmup = useCallback(() => {
    const items = warmupQuestions(lesson, newSeed());
    if (items.length < 2) return say("There's no warm-up for this lesson. Say next to begin.");
    setSummary(null);
    knownRef.current = [];
    update((p) => ({
      ...p,
      started: true,
      step: startFlow(),
      completed: false,
      quizScores: [],
      asked: [],
      hints: {},
      startedAt: new Date().toISOString(),
    }));
    sessionStartMs.current = Date.now();
    lastBreakMs.current = null;
    setWarm({ items, index: 0, results: [] });
    logStart("warmup");
    say(warmupIntro(items[0], items.length));
    if (appVoiceOn()) turnPending.current = true;
    else cue("yourTurn");
  }, [appVoiceOn, cue, lesson, logStart, say, setWarm, update]);

  const finishWarmup = useCallback(
    (results: WarmupState["results"]) => {
      setWarm(null);
      const known = results.filter((r) => r.correct).map((r) => r.conceptId);
      pretestRef.current = { at: new Date().toISOString(), correct: known.length, total: results.length, known };
      logPilot({ type: "warmup-done", lesson: lesson.id, correct: known.length, total: results.length });
      knownRef.current = known;
      const plan = planAfterWarmup(lesson, new Set(known));
      cue("complete");
      begin(plan.start, { fresh: true, prefix: `Warm-up done: ${known.length} of ${results.length} right. ${plan.message} ` });
    },
    [begin, cue, lesson, setWarm],
  );

  const warmAnswer = useCallback(
    (text: string, skipped = false) => {
      const wm = warmRef.current;
      const q = wm?.items[wm.index];
      if (!wm || !q) return;
      const res = skipped ? null : evaluateAnswer(q, text, lesson.misconceptions);
      if (res?.empty) return say(res.feedback);
      const correct = Boolean(res?.correct);
      if (correct) {
        cue("correct");
        // Knowing it already counts towards mastery; a miss before learning doesn't count against.
        update((p) => ({
          ...p,
          concepts: recordAttempt(p.concepts, q.conceptId, { correct: true, at: new Date().toISOString() }),
        }));
      }
      say(correct ? "Correct." : skipped ? "Okay." : "Not yet. We'll learn that one.", { tone: correct ? "correct" : "neutral" });
      const results = [...wm.results, { conceptId: q.conceptId, correct }];
      if (wm.index + 1 < wm.items.length) {
        setWarm({ ...wm, index: wm.index + 1, results });
        say(`Question ${wm.index + 2}: ${wm.items[wm.index + 1].prompt}`, { queue: true });
        if (appVoiceOn()) turnPending.current = true;
        else cue("yourTurn");
      } else {
        finishWarmup(results);
      }
    },
    [appVoiceOn, cue, finishWarmup, lesson, say, setWarm, update],
  );

  /** Commands that mean something different during the warm-up. True if handled. */
  const warmCommand = useCallback(
    (kind: CommandKind): boolean => {
      const wm = warmRef.current;
      const q = wm?.items[wm.index];
      if (!wm || !q) return false;
      switch (kind) {
        case "skip":
        case "next":
          warmAnswer("", true);
          return true;
        case "hint":
          say("No hints in the warm-up. Say skip if you're not sure.");
          return true;
        case "readQuestion":
          say(q.prompt, { log: false });
          return true;
        case "spell":
          say(/\d/.test(q.prompt) ? spellOut(q.prompt) : "There are no numbers to spell out here.", { tone: "notice" });
          return true;
        case "where":
          say(
            `Warm-up before ${lesson.topic}, question ${wm.index + 1} of ${wm.items.length}. ` +
              "Say skip if you don't know, or go back to start the lesson without it.",
            { tone: "notice" },
          );
          return true;
        case "help":
          say("This is the warm-up. Say your answer, or skip if you don't know. Say go back to start the lesson without it.");
          return true;
        case "back":
        case "quiz":
          setWarm(null);
          knownRef.current = [];
          begin(startFlow(), { fresh: true, prefix: "Okay, no warm-up. " });
          return true;
        case "simplify":
        case "example":
        case "more":
        case "basics":
        case "warmup":
          say("Let's finish the warm-up first. Say your answer, or skip if you don't know.");
          return true;
        default:
          return false;
      }
    },
    [begin, lesson, say, setWarm, warmAnswer],
  );

  // ---------- prerequisite repair ----------

  const [repair, setRepairState] = useState<RepairState | null>(null);
  const repairRef = useRef<RepairState | null>(null);
  const setRepair = useCallback((v: RepairState | null) => {
    repairRef.current = v;
    setRepairState(v);
  }, []);
  const [offer, setOfferState] = useState<{ r: Refresher; then: LessonStep } | null>(null);
  const offerRef = useRef<{ r: Refresher; then: LessonStep } | null>(null);
  const setOffer = useCallback((v: { r: Refresher; then: LessonStep } | null) => {
    offerRef.current = v;
    setOfferState(v);
  }, []);
  /** Refreshers already offered or done this visit (never nag twice). */
  const repairedRef = useRef<Set<string>>(new Set());
  const conceptTitle = useCallback(
    (id: string) => lesson.concepts.find((c) => c.id === id)?.title ?? lesson.topic,
    [lesson],
  );

  const startRepair = useCallback(
    (r: Refresher, returnTo: LessonStep, auto: boolean) => {
      setOffer(null);
      repairedRef.current.add(refresherKey(r));
      const items = refresherQuestions(r, newSeed());
      if (!items.length) return goTo(returnTo);
      setRepair({ r, items, index: 0, correct: 0, returnTo, auto });
      cue("notice");
      say(introText(r, items[0], items.length), { tone: "notice" });
      if (appVoiceOn()) turnPending.current = true;
      else cue("yourTurn");
    },
    [appVoiceOn, cue, goTo, say, setOffer, setRepair],
  );

  const endRepair = useCallback(
    (rp: RepairState, early: boolean) => {
      setRepair(null);
      const back = conceptTitle(rp.r.forConcept);
      const retryIt = rp.auto ? conceptCheck(lesson, rp.r.forConcept, rp.returnTo, newSeed()) : null;
      const prefix = early
        ? `Okay, back to ${back}. `
        : `${closingText(rp.correct, rp.items.length, back, retryIt !== null)} `;
      if (!early) cue("complete");
      goTo(retryIt ?? rp.returnTo, { queue: true, prefix });
    },
    [conceptTitle, cue, goTo, lesson, setRepair],
  );

  // Refresher answers count towards the earlier lesson (mastery + revision box).
  // Saves are queued: each one reads the record the previous one wrote, so
  // quick answers can't overwrite each other.
  const saveQueue = useRef<Promise<void>>(Promise.resolve());
  const saveRepair = useCallback((r: Refresher, correct: boolean, misconceptionId?: string) => {
    const run = async () => {
      try {
        const repo = getProgressRepository();
        const sid = getStudentId();
        const now = new Date().toISOString();
        const rec = (await repo.get(r.lessonId, sid)) ?? newProgress(r.lessonId, sid, now);
        await repo.save(applyRevisionResult(rec, r.conceptId, { correct, misconceptionId }, now));
      } catch {
        /* storage unavailable: the refresher still works */
      }
    };
    saveQueue.current = saveQueue.current.then(run);
    return saveQueue.current;
  }, []);

  const repairAnswer = useCallback(
    (text: string, skipped = false) => {
      const rp = repairRef.current;
      const q = rp?.items[rp.index];
      if (!rp || !q) return;
      const res = skipped ? null : evaluateAnswer(q, text, rp.r.misconceptions);
      if (res?.empty) return say(res.feedback);
      const correct = Boolean(res?.correct);
      if (correct) {
        cue("correct");
        say(res!.feedback, { tone: "correct" });
      } else {
        cue("incorrect");
        const fix = rp.r.misconceptions.find((m) => m.id === res?.misconceptionId)?.remediation;
        say(`${skipped ? "No problem." : "Not quite."} ${fix ? `${fix} ` : ""}${q.explanation}`, { tone: "incorrect" });
      }
      void saveRepair(rp.r, correct, res?.misconceptionId);
      const next = { ...rp, index: rp.index + 1, correct: rp.correct + (correct ? 1 : 0) };
      if (next.index < rp.items.length) {
        setRepair(next);
        say(`Question ${next.index + 1}: ${rp.items[next.index].prompt}`, { queue: true });
        if (appVoiceOn()) turnPending.current = true;
        else cue("yourTurn");
      } else {
        endRepair(next, false);
      }
    },
    [appVoiceOn, cue, endRepair, saveRepair, say, setRepair],
  );

  /** Commands that mean something different during a refresher. True if handled. */
  const repairCommand = useCallback(
    (kind: CommandKind): boolean => {
      const rp = repairRef.current;
      const q = rp?.items[rp.index];
      if (!rp || !q) return warmCommand(kind);
      switch (kind) {
        case "skip":
        case "next":
          repairAnswer("", true);
          return true;
        case "hint":
          say(`Hint: ${q.hints[0] ?? "Think about the explanation."}`, { tone: "notice" });
          return true;
        case "readQuestion":
          say(q.prompt, { log: false });
          return true;
        case "spell":
          say(/\d/.test(q.prompt) ? spellOut(q.prompt) : "There are no numbers to spell out here.", { tone: "notice" });
          return true;
        case "simplify":
        case "example":
          say(`${rp.r.explanation}${rp.r.example ? ` For example: ${rp.r.example}` : ""}`, { tone: "notice" });
          return true;
        case "where":
          say(
            `Refresher on ${rp.r.title}, from ${rp.r.topic}. Question ${rp.index + 1} of ${rp.items.length}. ` +
              `Then back to ${conceptTitle(rp.r.forConcept)} in ${lesson.topic}. Say go back to stop the refresher now.`,
            { tone: "notice" },
          );
          return true;
        case "help":
          say("This is a short refresher. Say your answer, or say hint, read the question, skip, or go back to return to the lesson.");
          return true;
        case "back":
        case "quiz":
          endRepair(rp, true);
          return true;
        case "more":
        case "basics":
        case "warmup":
          say("We're in a refresher now. Say your answer, or say go back to return to the lesson.");
          return true;
        default:
          return false;
      }
    },
    [conceptTitle, endRepair, lesson, repairAnswer, say, warmCommand],
  );

  const basics = useCallback(() => {
    if (repairCommand("basics")) return;
    const st = sRef.current;
    const cid = conceptOf(st.step, lesson);
    const r = pickRefresher(refreshers, cid, new Set());
    if (!r) {
      return say(
        cid
          ? "This idea doesn't build on an earlier lesson, so there's no refresher for it. Say simpler for an easier explanation."
          : "Go to a section first, then say back to basics for a refresher on the earlier idea it needs.",
      );
    }
    startRepair(r, st.step, false);
  }, [lesson, refreshers, repairCommand, say, startRepair]);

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
          sentences.forEach((x) => voice.speak(x, { queue: true, lang: scriptLang(x) }));
          buffer = rest;
        }
      });
      if (!reply) return; // interrupted
      if (mode === "talk" && reply.source !== "llm") {
        const more = ` ${talkOfflineFollowUp(explainNow() as TalkLang)}`;
        full += more;
        buffer += more;
      }
      if (speakNow && buffer.trim()) voice.speak(buffer.trim(), { queue: true, lang: scriptLang(buffer) });
      if (!speakNow) announce(full);
      lastSpoken.current = full;
      update((p) => ({
        ...p,
        entries: p.entries.map((e) =>
          e.id === id
            ? { ...e, text: full.trim(), source: reply.source === "llm" ? "llm" : "lesson", lang: scriptLang(full) }
            : e,
        ),
      }));

      // Adaptive loop: verify understanding after an explanation (not while talking freely).
      if (reply.kind !== "unsupported" && mode !== "talk") {
        const now = sRef.current;
        const check = adhocCheck(now.step, lesson, new Set(now.asked));
        if (check) {
          update((p) => ({ ...p, step: check }));
          say(`Let's check you've got it. ${currentQuestion(check, lesson)?.prompt ?? ""}`, { queue: true });
        }
      }
    },
    [addEntry, announce, appVoiceOn, cue, explainNow, lesson, say, tutor, update, voice],
  );

  // ---------- talk freely ----------

  const talkRef = useRef(false);
  const [talking, setTalking] = useState(false);
  const startTalk = useCallback(
    (first?: string) => {
      if (!sRef.current.started) return;
      talkRef.current = true;
      setTalking(true);
      voice.cancelSpeech();
      const canListen = appVoiceOn() && voice.sttSupported === true;
      if (first) void runTutor("talk", first);
      else say(talkStartLine(explainNow() as TalkLang, lesson.topic, canListen), { tone: "notice" });
    },
    [appVoiceOn, explainNow, lesson.topic, runTutor, say, voice],
  );
  const stopTalk = useCallback(() => {
    if (!talkRef.current) return;
    talkRef.current = false;
    setTalking(false);
    tutor.abort();
    voice.cancelSpeech();
    const st = sRef.current;
    say(`${talkStopLine(explainNow() as TalkLang)} ${stepText(st.step, st)}`);
  }, [explainNow, say, stepText, tutor, voice]);

  // ---------- explanation language ----------

  /** Simpler / example from the translated lesson. False when not explaining in another language. */
  const explainLocal = useCallback(
    (mode: "simplify" | "example"): boolean => {
      const t = translations[explainNow() as keyof Translations];
      if (!t) return false;
      const st = sRef.current;
      const cid = conceptOf(st.step, lesson);
      const sec =
        st.step.kind === "section" ? lesson.sections[st.step.index] : lesson.sections.find((x) => x.conceptId === cid);
      if (!sec) return false;
      const text = mode === "simplify" ? simplerLocal(lesson, sec.id, t) : exampleLocal(sec.id, t, exampleCount.current++);
      if (!text) return false;
      voice.cancelSpeech();
      say(text);
      const check = adhocCheck(st.step, lesson, new Set(st.asked));
      if (check) {
        update((p) => ({ ...p, step: check }));
        say(`Let's check you've got it. ${currentQuestion(check, lesson)?.prompt ?? ""}`, { queue: true });
      }
      return true;
    },
    [explainNow, lesson, say, translations, update, voice],
  );

  const switchExplain = useCallback(
    (want: Explain) => {
      const m = switchMessage(want, translations, { hasVoice: want === "en" || hasVoiceFor(want) });
      if (m.switched) {
        explainRef.current = want;
        setExplainChoice(want);
      }
      say(m.text);
      const step = sRef.current.step;
      if (m.switched && step.kind === "section") present(step, { queue: true });
    },
    [present, say, translations],
  );

  // ---------- answering ----------

  const answer = useCallback(
    (text: string) => {
      const st = sRef.current;
      const q = currentQuestion(st.step, lesson);
      if (!q) return;
      const r = evaluateAnswer(q, text, lesson.misconceptions);
      // In Hindi or Gujarati, everything the student hears is in that language
      // (where translated); marking is unchanged.
      const lt = localT();
      const ui = lt && lt.questions?.[q.id] ? LOCAL_UI[lt.language] : null;
      const lq = localQuestion(q, ui ? lt : undefined);
      if (r.empty) {
        say(ui ? ui.noAnswer : r.feedback);
        return;
      }
      keepUndo(st);
      const hintUsed = (st.hints[q.id] ?? 0) > 0;
      const graded = st.step.kind === "check" || st.step.kind === "practice" || st.step.kind === "quiz";
      const reward = graded ? rewardAnswer(r.correct) : null;
      if (st.step.kind === "check" || st.step.kind === "practice" || st.step.kind === "quiz")
        logPilot({
          type: "answer",
          lesson: lesson.id,
          step: st.step.kind,
          correct: r.correct,
          ...(r.misconceptionId ? { misconception: r.misconceptionId } : {}),
          source: inputSource.current,
          hintUsed,
        });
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
        say(ui ? `${ui.correct} ${lq.explanation}`.trim() : r.feedback, { tone: "correct" });
        const won = celebrate(reward, true);
        // Reward lines are English only; in a Hindi or Gujarati lesson they show on the Progress page instead.
        if (won && !ui) say(won, { tone: "correct", queue: true });
        advance({ queue: true });
        return;
      }

      celebrate(reward, false);
      cue("incorrect");
      const remediation = localRemediation(lesson, r.misconceptionId, ui ? lt : undefined);
      if (canRetry(st.step)) {
        const hintIdx = st.hints[q.id] ?? 0;
        const help = remediation ?? lq.hints[hintIdx] ?? (ui ? ui.thinkAgain : "Think about the explanation again.");
        update((p) => ({ ...p, step: retry(p.step), hints: remediation ? p.hints : { ...p.hints, [q.id]: hintIdx + 1 } }));
        say(ui ? `${ui.notQuite} ${help} ${ui.tryAgain} ${lq.prompt}` : `Not quite. ${help} Try again: ${q.prompt}`, { tone: "incorrect" });
        if (appVoiceOn()) turnPending.current = true;
        return;
      }

      const explanation = remediation ? `${remediation} ${lq.explanation}` : lq.explanation;
      say(`${ui ? ui.notQuite : "Not quite."} ${explanation}`, { tone: "incorrect" });
      // Stuck on an idea that builds on an earlier one: offer a refresher.
      // (Refreshers and generated follow-ups are English, so a Hindi or
      // Gujarati lesson keeps to its own language and moves on instead.)
      if (!ui && st.step.kind !== "quiz" && concepts[q.conceptId]?.status === "needs-revision") {
        const r = pickRefresher(refreshers, q.conceptId, repairedRef.current);
        if (r) {
          repairedRef.current.add(refresherKey(r));
          setOffer({ r, then: nextStep(st.step, lesson, new Set(sRef.current.asked), new Set(knownRef.current)) });
          cue("notice");
          say(offerText(r, conceptTitle(q.conceptId)), { tone: "notice", queue: true });
          return;
        }
      }
      // Same mistake, new numbers: one more question that can reveal it again.
      if (r.misconceptionId && !ui) {
        const then = nextStep(st.step, lesson, new Set(sRef.current.asked), new Set(knownRef.current));
        const follow = targetedFollowUp(st.step, lesson, q.id, r.misconceptionId, then, newSeed());
        if (follow) {
          goTo(follow, { queue: true, prefix: "Let's try one more like that, with new numbers. " });
          return;
        }
      }
      // Targeted follow-up when the concept now needs revision.
      if (st.step.kind === "check" && concepts[q.conceptId]?.status === "needs-revision") {
        const sec = lesson.sections.find((x) => x.conceptId === q.conceptId);
        const localSimple = ui && lt && sec ? simplerLocal(lesson, sec.id, lt) : undefined;
        if (localSimple) say(localSimple, { tone: "notice", queue: true });
        else if (!ui) {
          // The simpler wording of this idea (what the offline tutor's "simplify" gives).
          const s0 = sec ?? lesson.sections[0];
          const simple = s0.simpler ?? s0.narration;
          say(`Let's look at it another way. ${simple}`, { tone: "notice", queue: true });
        }
      }
      advance({ queue: true });
    },
    [advance, appVoiceOn, celebrate, conceptTitle, cue, goTo, keepUndo, lesson, localT, refreshers, say, setOffer, update],
  );

  const skip = useCallback(() => {
    if (repairCommand("skip")) return;
    const st = sRef.current;
    const q = currentQuestion(st.step, lesson);
    if (!q) return advance();
    keepUndo(st);
    update((p) => ({
      ...p,
      concepts: recordAttempt(p.concepts, q.conceptId, { correct: false, at: new Date().toISOString() }),
      asked: p.asked.includes(q.id) ? p.asked : [...p.asked, q.id],
      quizScores: p.step.kind === "quiz" ? [...p.quizScores, { questionId: q.id, correct: false }] : p.quizScores,
    }));
    const ls = localT();
    if (ls && ls.questions?.[q.id]) say(`${LOCAL_UI[ls.language].noProblem} ${localQuestion(q, ls).explanation}`, { tone: "notice" });
    else say(`No problem. ${q.explanation}`, { tone: "notice" });
    advance({ queue: true });
  }, [advance, keepUndo, lesson, localT, repairCommand, say, update]);

  const hint = useCallback(() => {
    if (repairCommand("hint")) return;
    const st = sRef.current;
    const q: Question | undefined = currentQuestion(st.step, lesson);
    if (!q) {
      void runTutor("example");
      return;
    }
    const idx = st.hints[q.id] ?? 0;
    const lh = localT();
    const local = lh && lh.questions?.[q.id] ? lh : undefined;
    const hq = localQuestion(q, local);
    const h = hq.hints[idx] ?? hq.hints.at(-1) ?? (local ? LOCAL_UI[local.language].thinkAgain : "Think about the explanation we just heard.");
    update((p) => ({ ...p, hints: { ...p.hints, [q.id]: idx + 1 } }));
    say(`${local ? LOCAL_UI[local.language].hint : "Hint:"} ${h}`, { tone: "notice" });
  }, [lesson, localT, repairCommand, runTutor, say, update]);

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
    if (repairCommand("back")) return;
    keepUndo(null);
    const prev = previousStep(sRef.current.step, lesson);
    if (!prev) return say("This is the start of the lesson. Say next to begin.");
    goTo(prev, { prefix: "Going back. " });
  }, [goTo, keepUndo, lesson, repairCommand, say]);

  const whereAmI = useCallback(() => {
    if (repairCommand("where")) return;
    say(orientationText(sRef.current.step, lesson, catalog), { tone: "notice" });
  }, [catalog, lesson, repairCommand, say]);

  const readQuestion = useCallback(() => {
    if (repairCommand("readQuestion")) return;
    const st = sRef.current;
    const q = currentQuestion(st.step, lesson);
    say(q ? localQuestion(q, localT()).prompt : stepText(st.step, st), { log: false });
  }, [lesson, localT, repairCommand, say, stepText]);

  const spell = useCallback(() => {
    if (repairCommand("spell")) return;
    const q = currentQuestion(sRef.current.step, lesson);
    const source = q?.prompt ?? lastSpoken.current;
    if (!/\d/.test(source)) return say("There are no numbers to spell out here.", { log: false });
    say(spellOut(source), { tone: "notice" });
  }, [lesson, repairCommand, say]);

  // Misheard-answer confirmation: a wrong-sounding answer waits here until
  // the student says yes (grade it), no, or gives a new answer.
  const pendingAnswer = useRef<{ text: string; questionId: string } | null>(null);

  const more = useCallback(() => {
    if (repairCommand("more")) return;
    keepUndo(null);
    const st = sRef.current;
    // From the summary, practise the weakest concept.
    const weakest =
      st.step.kind === "summary" ? (lessonMastery(lesson, st.concepts).needsRevision[0] ?? undefined) : undefined;
    const step = morePractice(st.step, lesson, newSeed(), weakest);
    if (!step) return say("I don't have extra practice for this part yet.");
    goTo(step, { prefix: "Here's a new one. " });
  }, [goTo, keepUndo, lesson, repairCommand, say]);

  const undo = useCallback(() => {
    if (repairRef.current || warmRef.current) {
      return say("Undo works on lesson questions. Say go back to leave this first.");
    }
    const snap = undoRef.current;
    if (!snap) return say("There's no answer to undo right now.");
    keepUndo(null);
    setOffer(null);
    pendingAnswer.current = null;
    tutor.abort();
    update((p) => ({ ...snap, entries: p.entries, started: true }));
    cue("notice");
    present(snap.step, { prefix: "Undone. Your last answer doesn't count. " });
  }, [cue, keepUndo, present, say, setOffer, tutor, update]);

  /** The section the student is on, or the one teaching the current question's idea. */
  const sectionNow = useCallback(
    (want?: "graph" | "workedExample") => {
      const st = sRef.current;
      if (st.step.kind === "section") return lesson.sections[st.step.index];
      const cid = conceptOf(st.step, lesson);
      return lesson.sections.find((x) => x.conceptId === cid && (!want || x[want] || (want === "graph" && x.bars))) ?? undefined;
    },
    [lesson],
  );

  // "hear the graph": the sound first, then the words (see lib/lab/lessonGraph.ts).
  const graphTimer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const graphLoaded = useRef(false);
  useEffect(
    () => () => {
      if (graphTimer.current) clearTimeout(graphTimer.current);
      // only loaded once a graph has played
      if (graphLoaded.current) void import("@/lib/lab/player").then((m) => m.stopSounds());
    },
    [],
  );
  const hearGraph = useCallback(() => {
    const sec = sectionNow("graph");
    if (sec?.bars) {
      const bars = sec.bars;
      voice.cancelSpeech();
      if (graphTimer.current) clearTimeout(graphTimer.current);
      void Promise.all([import("@/lib/lab/lessonGraph"), import("@/lib/lab/player")]).then(([lg, player]) => {
        graphLoaded.current = true;
        const g = lg.lessonBars(bars);
        player.playSounds(g.sounds, settingsRef.current.volume);
        announce("Playing the bar chart: left to right, a higher note for a taller bar.");
        graphTimer.current = setTimeout(() => say(g.speech), g.ms + 200);
      });
      return;
    }
    if (!sec?.graph) {
      const any = lesson.sections.find((x) => x.graph || x.bars);
      return say(
        any
          ? `This part has no graph. Section ${lesson.sections.indexOf(any) + 1}, ${any.title}, has one.`
          : "This lesson has no graphs. In the Maths Lab you can plot any line: say plot y equals 2 x plus 1.",
      );
    }
    const plots = sec.graph.plots;
    voice.cancelSpeech();
    if (graphTimer.current) clearTimeout(graphTimer.current);
    // The graph engine and Web Audio player load on first use (keeps lessons light).
    void Promise.all([import("@/lib/lab/lessonGraph"), import("@/lib/lab/player")]).then(([lg, player]) => {
      graphLoaded.current = true;
      const g = lg.lessonGraph(plots);
      if (!g) return say("Sorry, I couldn't draw this graph.");
      player.playSounds(g.sounds, settingsRef.current.volume);
      announce("Playing the graph: left to right, low to high.");
      graphTimer.current = setTimeout(() => say(g.speech), g.ms + 200);
    });
  }, [announce, lesson, say, sectionNow, voice]);

  const workedExample = useCallback(() => {
    const sec = sectionNow("workedExample");
    if (!sec?.workedExample) return say("There's no worked example here. Say give me an example instead.");
    voice.cancelSpeech();
    say(workedExampleSpeech(sec.workedExample));
  }, [say, sectionNow, voice]);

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
      inputSource.current = source;

      // Talk freely: conversation until "back to the lesson".
      const talk = parseTalk(t);
      if (talkRef.current) {
        if (talk?.kind === "stop") return stopTalk();
        return void runTutor("talk", t);
      }
      if (talk?.kind === "start" && !repairRef.current && !warmRef.current) return startTalk(talk.rest);

      // A refresher was offered: yes starts it, repeat re-reads, anything else carries on.
      const off = offerRef.current;
      if (off) {
        const yn = parseConfirmation(t);
        if (yn === "yes") return startRepair(off.r, off.then, true);
        if (yn !== "no" && parseCommand(t, { answering: false }).kind === "repeat") return repeat();
        setOffer(null);
        return goTo(off.then, { prefix: "Okay, let's carry on. " });
      }

      const rp = repairRef.current;
      const wm = warmRef.current;
      const q = rp ? rp.items[rp.index] : wm ? wm.items[wm.index] : currentQuestion(st.step, lesson);
      const grade = (answerText: string) =>
        rp ? repairAnswer(answerText) : wm ? warmAnswer(answerText) : answer(answerText);
      const pending = pendingAnswer.current;
      let confirmed = false;
      if (pending) {
        pendingAnswer.current = null;
        if (q?.id === pending.questionId) {
          const yn = parseConfirmation(t);
          logPilot({ type: "confirm", lesson: lesson.id, outcome: yn ?? "other" });
          if (yn === "yes") return grade(pending.text);
          if (yn === "no") return say("Okay. Say your answer again.");
          // Anything else is a fresh answer (graded as heard) or a command.
          confirmed = true;
        }
      }

      // "my streak", "certificate"... (not in the middle of a refresher or warm-up)
      const rw = !rp && !wm ? parseRewardsCommand(t) : null;
      if (rw) {
        logPilot({ type: "command", lesson: lesson.id, command: rw });
        return say(rewardsReply(rw, currentRewards(), localDay(), { lessonId: lesson.id, lang: explainNow(), where: "lesson" }), { tone: "notice" });
      }

      const cmd = parseCommand(t, { answering: rp !== null || wm !== null || isAnswering(st.step) });
      if (cmd.kind !== "answer") logPilot({ type: "command", lesson: lesson.id, command: cmd.kind });
      if (cmd.kind !== "answer" && cmd.kind !== "question" && repairCommand(cmd.kind)) return;
      if ((rp || wm) && cmd.kind === "question") {
        return say(
          `Let's finish this ${rp ? "refresher" : "warm-up"} first, then you can ask me anything. Say your answer, or say go back.`,
        );
      }
      switch (cmd.kind) {
        case "answer":
          if (q && source === "voice" && !confirmed) {
            const d = shouldConfirmAnswer(q, cmd.text, alternatives, rp ? rp.r.misconceptions : lesson.misconceptions);
            if (d.confirm) {
              pendingAnswer.current = { text: cmd.text, questionId: q.id };
              cue("notice");
              return say(confirmPrompt(d.heard));
            }
          }
          return grade(cmd.text);
        case "question":
          return void runTutor("ask", cmd.text);
        case "simplify":
          return explainLocal("simplify") || void runTutor("simplify");
        case "example":
          return explainLocal("example") || void runTutor("example");
        case "inHindi":
          return switchExplain("hi-IN");
        case "inGujarati":
          return switchExplain("gu-IN");
        case "inEnglish":
          return switchExplain("en");
        case "graph":
          return hearGraph();
        case "worked":
          return workedExample();
        case "hint":
          return hint();
        case "skip":
          return skip();
        case "next":
          if (isAnswering(st.step)) return skip();
          keepUndo(null);
          return advance();
        case "repeat":
          return repeat();
        case "quiz":
          keepUndo(null);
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
        case "basics":
          return basics();
        case "undo":
          return undo();
        case "warmup":
          return st.step.kind === "welcome"
            ? startWarmup()
            : say("The warm-up is at the start of a lesson. Say go back until you reach the welcome, then say warm up.");
      }
    },
    [
      addEntry,
      advance,
      answer,
      back,
      basics,
      startTalk,
      stopTalk,
      cue,
      explainLocal,
      explainNow,
      goTo,
      hearGraph,
      hint,
      keepUndo,
      lesson,
      more,
      readQuestion,
      repairAnswer,
      repairCommand,
      repeat,
      runTutor,
      say,
      setOffer,
      setRate,
      setVolume,
      skip,
      spell,
      startRepair,
      startWarmup,
      stop,
      switchExplain,
      undo,
      voice,
      warmAnswer,
      whereAmI,
      workedExample,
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
    if (turnPending.current && (isAnswering(sRef.current.step) || repairRef.current || warmRef.current)) {
      turnPending.current = false;
      cue("yourTurn");
    }
    const t = setTimeout(() => {
      const st = sRef.current;
      const v = voiceRef.current;
      // Talking freely keeps the conversation going: listen again after each reply.
      if (!(settingsRef.current.handsFree || talkRef.current) || !st.started || (st.step.kind === "summary" && !talkRef.current)) return;
      if (v.speaking || v.listening || busyRef.current || !v.sttSupported) return;
      v.startListening();
    }, 450);
    return () => clearTimeout(t);
  }, [voice.speaking, cue]);

  // ---------- starting ----------

  const startFresh = useCallback(() => {
    knownRef.current = [];
    logStart("fresh");
    begin(startFlow(), { fresh: true });
  }, [begin, logStart]);
  const resume = useCallback(() => {
    if (!saved) return startFresh();
    logStart("resume");
    begin(saved.position, { fresh: false, prefix: `Welcome back to ${lesson.topic}. Let's continue. ` });
  }, [begin, lesson.topic, logStart, saved, startFresh]);
  const reviseConcept = useCallback(
    (conceptId: string) => {
      const index = lesson.sections.findIndex((x) => x.conceptId === conceptId);
      logStart("revise");
      begin(index >= 0 ? { kind: "section", index } : startFlow(), { fresh: true, prefix: "Let's revise. " });
    },
    [begin, lesson, logStart],
  );

  return {
    // state
    step: s.step,
    /** Explanation language and the languages this lesson can be explained in. */
    explainLang: effectiveExplain(explainChoice, settings.lang, translations),
    explainLangs: ["en", ...Object.keys(translations)] as Explain[],
    switchExplain,
    started: s.started,
    /** Talk freely: conversation mode, until "back to the lesson". */
    talking,
    startTalk: () => startTalk(),
    stopTalk,
    repair,
    warm,
    offer: offer ? { title: offer.r.title, topic: offer.r.topic } : null,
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
    next: () => {
      const o = offerRef.current;
      if (o) {
        setOffer(null);
        return goTo(o.then, { prefix: "Okay, let's carry on. " });
      }
      if (repairCommand("next")) return;
      if (isAnswering(sRef.current.step)) return skip();
      keepUndo(null);
      return advance();
    },
    repeat,
    simplify: () => void (explainLocal("simplify") || runTutor("simplify")),
    example: () => void (explainLocal("example") || runTutor("example")),
    hint,
    quiz: () => {
      if (repairCommand("quiz")) return;
      keepUndo(null);
      setOffer(null);
      goTo(gotoQuiz(lesson));
    },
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
    basics,
    startWarmup,
    undo,
    canUndo: canUndo && !repair && !warm,
    acceptRefresher: () => {
      const o = offerRef.current;
      if (o) startRepair(o.r, o.then, true);
    },
    declineRefresher: () => {
      const o = offerRef.current;
      if (!o) return;
      setOffer(null);
      goTo(o.then, { prefix: "Okay, let's carry on. " });
    },
    louder: () => setVolume(0.2),
    quieter: () => setVolume(-0.2),
    hearGraph,
    workedExample,
  };
}
