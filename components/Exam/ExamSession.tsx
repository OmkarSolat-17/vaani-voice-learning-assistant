"use client";

import Link from "next/link";
import { useCallback, useEffect, useRef, useState, useSyncExternalStore } from "react";
import type { Lesson } from "@/lib/lessons/types";
import { groupBySubject } from "@/lib/lessons/subjects";
import { useAnnouncer } from "@/components/AccessibleUI/Announcer";
import { AnswerInput } from "@/components/Learn/AnswerInput";
import { VoiceStatus, type VoiceState } from "@/components/Learn/VoiceStatus";
import { TranscriptLog, type EntryTone, type TranscriptEntry } from "@/components/Learn/TranscriptLog";
import { useVoice } from "@/lib/speech/useVoice";
import { sayAloud } from "@/lib/speech/sayable";
import { useSettings } from "@/lib/settings/useSettings";
import { playEarcon, vibrate, type Earcon } from "@/lib/audio/earcons";
import {
  buildPaper,
  compensatoryMinutes,
  examTick,
  examTurn,
  introText,
  loadExamHistory,
  markExam,
  MINUTES_PER_QUESTION,
  msLeft,
  minutesInWords,
  paperMinutes,
  questionText,
  resultText,
  saveExamResult,
  startExam,
  type ExamResult,
  type ExamState,
  type TimeMode,
} from "@/lib/exam/exam";

let entryId = 0;
const noopSubscribe = () => () => {};
const COUNTS = [5, 10, 15, 20];

// Exam practice (Phase 7.4): a spoken paper with a reader's and a scribe's
// rules. All exam logic is in lib/exam/exam.ts; this component wires it to
// the voice, the timer and the page.
export function ExamSession({
  lessons,
}: {
  lessons: (Pick<Lesson, "id" | "topic" | "concepts" | "quiz" | "practice" | "misconceptions"> & { subject?: string })[];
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
  const groups = groupBySubject(lessons);
  // A real paper is one subject: start with the first subject's lessons ticked.
  const [chosen, setChosen] = useState<string[]>(() => (groups[0]?.[1] ?? lessons).map((l) => l.id));
  const [count, setCount] = useState(10);
  const [timeMode, setTimeMode] = useState<TimeMode>("extra");
  const [exam, setExam] = useState<ExamState | null>(null);
  const [result, setResult] = useState<ExamResult | null>(null);
  // Read saved papers only after hydration (the server has no localStorage).
  const hydrated = useSyncExternalStore(noopSubscribe, () => true, () => false);
  const [, setHistoryVersion] = useState(0);
  const history: ExamResult[] = hydrated ? loadExamHistory() : [];
  const [entries, setEntries] = useState<TranscriptEntry[]>([]);
  const [now, setNow] = useState(0); // set when a paper starts
  const headingRef = useRef<HTMLHeadingElement>(null);
  const settingsRef = useRef(settings);
  const examRef = useRef(exam);
  const lastSpoken = useRef("");
  useEffect(() => {
    settingsRef.current = settings;
    examRef.current = exam;
  });

  const cue = (e: Earcon) => {
    if (settingsRef.current.earcons) playEarcon(e);
    if (settingsRef.current.haptics) vibrate(e);
  };
  const say = useCallback(
    (text: string, opts: { tone?: EntryTone; queue?: boolean; assertive?: boolean } = {}) => {
      if (!text) return;
      lastSpoken.current = text;
      setEntries((e) => [...e, { id: ++entryId, role: "tutor" as const, text, tone: opts.tone }].slice(-60));
      const s = settingsRef.current;
      if (s.autoSpeak && !s.screenReaderMode && voice.ttsSupported !== false) voice.speak(text, { queue: opts.queue });
      else announce(text, { assertive: opts.assertive });
    },
    [announce, voice],
  );
  const focusHeading = () => setTimeout(() => headingRef.current?.focus(), 0);

  const misconceptions = Object.fromEntries(lessons.map((l) => [l.id, l.misconceptions]));

  const finish = (st: ExamState) => {
    const r = markExam(st, misconceptions, Date.now());
    saveExamResult(r);
    setHistoryVersion((v) => v + 1);
    setExam(null);
    examRef.current = null;
    setResult(r);
    cue("complete");
    say(resultText(r), { tone: "notice", queue: true });
    focusHeading();
  };

  const apply = (input: string, source: "voice" | "typed") => {
    const st = examRef.current;
    if (!st) return;
    const r = examTurn(st, input, source);
    examRef.current = r.state;
    setExam(r.state);
    if (r.say === "") {
      voice.cancelSpeech();
      return;
    }
    if (r.state.index !== st.index) focusHeading();
    if (r.state.answers[st.index] !== st.answers[st.index]) cue("correct");
    if (r.state.pending !== null && r.state.pending !== st.pending) cue("notice");
    if (r.finish) {
      say(r.say);
      finish(r.state);
    } else say(r.say);
  };

  const start = () => {
    const picked = lessons.filter((l) => chosen.includes(l.id));
    if (!picked.length) return say("Choose at least one lesson for the paper.", { assertive: true });
    const paper = buildPaper(picked as Lesson[], { count, seed: Math.floor(Math.random() * 2 ** 31), timeMode });
    const st = startExam(paper, Date.now());
    setResult(null);
    setEntries([]);
    setExam(st);
    examRef.current = st;
    setNow(Date.now());
    say(introText(paper));
    say(questionText(st, 0), { queue: true });
    focusHeading();
  };

  // Clock: time warnings and the end of time.
  useEffect(() => {
    if (!exam || exam.paper.minutes === null) return;
    const id = setInterval(() => {
      const st = examRef.current;
      if (!st) return;
      const t = Date.now();
      setNow(t);
      const r = examTick(st, t);
      if (!r) return;
      examRef.current = r.state;
      setExam(r.state);
      cue("notice");
      say(r.say, { tone: "notice", assertive: true });
      if (r.finish) finish(r.state);
    }, 5000);
    return () => clearInterval(id);
    // eslint-disable-next-line react-hooks/exhaustive-deps -- one clock per paper
  }, [exam?.paper.id]);

  // Finalised speech -> exam turn.
  const lastResult = useRef(0);
  const applyRef = useRef(apply);
  useEffect(() => {
    applyRef.current = apply;
  });
  useEffect(() => {
    const r = voice.finalResult;
    if (r && r.id !== lastResult.current) {
      lastResult.current = r.id;
      if (!examRef.current) return;
      setEntries((e) => [...e, { id: ++entryId, role: "student" as const, text: r.text }].slice(-60));
      applyRef.current(r.text, "voice");
    }
  }, [voice.finalResult]);

  const typed = (t: string) => {
    if (!t.trim()) return;
    setEntries((e) => [...e, { id: ++entryId, role: "student" as const, text: t }].slice(-60));
    apply(t, "typed");
  };

  const state: VoiceState = voice.listening ? "listening" : voice.paused ? "paused" : voice.speaking ? "speaking" : "ready";
  const toggle = (id: string) => setChosen((c) => (c.includes(id) ? c.filter((x) => x !== id) : [...c, id]));
  const minutesFor = (m: TimeMode) => paperMinutes(count, m);
  const q = exam ? exam.paper.questions[exam.index] : null;
  const left = exam ? msLeft(exam, now) : null;
  const answeredCount = exam ? exam.answers.filter((a) => a !== null).length : 0;

  return (
    <div className="flex flex-col gap-6">
      <h1 className="text-3xl font-bold">Exam practice</h1>

      {!exam && !result ? (
        <section aria-labelledby="exam-setup" className="card flex flex-col gap-4" data-testid="exam-setup">
          <h2 id="exam-setup" ref={headingRef} tabIndex={-1} className="text-xl font-semibold">
            Set up a practice paper
          </h2>
          <p className="text-muted">
            Like a board exam with a reader and a scribe: VaaNi reads each question, you can ask for it again, and your
            answer is read back before it is written down. No hints, and no marking until you hand in.
          </p>
          {groups.map(([subject, list]) => (
            <fieldset key={subject} className="flex flex-col gap-2">
              <legend className="font-semibold">
                {groups.length > 1 && subject ? `${subject} lessons in the paper` : "Lessons in the paper"}
              </legend>
              {list.map((l) => (
                <label key={l.id} className="flex items-center gap-2">
                  <input type="checkbox" checked={chosen.includes(l.id)} onChange={() => toggle(l.id)} />
                  {l.topic}
                </label>
              ))}
            </fieldset>
          ))}
          <label className="flex flex-col gap-1">
            <span className="font-semibold">Number of questions</span>
            <select className="field max-w-xs" value={count} onChange={(e) => setCount(Number(e.target.value))}>
              {COUNTS.map((n) => (
                <option key={n} value={n}>
                  {n} questions
                </option>
              ))}
            </select>
          </label>
          <fieldset className="flex flex-col gap-2">
            <legend className="font-semibold">Time</legend>
            <label className="flex items-center gap-2">
              <input type="radio" name="time" checked={timeMode === "extra"} onChange={() => setTimeMode("extra")} />
              With extra time: {minutesFor("extra")} minutes (includes {compensatoryMinutes(Math.ceil(count * MINUTES_PER_QUESTION))}{" "}
              minutes of compensatory time, 20 minutes per hour)
            </label>
            <label className="flex items-center gap-2">
              <input type="radio" name="time" checked={timeMode === "standard"} onChange={() => setTimeMode("standard")} />
              Standard: {minutesFor("standard")} minutes
            </label>
            <label className="flex items-center gap-2">
              <input type="radio" name="time" checked={timeMode === "untimed"} onChange={() => setTimeMode("untimed")} />
              No time limit
            </label>
          </fieldset>
          <p>
            <button type="button" className="btn btn-primary btn-lg" onClick={start} disabled={chosen.length === 0}>
              Start exam
            </button>
          </p>
          {history.length ? (
            <section aria-labelledby="exam-history" className="flex flex-col gap-1">
              <h3 id="exam-history" className="font-semibold">
                Earlier papers on this device
              </h3>
              <ul className="list-disc pl-6">
                {history.slice(0, 5).map((h) => (
                  <li key={h.paperId + h.date}>
                    {new Date(h.date).toLocaleDateString("en-IN", { day: "numeric", month: "long" })}: {h.score} out of {h.total}, in{" "}
                    {h.minutesUsed} minutes
                    {h.repeats ? `, ${h.repeats} repeats` : ""}
                  </li>
                ))}
              </ul>
            </section>
          ) : null}
        </section>
      ) : null}

      {exam && q ? (
        <>
          <section aria-labelledby="exam-q" className="card flex flex-col gap-3 border-2 border-accent" data-testid="exam-question">
            <h2 id="exam-q" ref={headingRef} tabIndex={-1} className="text-xl font-semibold">
              Question {exam.index + 1} of {exam.paper.questions.length}
            </h2>
            <p className="text-lg" data-testid="exam-prompt">
              {q.question.prompt}
            </p>
            <p className="text-sm text-muted">
              {answeredCount} of {exam.paper.questions.length} answered
              {left !== null ? ` · Time left: ${minutesInWords(left)}` : " · No time limit"}
              {exam.repeats[exam.index] ? ` · Read again ${exam.repeats[exam.index]} ${exam.repeats[exam.index] === 1 ? "time" : "times"}` : ""}
            </p>
            {exam.answers[exam.index] !== null ? (
              <p data-testid="exam-saved">
                Saved answer: <strong>{exam.answers[exam.index]}</strong>
              </p>
            ) : null}
            {exam.pending !== null ? (
              <div role="group" aria-label="Confirm your answer" className="flex flex-wrap items-center gap-2" data-testid="exam-pending">
                <span>
                  To write down: <strong>{exam.pending}</strong>
                </span>
                <button type="button" className="btn btn-primary" onClick={() => apply("yes", "voice")}>
                  Yes, save it
                </button>
                <button type="button" className="btn" onClick={() => apply("no", "voice")}>
                  No, change it
                </button>
              </div>
            ) : null}
            <div className="flex flex-wrap gap-2">
              <button type="button" className="btn" onClick={() => apply("read again", "typed")}>
                Read again
              </button>
              <button type="button" className="btn" onClick={() => apply("previous", "typed")} disabled={exam.index === 0}>
                Previous
              </button>
              <button type="button" className="btn" onClick={() => apply("next", "typed")} disabled={exam.index + 1 >= exam.paper.questions.length}>
                Next
              </button>
              <button type="button" className="btn border-bad text-bad" onClick={() => apply("finish exam", "typed")}>
                {exam.confirmingFinish ? "Yes, hand in now" : "Finish exam"}
              </button>
            </div>
          </section>

          <VoiceStatus state={state} transcript={voice.listening ? voice.transcript : undefined} />
          <AnswerInput
            answering
            listening={voice.listening}
            micAvailable={voice.sttSupported === true}
            onSubmit={typed}
            onToggleMic={() => (voice.listening ? voice.stopListening() : voice.startListening())}
            onPushToTalk={(down) => {
              if (down && !voice.listening) voice.startListening();
              else if (!down && voice.listening) voice.stopListening();
            }}
          />

          <nav aria-label="Questions in this paper" className="card">
            <ol className="flex flex-wrap gap-2">
              {exam.paper.questions.map((_, i) => (
                <li key={i}>
                  <button
                    type="button"
                    className={`btn ${i === exam.index ? "btn-primary" : ""}`}
                    aria-current={i === exam.index ? "step" : undefined}
                    aria-label={`Question ${i + 1}, ${exam.answers[i] !== null ? "answered" : "not answered"}`}
                    onClick={() => apply(`question ${i + 1}`, "typed")}
                  >
                    {i + 1}
                    {exam.answers[i] !== null ? " ✓" : ""}
                  </button>
                </li>
              ))}
            </ol>
          </nav>
        </>
      ) : null}

      {result ? (
        <section aria-labelledby="exam-result" className="card flex flex-col gap-4" data-testid="exam-result">
          <h2 id="exam-result" ref={headingRef} tabIndex={-1} className="text-xl font-semibold">
            Result: {result.score} out of {result.total}
          </h2>
          <p>{resultText(result)}</p>
          <ol className="flex flex-col gap-3">
            {result.questions.map((m) => (
              <li key={m.n} className={`rounded border-l-4 p-3 ${m.correct ? "border-ok" : "border-bad"}`}>
                <h3 className="font-semibold">
                  Question {m.n}: {m.correct ? "correct" : m.given === null ? "not answered" : "not correct"}
                </h3>
                <p>{m.prompt}</p>
                <p>
                  Your answer: {m.given ?? "none"}. Correct answer: {sayAloud(m.expected)}.
                  {m.repeats ? ` Read again ${m.repeats} ${m.repeats === 1 ? "time" : "times"}.` : ""}
                </p>
                {!m.correct ? <p className="text-muted">{m.remediation ? `${m.remediation} ` : ""}{m.explanation}</p> : null}
              </li>
            ))}
          </ol>
          <p className="flex flex-wrap gap-2">
            <button type="button" className="btn btn-primary" onClick={() => { setResult(null); focusHeading(); }}>
              New paper
            </button>
            <Link href="/" className="btn">
              Back to lessons
            </Link>
          </p>
        </section>
      ) : null}

      {entries.length ? <TranscriptLog entries={entries} /> : null}
    </div>
  );
}
