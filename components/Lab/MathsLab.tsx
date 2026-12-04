"use client";

import { useCallback, useEffect, useRef, useState, type KeyboardEvent } from "react";
import { useRouter } from "next/navigation";
import { useAnnouncer } from "@/components/AccessibleUI/Announcer";
import { TranscriptLog, type EntryTone, type TranscriptEntry } from "@/components/Learn/TranscriptLog";
import { useVoice } from "@/lib/speech/useVoice";
import { useSettings } from "@/lib/settings/useSettings";
import { playSounds, stopSounds } from "@/lib/lab/player";
import { soundsLength, type Sound } from "@/lib/lab/sonify";
import { labText } from "@/lib/lab/text";
import { setLabHandler } from "@/lib/lab/bus";
import { ACTIVITIES, LAB_INTRO, activityById, parseActivity, type ActivityId } from "@/lib/lab/activities";
import { START_LINE, applyLine, keyToLine, parseLine, type LineState } from "@/lib/lab/numberLine";
import { MAX_SLICES, START_PIZZA, applyPizza, fractionWords, parsePizza, type Pizza } from "@/lib/lab/fractions";
import { applyPercent, parsePercent } from "@/lib/lab/percentBar";
import { CALC_EXAMPLES, solve, type Working } from "@/lib/lab/calculator";
import { STREAK_KEY, TRICKS, drillFor, gradeDrill, parseTrick, type Drill, type Streak, type Trick } from "@/lib/lab/tricks";
import { GRAPH_EXAMPLES, START_GRAPH, applyGraph, keyToGraph, parseGraph, type GraphState } from "@/lib/lab/graph";
import type { SolveState } from "@/lib/lab/stepSolve";
import { SOLVE_EXAMPLES } from "@/lib/lab/solveExamples";
import { GraphPanel } from "./GraphPanel";
import { SolvePanel } from "./SolvePanel";

let entryId = 0;

const spoken = (n: number) => (n < 0 ? `minus ${-n}` : String(n));
const clean = (t: string) =>
  t
    .toLowerCase()
    .replace(/[^a-z0-9\s]/g, " ")
    .replace(/\s+/g, " ")
    .trim();

function loadBest(): Record<string, number> {
  try {
    const v = JSON.parse(localStorage.getItem(STREAK_KEY) ?? "{}") as unknown;
    return v && typeof v === "object" ? (v as Record<string, number>) : {};
  } catch {
    return {};
  }
}

// Audio Maths Lab: numbers, fractions and percentages as sound (pitch + stereo
// position), a calculator that explains each step, and mental-maths drills.
// Everything works by voice, by typing, and by keyboard alone.
export function MathsLab() {
  const router = useRouter();
  const announce = useAnnouncer();
  const [settings] = useSettings();
  const voice = useVoice(announce, {
    lang: settings.lang,
    rate: settings.rate,
    volume: settings.volume,
    earcons: settings.earcons,
    speechOnDevice: settings.speechOnDevice,
  });

  const [activity, setActivity] = useState<ActivityId>("line");
  const [line, setLine] = useState<LineState>(START_LINE);
  const [pizza, setPizza] = useState<Pizza>(START_PIZZA);
  const [compare, setCompare] = useState<{ a: Pizza; b: Pizza } | null>(null);
  const [percent, setPercent] = useState(50);
  const [working, setWorking] = useState<Working | null>(null);
  const [stepIdx, setStepIdx] = useState(0);
  const [trick, setTrick] = useState<Trick | null>(null);
  const [drill, setDrill] = useState<Drill | null>(null);
  const [streak, setStreak] = useState<Streak>({ current: 0, best: 0 });
  const [graph, setGraph] = useState<GraphState>(START_GRAPH);
  const [solveSt, setSolveSt] = useState<SolveState | null>(null);
  const problemNo = useRef(0);
  const walkerRef = useRef<HTMLDivElement>(null);
  const [entries, setEntries] = useState<TranscriptEntry[]>([]);
  const [reply, setReply] = useState("");
  const [text, setText] = useState("");

  const st = useRef({ activity, line, pizza, percent, working, stepIdx, trick, drill, streak, graph, solveSt });
  const settingsRef = useRef(settings);
  useEffect(() => {
    st.current = { activity, line, pizza, percent, working, stepIdx, trick, drill, streak, graph, solveSt };
    settingsRef.current = settings;
  });
  const lastSpoken = useRef("");
  const lastSounds = useRef<Sound[]>([]);
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const sliderRef = useRef<HTMLDivElement>(null);
  const inputRef = useRef<HTMLInputElement>(null);

  useEffect(
    () => () => {
      stopSounds();
      if (timer.current) clearTimeout(timer.current);
    },
    [],
  );

  const quiet = useCallback(() => {
    if (timer.current) clearTimeout(timer.current);
    timer.current = null;
    stopSounds();
    voice.cancelSpeech();
  }, [voice]);

  /** Speak (or announce in screen-reader mode), optionally after the sounds finish. */
  const say = useCallback(
    (msg: string, opts: { after?: number; tone?: EntryTone; log?: boolean; announce?: boolean } = {}) => {
      lastSpoken.current = msg;
      setReply(msg);
      if (opts.log !== false) setEntries((e) => [...e, { id: ++entryId, role: "tutor" as const, text: msg, tone: opts.tone }].slice(-40));
      const go = () => {
        timer.current = null;
        const s = settingsRef.current;
        if (s.autoSpeak && !s.screenReaderMode && voice.ttsSupported !== false) voice.speak(msg);
        else if (opts.announce !== false) announce(msg);
      };
      if (timer.current) clearTimeout(timer.current);
      if (opts.after) timer.current = setTimeout(go, opts.after);
      else go();
    },
    [announce, voice],
  );

  /** Play sounds, then say the words once they finish. */
  const respond = useCallback(
    (speech: string, sounds: Sound[], opts: { tone?: EntryTone; log?: boolean; announce?: boolean } = {}) => {
      quiet();
      let after = 0;
      if (sounds.length) {
        lastSounds.current = sounds;
        playSounds(sounds, settingsRef.current.volume);
        after = soundsLength(sounds) + 150;
      }
      say(speech, { ...opts, after });
    },
    [quiet, say],
  );

  const focusMain = (id: ActivityId) =>
    setTimeout(() => (id === "line" ? sliderRef.current : inputRef.current)?.focus(), 0);

  const switchTo = (id: ActivityId) => {
    const a = activityById(id);
    setActivity(id);
    st.current = { ...st.current, activity: id };
    quiet();
    say(a.help); // each help text starts with the activity's name
    focusMain(id);
  };

  // ---- activities -------------------------------------------------------

  const lineDo = (t: string): boolean => {
    const a = parseLine(t);
    if (!a) return false;
    const r = applyLine(st.current.line, a);
    setLine(r.state);
    st.current = { ...st.current, line: r.state };
    respond(r.speech, r.sounds);
    return true;
  };

  const pizzaDo = (t: string): boolean => {
    const a = parsePizza(t);
    if (!a) return false;
    const r = applyPizza(st.current.pizza, a);
    setPizza(r.pizza);
    setCompare(r.compare ?? null);
    st.current = { ...st.current, pizza: r.pizza };
    respond(r.speech, r.sounds);
    return true;
  };

  const percentDo = (p: number) => {
    setPercent(p);
    st.current = { ...st.current, percent: p };
    const r = applyPercent(p);
    respond(r.speech, r.sounds);
  };

  const readStep = (w: Working, i: number, lead = "") => {
    const last = i === w.steps.length - 1;
    say(`${lead}Step ${i + 1} of ${w.steps.length}: ${w.steps[i].say}${last ? ` That's the last step. ${w.answer}` : ""}`);
  };

  const setStep = (i: number) => {
    setStepIdx(i);
    st.current = { ...st.current, stepIdx: i };
  };

  const calcStep = (cmd: "next" | "repeat" | "why" | "back" | "all" | "answer" | "first"): void => {
    const { working: w, stepIdx: i } = st.current;
    if (!w) return say(`Say a calculation first, like ${CALC_EXAMPLES[0]}.`);
    quiet();
    switch (cmd) {
      case "next":
        if (i + 1 >= w.steps.length) return say(`That was the last step. ${w.answer} Say a new calculation, or all steps.`);
        setStep(i + 1);
        return readStep(w, i + 1);
      case "repeat":
        return readStep(w, i);
      case "why":
        return say(`Why: ${w.steps[i].why}`, { tone: "notice" });
      case "back":
        if (i === 0) return readStep(w, 0, "This is the first step. ");
        setStep(i - 1);
        return readStep(w, i - 1);
      case "first":
        setStep(0);
        return readStep(w, 0);
      case "all":
        setStep(w.steps.length - 1);
        return say(`${w.problem}. ${w.steps.map((s, k) => `Step ${k + 1}: ${s.say}`).join(" ")} ${w.answer}`);
      case "answer":
        return say(w.answer);
    }
  };

  const calcDo = (t: string, raw: string): boolean => {
    const c = clean(raw);
    if (st.current.working) {
      if (/^(?:next|next step|go on|continue|and then|then what|ok next|okay next|carry on)$/.test(c)) return (calcStep("next"), true);
      if (/^(?:repeat step|repeat the step|repeat|again|say (?:it|that) again|pardon)$/.test(c)) return (calcStep("repeat"), true);
      if (/^(?:why|but why|why is that|explain|explain that|how come|why that step)$/.test(c)) return (calcStep("why"), true);
      if (/^(?:previous|previous step|back|go back|step back|last step)$/.test(c)) return (calcStep("back"), true);
      if (/^(?:all steps|read all|read all steps|all|whole working|read everything|show all)$/.test(c)) return (calcStep("all"), true);
      if (/^(?:answer|the answer|just the answer|final answer|tell me the answer)$/.test(c)) return (calcStep("answer"), true);
      if (/^(?:first step|start again|from the start|start over)$/.test(c)) return (calcStep("first"), true);
    }
    const r = solve(t);
    if (r === null) return false;
    if (typeof r === "string") {
      say(r, { tone: "notice" });
      return true;
    }
    setWorking(r);
    st.current = { ...st.current, working: r };
    setStep(0);
    quiet();
    readStep(r, 0, `${r.problem}. ${r.steps.length === 1 ? "1 step" : `${r.steps.length} steps`}. `);
    return true;
  };

  const askDrill = (tr: Trick, lead = "") => {
    const d = drillFor(tr, Math.floor(Math.random() * 2 ** 31));
    setDrill(d);
    st.current = { ...st.current, drill: d };
    say(`${lead}${d.ask}`);
  };

  const startTrick = (tr: Trick) => {
    const best = loadBest()[tr.id] ?? 0;
    const s = { current: 0, best };
    setTrick(tr);
    setStreak(s);
    st.current = { ...st.current, trick: tr, streak: s };
    quiet();
    askDrill(tr, `${tr.name}. ${tr.explain} ${best ? `Your best streak is ${best}. ` : ""}First question: `);
    setTimeout(() => inputRef.current?.focus(), 0);
  };

  const tricksList = () =>
    `Choose a trick: ${TRICKS.map((x, i) => `${i + 1}, ${x.name}`).join("; ")}. Say its name or number.`;

  const tricksDo = (t: string, raw: string): boolean => {
    const c = clean(raw);
    const { trick: tr, drill: d, streak: s } = st.current;
    if (tr && d) {
      if (/^(?:hint|help me|clue|give me a hint)$/.test(c)) {
        say(`Hint: ${d.hint.split(/[.;] /)[0].replace(/[.;]$/, "")}.`, { tone: "notice" });
        return true;
      }
      if (/^(?:explain|how|how does it work|explain the trick|the trick|what s the trick)$/.test(c)) {
        say(`${tr.explain} Now: ${d.ask}`);
        return true;
      }
      if (/^(?:repeat|again|repeat the question|read the question|pardon|what)$/.test(c)) {
        say(d.ask, { log: false });
        return true;
      }
      if (/^(?:skip|pass|next|next question|another|new question|i don t know|dont know|don t know)$/.test(c)) {
        const ns = { current: 0, best: s.best };
        setStreak(ns);
        st.current = { ...st.current, streak: ns };
        askDrill(tr, `The answer was ${d.answer}. ${d.hint} Next: `);
        return true;
      }
      if (/^(?:stop|stop drill|other trick|another trick|change trick|different trick|choose a trick|tricks|list tricks)$/.test(c)) {
        setDrill(null);
        setTrick(null);
        st.current = { ...st.current, drill: null, trick: null };
        say(`Streak ended at ${s.current}. ${tricksList()}`);
        return true;
      }
      if (/\d/.test(t) && !/\btrick\b|squar|percent|times \d/.test(t)) {
        const r = gradeDrill(d, t, s);
        setStreak(r.streak);
        st.current = { ...st.current, streak: r.streak };
        if (r.streak.best > s.best) {
          const all = loadBest();
          all[tr.id] = r.streak.best;
          try {
            localStorage.setItem(STREAK_KEY, JSON.stringify(all));
          } catch {
            /* private mode: streak still works for this visit */
          }
        }
        if (settingsRef.current.earcons) {
          void import("@/lib/audio/earcons").then((m) => m.playEarcon(r.correct ? "correct" : "incorrect"));
        }
        askDrill(tr, `${r.speech} Next: `);
        setEntries((e) => [...e, { id: ++entryId, role: "system" as const, text: r.correct ? "Correct" : "Not quite", tone: r.correct ? ("correct" as const) : ("incorrect" as const) }].slice(-40));
        return true;
      }
    }
    const pick = parseTrick(t);
    if (pick) {
      startTrick(pick);
      return true;
    }
    return false;
  };

  // ---- audio graphs and solve with me ----------------------------------------

  const graphDo = (raw: string): boolean => {
    const a = parseGraph(raw, st.current.graph);
    if (!a) return false;
    const r = applyGraph(st.current.graph, a);
    setGraph(r.state);
    st.current = { ...st.current, graph: r.state };
    respond(r.speech, r.sounds, { tone: a.kind === "error" ? "notice" : undefined });
    return true;
  };

  // Solve with me's engine is loaded just after the page opens, not with it (JS budget).
  const solver = useRef<typeof import("@/lib/lab/stepSolve") | null>(null);
  const [engine, setEngine] = useState<typeof import("@/lib/lab/stepSolve") | null>(null);
  const loadSolver = () =>
    solver.current
      ? Promise.resolve(solver.current)
      : import("@/lib/lab/stepSolve").then((m) => {
          solver.current = m;
          setEngine(m);
          return m;
        });

  const earcon = (ok: boolean) => {
    if (settingsRef.current.earcons) void import("@/lib/audio/earcons").then((m) => m.playEarcon(ok ? "correct" : "incorrect"));
  };

  const beginSolve = (text: string): boolean => {
    const m = solver.current;
    if (!m) {
      // first use before the solver finished loading: try again once it has
      void loadSolver().then(() => handleRef.current(text, true));
      return true;
    }
    const s = m.startSolve(text);
    if (!s) return false;
    if ("error" in s) {
      say(s.error, { tone: "notice" });
      return true;
    }
    setSolveSt(s);
    st.current = { ...st.current, solveSt: s };
    quiet();
    say(`Let's solve ${m.sayProblem(s)}. ${m.renameNote(s)}What's your first step? Say what you do to both sides, or the new line. Say hint if you're stuck.`);
    setTimeout(() => inputRef.current?.focus(), 0);
    return true;
  };

  const solveDo = (raw: string): boolean => {
    const c = clean(raw);
    const m = solver.current;
    if (!m) {
      void loadSolver().then(() => handleRef.current(raw, true));
      return true;
    }
    if (/^(?:new problem|another|another one|next problem|new equation|give me one|give me a problem|give me an equation|next one|different problem)$/.test(c))
      return beginSolve(m.problemFor(problemNo.current++));
    const cur = st.current.solveSt;
    if (/^solve\b/.test(c) || !cur) {
      if (beginSolve(raw)) return true;
      if (!cur) return false;
    }
    const inp = m.parseStep(raw);
    if (!inp) return false;
    const r = m.applyStep(cur, inp);
    setSolveSt(r.state);
    st.current = { ...st.current, solveSt: r.state };
    quiet();
    if (r.tone === "correct" || r.tone === "incorrect") earcon(r.tone === "correct");
    say(r.speech, { tone: r.tone === "neutral" ? undefined : r.tone });
    return true;
  };

  const onWalkerKey = (e: KeyboardEvent<HTMLDivElement>) => {
    const g = st.current.graph;
    const a = keyToGraph(e.key, e.shiftKey, g);
    if (!a) return;
    e.preventDefault();
    if (!g.plots.length) return say("Plot a line first, like y equals 2 x plus 1.");
    const r = applyGraph(g, a);
    setGraph(r.state);
    st.current = { ...st.current, graph: r.state };
    // Arrow keys: short, and silent in screen-reader mode (the slider's value is read).
    respond(r.speech, r.sounds, { log: a.kind === "play", announce: a.kind === "play" });
  };

  // ---- the voice/typed command router -----------------------------------

  const handle = (raw: string, fromBar = false): boolean => {
    const input = raw.trim();
    if (!input) return false;
    const c = clean(input);
    const t = labText(input);
    const cur = st.current.activity;

    const act = parseActivity(input);
    if (act) {
      switchTo(act);
      return true;
    }
    // Never stuck: "solve 2x + 3 = 11" and "plot y = 2x + 1" work from any activity.
    if (cur !== "solve" && /^solve\b/.test(c) && /x/.test(c) && (!solver.current || solver.current.startSolve(input))) {
      setActivity("solve");
      st.current = { ...st.current, activity: "solve" };
      return beginSolve(input);
    }
    if (cur !== "graph" && /^(?:plot|graph|draw|sketch|bar chart|bar graph)\b|^y (?:equals|is|=)|^y ?=/.test(input.toLowerCase().trim())) {
      const a = parseGraph(input, st.current.graph);
      if (a && (a.kind === "plot" || a.kind === "bars" || a.kind === "error")) {
        setActivity("graph");
        st.current = { ...st.current, activity: "graph" };
        return graphDo(input);
      }
    }
    // Activity commands first: "repeat" means "repeat step" in the calculator.
    if (cur === "graph" && graphDo(input)) return true;
    if (cur === "solve" && solveDo(input)) return true;
    if (cur === "calc" && calcDo(t, input)) return true;
    if (cur === "tricks" && tricksDo(t, input)) return true;
    if (/^(?:help|what can i (?:say|do)|commands|options|how does this work)$/.test(c)) {
      say(`${activityById(cur).help} Say activities to hear all ${ACTIVITIES.length}.`);
      return true;
    }
    if (/^(?:activities|list activities|menu|what activities|lab|maths lab|math lab|what is this)$/.test(c)) {
      say(LAB_INTRO);
      return true;
    }
    if (/^(?:stop|quiet|be quiet|shh|shush|pause|silence)$/.test(c)) {
      quiet();
      return true;
    }
    if (/^(?:repeat|say (?:that|it) again|pardon|what did you say)$/.test(c)) {
      say(lastSpoken.current || LAB_INTRO, { log: false });
      return true;
    }
    if (/^(?:play|play again|again|listen|hear it|hear it again|replay|play it)$/.test(c)) {
      if (cur === "pizza") return pizzaDo("play");
      if (cur === "percent") return (percentDo(st.current.percent), true);
      if (lastSounds.current.length) respond(lastSpoken.current, lastSounds.current, { log: false });
      else say("Nothing to play yet.");
      return true;
    }
    if (cur === "line" && lineDo(t)) return true;
    if (cur === "pizza" && pizzaDo(t)) return true;
    if (cur === "percent") {
      const p = parsePercent(t);
      if (p !== null) return (percentDo(p), true);
    }
    if (/^(?:where am i|where|where are we|which activity)$/.test(c)) {
      say(`Audio Maths Lab, ${activityById(cur).name}.`);
      return true;
    }
    // Never stuck: "trick 2", comparing fractions and calculations work from any activity.
    if (cur !== "tricks" && /\btrick\b/.test(c)) {
      const tr = parseTrick(t);
      if (tr) {
        setActivity("tricks");
        st.current = { ...st.current, activity: "tricks" };
        startTrick(tr);
        return true;
      }
    }
    if (cur !== "pizza" && parsePizza(t)?.kind === "compare") {
      setActivity("pizza");
      st.current = { ...st.current, activity: "pizza" };
      return pizzaDo(t);
    }
    if (cur !== "calc") {
      const r = solve(t);
      if (r && typeof r === "object") {
        setActivity("calc");
        st.current = { ...st.current, activity: "calc" };
        return calcDo(t, input);
      }
    }
    // "60 percent" from any activity opens the percentage bar (after the calculator,
    // so "20 percent of 50" is still worked out step by step).
    if (cur !== "percent" && /\b(?:percent|per cent|%)/.test(c + input)) {
      const p = parsePercent(t);
      if (p !== null) {
        setActivity("percent");
        st.current = { ...st.current, activity: "percent" };
        percentDo(p);
        return true;
      }
    }
    if (fromBar) return false;
    say(`I heard: ${input}. I didn't understand that here. ${activityById(cur).help} To leave the lab, say home.`, { tone: "notice" });
    return false;
  };

  const handleRef = useRef(handle);
  useEffect(() => {
    handleRef.current = handle;
  });

  // Links from lessons and the demo: /lab?graph=y=2x+1 (&graph2=y=-x+4), /lab?solve=2x+3=11, /lab?bars=4,7,2,9, /lab?a=graph.
  useEffect(() => {
    const q = new URLSearchParams(window.location.search);
    const g = q.get("graph");
    const g2 = q.get("graph2");
    const so = q.get("solve");
    const bars = q.get("bars");
    const a = q.get("a");
    // preload the solver; a ?solve= link waits for it
    const ready = import("@/lib/lab/stepSolve").then((m) => {
      solver.current = m;
      setEngine(m);
    });
    const id = setTimeout(() => {
      if (g) {
        handleRef.current(/^y\s*=/.test(g) ? g : `y = ${g}`);
        // a lesson's second line: "compare with" adds it and describes both
        if (g2) handleRef.current(`compare with ${/^y\s*=/.test(g2) ? g2 : `y = ${g2}`}`);
      } else if (bars && /^-?\d+(?:\.\d+)?(?:,-?\d+(?:\.\d+)?){1,11}$/.test(bars)) handleRef.current(`bar chart ${bars.split(",").join(", ")}`);
      else if (so) void ready.then(() => handleRef.current(`solve ${so}`));
      else if (a) {
        const act = parseActivity(a);
        if (act) handleRef.current(act === "graph" ? "audio graphs" : act === "solve" ? "solve with me" : a);
      }
    }, 0);
    return () => clearTimeout(id);
  }, []);

  // The page's "Tell VaaNi" bar sends lab phrases here first.
  useEffect(() => {
    setLabHandler((t) => handleRef.current(t, true));
    return () => setLabHandler(null);
  }, []);

  const submit = (raw: string) => {
    const t = raw.trim();
    if (!t) return;
    setEntries((e) => [...e, { id: ++entryId, role: "student" as const, text: t }].slice(-40));
    if (handleRef.current(t, true)) return;
    // Leaving the lab by voice from the lab's own box.
    const c = clean(t);
    if (/^(?:home|go home|go back home|main page)$/.test(c)) return router.push("/");
    if (/^(?:progress|my progress|how am i doing)$/.test(c)) return router.push("/progress");
    if (/^(?:revision|revise)$/.test(c)) return router.push("/revise");
    if (/^(?:settings)$/.test(c)) return router.push("/settings");
    handleRef.current(t, false);
  };

  // Lab microphone.
  const lastResult = useRef(0);
  const submitRef = useRef(submit);
  useEffect(() => {
    submitRef.current = submit;
  });
  useEffect(() => {
    const r = voice.finalResult;
    if (r && r.id !== lastResult.current) {
      lastResult.current = r.id;
      submitRef.current(r.text);
    }
  }, [voice.finalResult]);

  // Number line slider: arrow keys walk, Home/End jump, Enter says where.
  const onSliderKey = (e: KeyboardEvent<HTMLDivElement>) => {
    const s = st.current.line;
    const a = keyToLine(e.key, e.shiftKey, s);
    if (!a) return;
    e.preventDefault();
    const r = applyLine(s, a);
    setLine(r.state);
    st.current = { ...st.current, line: r.state };
    if (a.kind === "where") return respond(r.speech, r.sounds);
    // Keys: just the number (the slider's value is also read by screen readers,
    // so in screen-reader mode nothing extra is announced).
    const edge = r.state.pos === s.pos ? `End of the line, ${spoken(r.state.pos)}.` : `${spoken(r.state.pos)}`;
    respond(edge, r.sounds, { log: false, announce: false });
  };

  const examples = {
    line: "move 3 right, left 2, plus 4, go to minus 5, where am I",
    pizza: "cut into 4 take 3, 2 over 5, compare 3/4 and 2/3",
    percent: "25 percent, 60 percent, play",
    calc: `${CALC_EXAMPLES.slice(0, 3).join(", ")}; then next step, why`,
    tricks: trick && drill ? "your answer, hint, explain, skip, other trick" : "times 11, trick 4, squares",
    graph: GRAPH_EXAMPLES.join(", "),
    solve: solveSt ? "subtract 3 from both sides, 2 x equals 8, divide by 2, hint, undo" : SOLVE_EXAMPLES.join(", "),
  }[activity];

  const span = line.max - line.min;
  const x = (v: number) => 20 + ((v - line.min) / span) * 560;
  const labelEvery = span <= 20 ? 1 : span <= 40 ? 5 : span <= 200 ? 10 : 100;
  const ticks: number[] = [];
  for (let v = Math.ceil(line.min / labelEvery) * labelEvery; v <= line.max; v += labelEvery) ticks.push(v);

  const slicePath = (i: number, den: number) => {
    if (den === 1) return "";
    const a0 = (i / den) * 2 * Math.PI - Math.PI / 2;
    const a1 = ((i + 1) / den) * 2 * Math.PI - Math.PI / 2;
    const p = (a: number) => `${60 + 54 * Math.cos(a)} ${60 + 54 * Math.sin(a)}`;
    return `M60 60 L${p(a0)} A54 54 0 ${a1 - a0 > Math.PI ? 1 : 0} 1 ${p(a1)} Z`;
  };

  return (
    <div className="flex flex-col gap-6">
      <div className="flex flex-col gap-2">
        <h1 className="text-3xl font-bold">Audio Maths Lab</h1>
        <p className="text-lg">
          Hear maths as sound. Smaller numbers sound lower and on the left; bigger numbers higher and on the right. Headphones help.
        </p>
      </div>

      <section aria-labelledby="lab-acts" className="flex flex-col gap-2">
        <h2 id="lab-acts" className="text-xl font-semibold">
          Activities
        </h2>
        <ul className="flex flex-wrap gap-2">
          {ACTIVITIES.map((a, i) => (
            <li key={a.id}>
              <button
                type="button"
                className={`btn ${activity === a.id ? "btn-primary" : ""}`}
                aria-pressed={activity === a.id}
                aria-describedby={`act-${a.id}`}
                onClick={() => switchTo(a.id)}
              >
                {i + 1}. {a.name}
              </button>
              <span id={`act-${a.id}`} className="sr-only">
                {a.blurb}
              </span>
            </li>
          ))}
        </ul>
      </section>

      <section aria-labelledby="lab-now" className="card flex flex-col gap-4" data-testid={`lab-${activity}`}>
        <h2 id="lab-now" className="text-xl font-semibold">
          {activityById(activity).name}
        </h2>
        <p className="text-muted">{activityById(activity).blurb}</p>

        {activity === "line" ? (
          <>
            <div
              ref={sliderRef}
              role="slider"
              tabIndex={0}
              aria-label="Number line"
              aria-valuemin={line.min}
              aria-valuemax={line.max}
              aria-valuenow={line.pos}
              aria-valuetext={spoken(line.pos)}
              aria-describedby="line-help"
              onKeyDown={onSliderKey}
              className="rounded-lg border-2 border-line p-2 focus-visible:outline focus-visible:outline-4 focus-visible:outline-accent"
              data-testid="number-line"
            >
              <svg aria-hidden="true" viewBox="0 0 600 70" className="w-full">
                <line x1="20" y1="35" x2="580" y2="35" stroke="currentColor" strokeWidth="2" />
                {ticks.map((v) => (
                  <g key={v}>
                    <line x1={x(v)} y1={v === 0 ? 22 : 28} x2={x(v)} y2={v === 0 ? 48 : 42} stroke="currentColor" strokeWidth={v === 0 ? 3 : 1.5} />
                    <text x={x(v)} y="64" fontSize="12" textAnchor="middle" fill="currentColor">
                      {v}
                    </text>
                  </g>
                ))}
                <circle cx={x(line.pos)} cy="35" r="10" fill="var(--accent)" />
              </svg>
              <p className="text-center text-2xl font-bold" aria-hidden="true">
                {line.pos}
              </p>
            </div>
            <p id="line-help" className="text-sm text-muted">
              Left and right arrows move 1; with Shift, 10. Page Up and Page Down move 5. Home and End go to the ends; 0 goes to zero. Enter says where you are. Zero is a click, and every ten rings a chime.
            </p>
          </>
        ) : null}

        {activity === "pizza" ? (
          <div className="flex flex-wrap items-center gap-6">
            <svg aria-hidden="true" viewBox="0 0 120 120" width="140" height="140">
              {pizza.den === 1 ? (
                <circle cx="60" cy="60" r="54" fill={pizza.num ? "var(--accent)" : "transparent"} stroke="currentColor" strokeWidth="2" />
              ) : (
                Array.from({ length: pizza.den }, (_, i) => (
                  <path key={i} d={slicePath(i, pizza.den)} fill={i < pizza.num ? "var(--accent)" : "transparent"} stroke="currentColor" strokeWidth="2" />
                ))
              )}
            </svg>
            <div className="flex flex-col gap-2">
              <p className="text-xl font-semibold" data-testid="pizza-value">
                {pizza.num} of {pizza.den} slices: {fractionWords(pizza.num, pizza.den)}
              </p>
              <div className="flex flex-wrap items-end gap-3">
                <label className="flex flex-col gap-1">
                  Slices
                  <select
                    className="field"
                    value={pizza.den}
                    onChange={(e) => pizzaDo(`cut into ${e.target.value}`)}
                  >
                    {Array.from({ length: MAX_SLICES }, (_, i) => i + 1).map((n) => (
                      <option key={n} value={n}>
                        {n}
                      </option>
                    ))}
                  </select>
                </label>
                <label className="flex flex-col gap-1">
                  Taken
                  <select className="field" value={pizza.num} onChange={(e) => pizzaDo(`take ${e.target.value}`)}>
                    {Array.from({ length: pizza.den + 1 }, (_, i) => i).map((n) => (
                      <option key={n} value={n}>
                        {n}
                      </option>
                    ))}
                  </select>
                </label>
                <button type="button" className="btn" onClick={() => pizzaDo("play")}>
                  Play
                </button>
              </div>
              {compare ? (
                <p className="text-sm text-muted">
                  Compared {compare.a.num}/{compare.a.den} with {compare.b.num}/{compare.b.den}.
                </p>
              ) : null}
            </div>
          </div>
        ) : null}

        {activity === "percent" ? (
          <div className="flex flex-col gap-3">
            <div aria-hidden="true" className="h-8 w-full overflow-hidden rounded-full border-2 border-line">
              <div className="h-full bg-accent" style={{ width: `${percent}%` }} />
            </div>
            <div className="flex flex-wrap items-end gap-3">
              <label className="flex flex-col gap-1">
                Percentage
                <input
                  type="range"
                  min={0}
                  max={100}
                  step={5}
                  value={percent}
                  aria-valuetext={`${percent} percent`}
                  onChange={(e) => setPercent(Number(e.target.value))}
                  onKeyUp={(e) => e.key === "Enter" && percentDo(percent)}
                  className="w-64"
                />
              </label>
              <button type="button" className="btn" onClick={() => percentDo(percent)} data-testid="percent-play">
                Play {percent} percent
              </button>
            </div>
          </div>
        ) : null}

        {activity === "calc" ? (
          working ? (
            <div className="flex flex-col gap-3">
              <p className="text-lg font-semibold">{working.problem}</p>
              <ol className="flex list-decimal flex-col gap-1 pl-6" data-testid="calc-steps">
                {working.steps.slice(0, stepIdx + 1).map((s, i) => (
                  <li key={i} aria-current={i === stepIdx ? "step" : undefined} className={i === stepIdx ? "font-semibold" : ""}>
                    {s.say}
                  </li>
                ))}
              </ol>
              {stepIdx === working.steps.length - 1 ? <p className="text-lg">{working.answer}</p> : null}
              <div className="flex flex-wrap gap-2">
                <button type="button" className="btn btn-primary" onClick={() => calcStep("next")} disabled={stepIdx >= working.steps.length - 1}>
                  Next step
                </button>
                <button type="button" className="btn" onClick={() => calcStep("repeat")}>
                  Repeat step
                </button>
                <button type="button" className="btn" onClick={() => calcStep("why")}>
                  Why?
                </button>
                <button type="button" className="btn" onClick={() => calcStep("back")} disabled={stepIdx === 0}>
                  Previous step
                </button>
                <button type="button" className="btn" onClick={() => calcStep("all")}>
                  All steps
                </button>
              </div>
            </div>
          ) : (
            <p>Type or say a calculation below. For example: {CALC_EXAMPLES.join("; ")}.</p>
          )
        ) : null}

        {activity === "graph" ? <GraphPanel graph={graph} run={(t) => submit(t)} onKey={onWalkerKey} walkerRef={walkerRef} /> : null}

        {activity === "solve" && engine ? <SolvePanel solve={solveSt} run={(t) => submit(t)} engine={engine} /> : null}

        {activity === "tricks" ? (
          trick && drill ? (
            <div className="flex flex-col gap-3">
              <p className="text-muted">{trick.explain}</p>
              <p className="text-2xl font-semibold" data-testid="drill-question">
                {drill.ask}
              </p>
              <p data-testid="streak">
                Streak: {streak.current}. Best: {streak.best}.
              </p>
              <div className="flex flex-wrap gap-2">
                <button type="button" className="btn" onClick={() => handle("hint")}>
                  Hint
                </button>
                <button type="button" className="btn" onClick={() => handle("skip")}>
                  Skip
                </button>
                <button type="button" className="btn" onClick={() => handle("other trick")}>
                  Choose another trick
                </button>
              </div>
            </div>
          ) : (
            <ul className="flex flex-col gap-2">
              {TRICKS.map((tr, i) => (
                <li key={tr.id}>
                  <button type="button" className="btn" onClick={() => startTrick(tr)}>
                    {i + 1}. {tr.name}
                  </button>
                </li>
              ))}
            </ul>
          )
        ) : null}
      </section>

      <form
        className="card flex flex-col gap-2"
        onSubmit={(e) => {
          e.preventDefault();
          const t = text.trim();
          if (!t) return;
          setText("");
          submit(t);
        }}
      >
        <label htmlFor="lab-input" className="font-semibold">
          {activity === "tricks" && drill ? "Your answer, or a command" : "Tell the lab"}
        </label>
        <p id="lab-input-hint" className="text-sm text-muted">
          For example: {examples}. Say help at any time.
        </p>
        <div className="flex flex-wrap gap-2">
          <input
            id="lab-input"
            ref={inputRef}
            className="field min-w-0 flex-1"
            value={text}
            onChange={(e) => setText(e.target.value)}
            aria-describedby="lab-input-hint"
            autoComplete="off"
            enterKeyHint="go"
            data-testid="lab-input"
          />
          <button type="submit" className="btn" disabled={!text.trim()}>
            Go
          </button>
          {voice.sttSupported ? (
            <button
              type="button"
              className="btn btn-primary"
              aria-pressed={voice.listening}
              onClick={() => (voice.listening ? voice.stopListening() : voice.startListening())}
            >
              {voice.listening ? "Stop listening" : "Talk"}
            </button>
          ) : null}
        </div>
        {reply ? (
          <p className="text-lg" data-testid="lab-reply">
            {reply}
          </p>
        ) : null}
      </form>

      {entries.length ? <TranscriptLog entries={entries} /> : null}
    </div>
  );
}
