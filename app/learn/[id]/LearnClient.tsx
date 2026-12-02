"use client";

import { useRewards } from "@/lib/motivation/store";
import { certificateHtml, latestCompletion, type CertLang } from "@/lib/motivation/rewards";
import { downloadText } from "@/lib/teacher/download";
import { reviewLabel } from "@/lib/lessons/reviewLabel";
import { warmupQuestions } from "@/lib/learning/pretest";
import type { Refresher } from "@/lib/learning/repair";
import Link from "next/link";
import { useEffect, useMemo, useRef, useState } from "react";
import type { Lesson } from "@/lib/lessons/types";
import { useLearningSession } from "@/lib/learning/useLearningSession";
import { currentQuestion, isAnswering, phaseLabel } from "@/lib/learning/flow";
import { reviewView } from "@/lib/learning/review";
import { coverage, localQuestion } from "@/lib/learning/localLesson";
import { describeMastery, emptyMastery, lessonMastery, type MasteryStatus } from "@/lib/learning/mastery";
import type { LessonMeta } from "@/lib/learning/recommend";
import { useShortcuts } from "@/lib/a11y/useShortcuts";
import { SHORTCUTS, ariaShortcut, shortcutLabel } from "@/lib/a11y/shortcuts";
import { VoiceStatus, type VoiceState } from "@/components/Learn/VoiceStatus";
import { TranscriptLog } from "@/components/Learn/TranscriptLog";
import { AnswerInput } from "@/components/Learn/AnswerInput";
import { VoiceControls } from "@/components/VoiceControls/VoiceControls";
import { SectionTools } from "@/components/Learn/SectionTools";
import type { Translations } from "@/lib/learning/explainLang";

const EXPLAIN_NAMES: Record<string, { label: string; lang: string }> = {
  en: { label: "English", lang: "en" },
  "hi-IN": { label: "हिन्दी", lang: "hi" },
  "gu-IN": { label: "ગુજરાતી", lang: "gu" },
};

export function LearnClient({
  lesson,
  catalog,
  refreshers,
  translations,
}: {
  lesson: Lesson;
  catalog: LessonMeta[];
  refreshers?: Record<string, Refresher[]>;
  translations?: Translations;
}) {
  const session = useLearningSession(lesson, catalog, refreshers, translations);
  const { repair, offer, warm } = session;
  const { step, started, voice, tutor, settings, summary } = session;
  const inputRef = useRef<HTMLInputElement>(null);
  const helpRef = useRef<HTMLDialogElement>(null);
  const phaseRef = useRef<HTMLHeadingElement>(null);

  const answering = repair !== null || warm !== null || isAnswering(step);
  const question = repair || warm ? undefined : currentQuestion(step, lesson);
  // In Hindi or Gujarati, show the question as it is spoken (when translated).
  const localTr = session.explainLang !== "en" ? translations?.[session.explainLang] : undefined;
  const shownPrompt = question && localTr?.questions?.[question.id] ? localQuestion(question, localTr).prompt : question?.prompt;
  const shownLang = question && localTr?.questions?.[question.id] ? EXPLAIN_NAMES[session.explainLang].lang : undefined;
  const section = !repair && step.kind === "section" ? lesson.sections[step.index] : undefined;
  const warmQ = warm?.items[warm.index];
  const repairQ = repair?.items[repair.index];
  const mastery = lessonMastery(lesson, session.concepts);
  const micAvailable = voice.sttSupported === true;
  const keys = settings.shortcuts ? settings.shortcutKeys : null;
  // "Try it now" on the home page links here with ?try=1: start (or continue)
  // at once. The click that brought the student here counts as the gesture
  // browsers need before speaking; without one, the Start button gets focus.
  const tried = useRef(false);
  const { loaded, startFresh, resume } = session;
  const hasSaved = !!session.saved && !session.saved.completed;
  useEffect(() => {
    if (tried.current || !loaded || started) return;
    if (new URLSearchParams(window.location.search).get("try") !== "1") return;
    tried.current = true;
    window.history.replaceState(null, "", window.location.pathname);
    if (navigator.userActivation && !navigator.userActivation.hasBeenActive) return;
    if (hasSaved) resume();
    else startFresh();
  }, [loaded, started, hasSaved, resume, startFresh]);
  // Deterministic seed: only the count is needed here (render must stay pure).
  const warmupCount = useMemo(() => warmupQuestions(lesson, 1).length, [lesson]);

  useShortcuts(
    started && settings.shortcuts,
    {
      toggleMic: micAvailable ? session.toggleMic : undefined,
      stop: session.stop,
      next: session.next,
      repeat: session.repeat,
      simplify: session.simplify,
      example: session.example,
      hint: session.hint,
      pauseResume: session.pauseResume,
      quiz: session.quiz,
      faster: session.faster,
      slower: session.slower,
      back: session.back,
      where: session.whereAmI,
      more: session.more,
      undo: session.undo,
      focusInput: () => inputRef.current?.focus(),
      help: () => {
        helpRef.current?.showModal();
        session.help();
      },
    },
    settings.shortcutKeys,
  );

  // Stop speaking / listening when leaving the page.
  const stopRef = useRef(session.stop);
  useEffect(() => {
    stopRef.current = session.stop;
  });
  useEffect(() => () => stopRef.current(), []);

  // Move focus to the new phase heading only for big transitions (not every
  // answer), so keyboard users keep their place in the input.
  const phaseKey = `${step.kind}`;
  useEffect(() => {
    if (started && (phaseKey === "summary" || phaseKey === "quiz")) phaseRef.current?.focus();
  }, [phaseKey, started]);
  // Entering or leaving a refresher is a big change: move focus to the heading.
  const repairKey = repair ? `${repair.r.lessonId}/${repair.r.conceptId}` : warm ? "warm-up" : "";
  const hadRepair = useRef("");
  useEffect(() => {
    if (repairKey !== hadRepair.current) {
      hadRepair.current = repairKey;
      if (started) phaseRef.current?.focus();
    }
  }, [repairKey, started]);

  const state: VoiceState = voice.listening
    ? "listening"
    : tutor.busy
      ? "thinking"
      : voice.paused
        ? "paused"
        : voice.speaking
          ? "speaking"
          : "ready";

  const progressPct = (() => {
    const total = lesson.sections.length + lesson.practice.length + lesson.quiz.length;
    const done =
      step.kind === "welcome"
        ? 0
        : step.kind === "section"
          ? step.index
          : step.kind === "practice"
            ? lesson.sections.length + step.index
            : step.kind === "quiz"
              ? lesson.sections.length + lesson.practice.length + step.index
              : step.kind === "summary"
                ? total
                : step.kind === "review"
                  ? lesson.sections.length
                  : step.returnTo.kind === "section"
                  ? step.returnTo.index + 1
                  : lesson.sections.length;
    return Math.round((done / Math.max(total, 1)) * 100);
  })();

  return (
    <div className="wide-page flex flex-col gap-5">
      <nav aria-label="Breadcrumb" className="text-sm text-muted">
        <Link href="/" className="link">
          All lessons
        </Link>
        <span aria-hidden="true"> / </span>
        <span>{lesson.topic}</span>
      </nav>

      <header className="flex flex-col gap-2">
        <p className="flex flex-wrap gap-2">
          <span className="chip">
            <span className="capitalize">{lesson.subject}</span> · Class {lesson.classLevel}
          </span>
          <span className="chip chip-teal">About {lesson.estimatedMinutes} minutes</span>
        </p>
        <h1 className="text-4xl font-bold sm:text-5xl">{lesson.topic}</h1>
        <p className="text-sm text-muted" data-testid="review-status">
          {reviewLabel(lesson).long}
        </p>
      </header>

      {!session.persistent ? (
        <p role="status" className="card border-warn bg-warn-soft">
          This browser is not letting VaaNi save progress (private browsing or storage blocked). You can still learn, but
          your place will not be remembered after you close the page.
        </p>
      ) : null}

      {voice.sttSupported === false ? (
        <p className="card bg-accent-soft">
          Voice input isn&apos;t available in this browser, so type your questions and answers instead — everything works
          with the keyboard. For voice, try Chrome or Edge.
        </p>
      ) : null}
      {voice.error ? (
        <div role="alert" className="card flex flex-wrap items-center gap-3 border-bad bg-bad-soft">
          <p className="flex-1">{voice.error}</p>
          <button type="button" className="btn" onClick={voice.clearError}>
            Dismiss
          </button>
        </div>
      ) : null}
      {tutor.error ? (
        <p role="status" className="card border-warn bg-warn-soft">
          {tutor.error}
        </p>
      ) : null}

      {!started ? (
        <StartPanel
          lesson={lesson}
          loaded={session.loaded}
          hasSaved={!!session.saved && !session.saved.completed}
          savedLabel={session.saved ? phaseLabel(session.saved.position, lesson) : ""}
          onStart={session.startFresh}
          onResume={session.resume}
          onWarmup={session.startWarmup}
          warmupCount={warmupCount}
          screenReaderMode={settings.screenReaderMode}
          prerequisites={lesson.prerequisites.map((id) => catalog.find((l) => l.id === id)?.topic ?? id)}
        />
      ) : (
        <div className="grid items-start gap-5 lg:grid-cols-[minmax(0,1fr)_24rem]">
          <div className="flex min-w-0 flex-col gap-5">
          <section aria-labelledby="phase-heading" className="card flex flex-col gap-4">
            <div className="flex flex-wrap items-baseline justify-between gap-2">
              <h2 id="phase-heading" ref={phaseRef} tabIndex={-1} className="text-2xl font-bold">
                {repair
                  ? `Refresher: ${repair.r.title}`
                  : warm
                    ? `Warm-up: question ${warm.index + 1} of ${warm.items.length}`
                    : phaseLabel(step, lesson)}
              </h2>
              <p className="text-sm font-semibold text-muted">{progressPct}% through the lesson</p>
            </div>
            <div
              role="progressbar"
              aria-label="Lesson progress"
              aria-valuenow={progressPct}
              aria-valuemin={0}
              aria-valuemax={100}
              className="progress-track"
            >
              <div className="progress-fill" style={{ width: `${progressPct}%` }} />
            </div>

            {warm && warmQ ? (
              <div className="flex flex-col gap-3" data-testid="warmup">
                <p className="text-muted">
                  Ideas you already know will be skipped in the lesson. One try each, no hints. Say skip if you don&apos;t
                  know.
                </p>
                <div className="rounded-2xl border-2 border-accent bg-accent-soft p-5">
                  <p className="text-sm font-semibold text-muted">Warm-up question</p>
                  <p className="text-xl font-semibold" data-testid="warmup-prompt">
                    {warmQ.prompt}
                  </p>
                </div>
                <p>
                  <button type="button" className="btn" onClick={session.back}>
                    Skip the warm-up
                  </button>
                </p>
              </div>
            ) : null}
            {!warm && step.kind === "welcome" ? (
              <div>
                <h3 className="font-semibold">You will learn to</h3>
                <ul className="ml-5 list-disc">
                  {lesson.objectives.map((o) => (
                    <li key={o}>{o}</li>
                  ))}
                </ul>
              </div>
            ) : null}
            {section ? <p className="text-lg leading-relaxed sm:text-xl">{section.narration}</p> : null}
            {section ? (
              <SectionTools section={section} onHearGraph={session.hearGraph} onWorkedExample={session.workedExample} />
            ) : null}
            {!repair && !warm && step.kind === "review" ? <ReviewCard view={reviewView(lesson)} /> : null}
            {repair && repairQ ? (
              <div className="flex flex-col gap-3" data-testid="refresher">
                <p className="text-sm text-muted">
                  From {repair.r.topic} · question {repair.index + 1} of {repair.items.length} · then back to this lesson
                </p>
                <p className="text-lg leading-relaxed">
                  {repair.r.explanation}
                  {repair.r.example ? ` For example: ${repair.r.example}` : ""}
                </p>
                <div className="rounded-2xl border-2 border-accent bg-accent-soft p-5">
                  <p className="text-sm font-semibold text-muted">Refresher question</p>
                  <p className="text-xl font-semibold" data-testid="refresher-prompt">
                    {repairQ.prompt}
                  </p>
                </div>
                <p>
                  <button type="button" className="btn" onClick={session.back}>
                    Back to the lesson now
                  </button>
                </p>
              </div>
            ) : null}
            {question ? (
              <div className="rounded-2xl border-2 border-accent bg-accent-soft p-5">
                <p className="text-sm font-semibold text-muted">Question</p>
                <p className="text-xl font-semibold" data-testid="question-prompt" lang={shownLang}>
                  {shownPrompt}
                </p>
                <p className="mt-1 text-sm text-muted">
                  {question.type === "numeric" ? "Answer with a number — words like “twenty five” work too." : "Answer in a few words."}
                </p>
              </div>
            ) : null}
            {offer ? (
              <div role="group" aria-labelledby="offer-text" className="card flex flex-col gap-2 border-warn bg-warn-soft" data-testid="refresher-offer">
                <p id="offer-text">
                  This builds on <strong>{offer.title}</strong>, from {offer.topic}. A quick refresher first? About 3 minutes.
                </p>
                <p className="flex flex-wrap gap-2">
                  <button type="button" className="btn btn-primary" onClick={session.acceptRefresher}>
                    Yes, refresh it
                  </button>
                  <button type="button" className="btn" onClick={session.declineRefresher}>
                    No, carry on
                  </button>
                </p>
              </div>
            ) : null}
            {step.kind === "summary" && summary ? <Summary summary={summary} lesson={lesson} onRevise={session.reviseConcept} /> : null}
          </section>

          <div className="card flex flex-col gap-2">
          <VoiceStatus state={state} transcript={voice.listening ? voice.transcript : undefined} />

          <AnswerInput
            answering={answering}
            listening={voice.listening}
            micAvailable={micAvailable}
            onSubmit={(t) => session.handleInput(t, "typed")}
            onToggleMic={session.toggleMic}
            onPushToTalk={(down) => {
              if (down && !voice.listening) voice.startListening();
              else if (!down && voice.listening) voice.stopListening();
            }}
            micShortcut={keys ? ariaShortcut("toggleMic", keys) : undefined}
            inputRef={inputRef}
          />
          </div>

          <VoiceControls
            answering={answering}
            speaking={voice.speaking || tutor.busy}
            paused={voice.paused}
            disabled={step.kind === "summary"}
            rate={settings.rate}
            showQuiz={step.kind !== "quiz" && step.kind !== "summary"}
            onNext={session.next}
            onRepeat={session.repeat}
            onSimplify={session.simplify}
            onExample={session.example}
            onHint={session.hint}
            onPauseResume={session.pauseResume}
            onStop={session.stop}
            onQuiz={session.quiz}
            onSlower={session.slower}
            onFaster={session.faster}
            onBack={session.back}
            onWhere={session.whereAmI}
            onMore={session.more}
            onUndo={session.canUndo ? session.undo : undefined}
            allowMore={!repair}
            keys={keys}
          />

          <section aria-labelledby="talk-heading" className="card flex flex-col gap-2" data-testid="talk-card">
            <h2 id="talk-heading" className="text-lg font-semibold">
              Talk freely
            </h2>
            <p className="text-muted">
              Chat about this lesson in your own words, in English, Hindi or Gujarati. VaaNi replies and asks you something back. Or say
              &ldquo;talk freely&rdquo;.
            </p>
            <div>
              <button
                type="button"
                className={session.talking ? "btn btn-primary" : "btn"}
                aria-pressed={session.talking}
                onClick={session.talking ? session.stopTalk : session.startTalk}
                disabled={!!repair}
                data-testid="talk-freely"
              >
                {session.talking ? "Talk freely: on. Back to the lesson" : "Talk freely"}
              </button>
            </div>
            {session.talking ? (
              <p data-testid="talk-status">
                On: everything you say goes to the conversation. Say &ldquo;back to the lesson&rdquo; to carry on where you were.
              </p>
            ) : null}
          </section>

          {session.explainLangs.length > 1 ? (
            <fieldset className="card">
              <legend className="float-left mb-1 w-full text-lg font-semibold">Explain in</legend>
              <p className="clear-left text-sm text-muted">
                Or say &ldquo;Hindi mein samjhao&rdquo;, &ldquo;Gujarati ma samjavo&rdquo; or &ldquo;English mein&rdquo;.
                {session.explainLangs.some((l) => l !== "en" && translations?.[l] && coverage(lesson, translations[l]!).complete)
                  ? "Lessons marked whole lesson are fully in that language, questions, hints and feedback too; in the others, questions stay in English. "
                  : "Questions stay in English. "}
                You can answer in any of these languages. Hindi and Gujarati text are drafts awaiting review by native
                speakers.
              </p>
              <div className="mt-2 flex flex-wrap gap-2">
                {session.explainLangs.map((l) => (
                  <button
                    key={l}
                    type="button"
                    className={session.explainLang === l ? "btn btn-primary" : "btn"}
                    lang={EXPLAIN_NAMES[l].lang}
                    aria-pressed={session.explainLang === l}
                    onClick={() => session.switchExplain(l)}
                  >
                    {/* Shape as well as colour shows the choice (WCAG 1.4.1). */}
                    {session.explainLang === l ? <span aria-hidden="true">✓ </span> : null}
                    {EXPLAIN_NAMES[l].label}
                    {l !== "en" && translations?.[l] && coverage(lesson, translations[l]!).complete ? " (whole lesson)" : ""}
                  </button>
                ))}
              </div>
            </fieldset>
          ) : null}

          <section aria-labelledby="braille-heading" className="card flex flex-col gap-2">
            <h2 id="braille-heading" className="text-lg font-semibold">
              Braille notes
            </h2>
            <p className="text-sm text-muted">
              The whole lesson as a braille file (.brf) for an embosser or a braille display: 40 cells a line, 25 lines a
              page. English in UEB grade 1, Hindi and Gujarati in Bharati Braille. Not yet checked by a braille
              transcriber.
            </p>
            <div className="flex flex-wrap gap-2">
              {session.explainLangs.map((l) => (
                <button
                  key={l}
                  type="button"
                  className="btn"
                  data-testid={`braille-${l}`}
                  onClick={() => {
                    const code = l === "en" ? "en" : l === "hi-IN" ? "hi" : "gu";
                    // braille tables load only when asked for
                    void import("@/lib/braille/notes").then(({ lessonBraille }) => {
                      const doc = lessonBraille(lesson, code, l === "en" ? undefined : translations?.[l]);
                      downloadText(`vaani-${lesson.id}-${code}.brf`, doc.brf, "text/plain");
                    });
                  }}
                >
                  Download braille notes, {EXPLAIN_NAMES[l].label}
                </button>
              ))}
            </div>
          </section>

          </div>

          <div className="flex min-w-0 flex-col gap-5 lg:sticky lg:top-24">
          <TranscriptLog entries={session.entries} />

          <section aria-labelledby="concepts-heading" className="card">
            <p className="eyebrow" aria-hidden="true">Mastery</p>
            <h2 id="concepts-heading" className="text-lg font-semibold">
              Your understanding — {mastery.mastered} of {mastery.total} concepts mastered
            </h2>
            <ul className="mt-3 flex flex-col gap-2.5">
              {lesson.concepts.map((c) => {
                const m = session.concepts[c.id] ?? emptyMastery(c.id);
                return (
                  <li key={c.id} className="flex items-start gap-2.5">
                    <MasteryIcon status={m.status} />
                    <span>
                      <span className="font-semibold">{c.title}:</span> {describeMastery(m)}
                    </span>
                  </li>
                );
              })}
            </ul>
          </section>

          {settings.shortcuts ? (
            <p className="text-sm text-muted">
              Tip: press <span className="kbd">{shortcutLabel("help", settings.shortcutKeys)}</span> for keyboard shortcuts.
            </p>
          ) : null}
          </div>
        </div>
      )}

      <dialog
        ref={helpRef}
        aria-labelledby="help-title"
        className="card m-auto max-w-lg backdrop:bg-black/50"
        onClose={() => inputRef.current?.focus()}
      >
        <h2 id="help-title" className="text-xl font-semibold">
          Keyboard shortcuts
        </h2>
        <p className="text-muted">
          {settings.shortcutKeys === "alt-shift"
            ? "Hold Alt and Shift with a letter. These work with NVDA, JAWS and VoiceOver, even while you type in the answer box."
            : "Single keys. They don't work while you are typing in the text box (except Escape)."}{" "}
          In the empty answer box, hold Space to talk.
        </p>
        <dl className="mt-3 grid grid-cols-[auto_1fr] gap-x-4 gap-y-1">
          {SHORTCUTS.map((s) => (
            <div key={s.action} className="contents">
              <dt>
                <span className="kbd">{shortcutLabel(s.action, settings.shortcutKeys)}</span>
              </dt>
              <dd>{s.label}</dd>
            </div>
          ))}
        </dl>
        <p className="mt-3">You can also say or type: next, go back, where am I, repeat, read the question, spell it, more practice, undo, back to basics, simplify, example, hint, skip, quiz me, slower, faster, louder, quieter. At the welcome, say warm up to skip what you already know.</p>
        <form method="dialog" className="mt-4">
          <button className="btn btn-primary" autoFocus>
            Close
          </button>
        </form>
      </dialog>
    </div>
  );
}

function StartPanel(props: {
  lesson: Lesson;
  loaded: boolean;
  hasSaved: boolean;
  savedLabel: string;
  screenReaderMode: boolean;
  prerequisites: string[];
  onStart: () => void;
  onResume: () => void;
  onWarmup: () => void;
  warmupCount: number;
}) {
  const { lesson } = props;
  // Restarting loses the saved place, so it asks first (mastery is kept).
  const [confirmRestart, setConfirmRestart] = useState(false);
  const confirmRef = useRef<HTMLParagraphElement>(null);
  useEffect(() => {
    if (confirmRestart) confirmRef.current?.focus();
  }, [confirmRestart]);
  return (
    <section aria-labelledby="start-heading" className="card flex flex-col gap-5 sm:flex-row sm:items-center sm:gap-8">
      <div className="hidden shrink-0 sm:block" data-state="ready" aria-hidden="true">
        <div className="orb-stage">
          <span className="orb" />
        </div>
      </div>
      <div className="flex flex-col gap-4">
      <h2 id="start-heading" className="text-2xl font-bold">
        {props.hasSaved ? "Welcome back" : "Ready when you are"}
      </h2>
      <p>
        VaaNi will explain {lesson.topic.toLowerCase()} out loud, check your understanding with short questions, and
        answer anything you ask. Use your voice or the keyboard.
        {props.screenReaderMode ? " Screen-reader mode is on, so VaaNi will speak through your screen reader." : ""}
      </p>
      {props.prerequisites.length ? (
        <p className="text-sm text-muted">Builds on: {props.prerequisites.join(", ")}.</p>
      ) : null}
      <div className="flex flex-wrap gap-3">
        {props.hasSaved ? (
          <>
            <button type="button" className="btn btn-primary btn-lg" onClick={props.onResume} disabled={!props.loaded}>
              Continue: {props.savedLabel}
            </button>
            <button
              type="button"
              className="btn btn-lg"
              onClick={() => setConfirmRestart(true)}
              disabled={!props.loaded}
              aria-expanded={confirmRestart}
            >
              Start from the beginning
            </button>
          </>
        ) : (
          <>
            <button type="button" className="btn btn-primary btn-lg" onClick={props.onStart} disabled={!props.loaded}>
              Start lesson
            </button>
            {props.warmupCount >= 2 ? (
              <button type="button" className="btn btn-lg" onClick={props.onWarmup} disabled={!props.loaded}>
                Warm up first ({props.warmupCount} quick questions)
              </button>
            ) : null}
          </>
        )}
      </div>
      {confirmRestart ? (
        <div role="group" aria-labelledby="restart-q" className="card flex flex-col gap-2 border-warn bg-warn-soft" data-testid="restart-confirm">
          <p id="restart-q" ref={confirmRef} tabIndex={-1}>
            Start again from the beginning? You will lose your place ({props.savedLabel}). What you have learned is kept.
          </p>
          <p className="flex flex-wrap gap-2">
            <button type="button" className="btn btn-primary" onClick={props.onStart}>
              Yes, start again
            </button>
            <button type="button" className="btn" onClick={() => setConfirmRestart(false)}>
              No, keep my place
            </button>
          </p>
        </div>
      ) : null}
      <p className="text-sm text-muted">
        {props.warmupCount >= 2 && !props.hasSaved
          ? "The warm-up finds what you already know, so the lesson can skip it. "
          : ""}
        Starting the lesson turns on VaaNi&apos;s voice. You can stop it any time with the Stop button or the Escape key.
      </p>
      </div>
    </section>
  );
}

function Summary({
  summary,
  lesson,
  onRevise,
}: {
  summary: NonNullable<ReturnType<typeof useLearningSession>["summary"]>;
  lesson: Lesson;
  onRevise: (conceptId: string) => void;
}) {
  const weak = lesson.concepts.filter((c) => summary.needsRevision.includes(c.id));
  const rec = summary.recommendation;
  return (
    <div className="flex flex-col gap-3" data-testid="summary">
      {summary.improvement ? (
        <p className="rounded-lg border-2 border-ok bg-ok-soft p-3" data-testid="improvement">
          {summary.improvement}
        </p>
      ) : null}
      <p className="text-lg">
        Quiz: <strong>{summary.correct}</strong> of {summary.total} correct. Concepts mastered: {summary.mastered} of{" "}
        {summary.concepts}.
      </p>
      {weak.length ? (
        <div>
          <h3 className="font-semibold">Worth revising</h3>
          <ul className="mt-1 flex flex-wrap gap-2">
            {weak.map((c) => (
              <li key={c.id}>
                <button type="button" className="btn" onClick={() => onRevise(c.id)}>
                  Revise {c.title}
                </button>
              </li>
            ))}
          </ul>
        </div>
      ) : null}
      {rec ? (
        <div className="rounded-lg bg-accent-soft p-3">
          <p>{rec.reason}</p>
          {rec.lessonId !== lesson.id ? (
            <Link href={`/learn/${rec.lessonId}`} className="btn btn-primary mt-2">
              Go to next lesson
            </Link>
          ) : null}
        </div>
      ) : null}
      <LessonCertificate lessonId={lesson.id} />
      <Link href="/progress" className="link">
        See all your progress, streaks and badges
      </Link>
    </div>
  );
}

/** Download this lesson's certificate (in the explanation language) right after the quiz. */
function LessonCertificate({ lessonId }: { lessonId: string }) {
  const log = useRewards();
  const done = latestCompletion(log, lessonId);
  if (!done) return null;
  const save = (lang: CertLang) => downloadText(`vaani-certificate-${lessonId}.html`, certificateHtml(done, log.name, lang), "text/html");
  return (
    <div className="flex flex-wrap items-center gap-2" data-testid="lesson-certificate">
      <button type="button" className="btn" onClick={() => save("en")}>
        Download certificate
      </button>
      <button type="button" className="btn" onClick={() => save("hi")}>
        Certificate in Hindi
      </button>
      <button type="button" className="btn" onClick={() => save("gu")}>
        Certificate in Gujarati
      </button>
    </div>
  );
}

/** Shape and colour for a concept's state; the state is always also in words. */
function MasteryIcon({ status }: { status: MasteryStatus }) {
  const common = { "aria-hidden": true, width: 22, height: 22, viewBox: "0 0 24 24", className: "mt-0.5 shrink-0" } as const;
  if (status === "mastered")
    return (
      <svg {...common}>
        <circle cx="12" cy="12" r="11" fill="var(--ok)" />
        <path d="M7 12.5l3.2 3.2L17 9" fill="none" stroke="var(--surface)" strokeWidth="2.6" strokeLinecap="round" strokeLinejoin="round" />
      </svg>
    );
  if (status === "learning")
    return (
      <svg {...common}>
        <circle cx="12" cy="12" r="9.5" fill="none" stroke="var(--saffron)" strokeWidth="2.6" strokeDasharray="3 3.2" />
      </svg>
    );
  if (status === "needs-revision")
    return (
      <svg {...common}>
        <circle cx="12" cy="12" r="11" fill="var(--bad)" />
        <path d="M12 6.5v7M12 17v.5" stroke="var(--surface)" strokeWidth="2.6" strokeLinecap="round" />
      </svg>
    );
  return (
    <svg {...common}>
      <circle cx="12" cy="12" r="9.5" fill="none" stroke="var(--muted)" strokeWidth="2" />
    </svg>
  );
}

// Recap and common mistakes, as lists the student can review at their own pace.
function ReviewCard({ view }: { view: { recap: string[]; mistakes: string[] } }) {
  return (
    <div className="flex flex-col gap-4" data-testid="review">
      {view.recap.length ? (
        <div>
          <h3 className="text-lg font-semibold">What you learned</h3>
          <ol className="ml-5 flex list-decimal flex-col gap-1">
            {view.recap.map((r) => (
              <li key={r}>{r}</li>
            ))}
          </ol>
        </div>
      ) : null}
      {view.mistakes.length ? (
        <div className="rounded-2xl border-2 border-warn bg-warn-soft p-4">
          <h3 className="text-lg font-semibold">Common mistakes to watch out for</h3>
          <ol className="ml-5 flex list-decimal flex-col gap-1">
            {view.mistakes.map((m) => (
              <li key={m}>{m}</li>
            ))}
          </ol>
        </div>
      ) : null}
      <p className="text-sm text-muted">Say next for the practice questions, or repeat to hear this again.</p>
    </div>
  );
}
