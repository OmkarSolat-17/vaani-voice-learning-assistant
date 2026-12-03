"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { usePathname, useRouter } from "next/navigation";
import { useAnnouncer } from "@/components/AccessibleUI/Announcer";
import { useVoice } from "@/lib/speech/useVoice";
import { useSettings } from "@/lib/settings/useSettings";
import { clampRate, clampVolume } from "@/lib/settings/settings";
import { useShortcuts } from "@/lib/a11y/useShortcuts";
import { ariaShortcut, shortcutLabel } from "@/lib/a11y/shortcuts";
import { recommendNext, type LessonMeta } from "@/lib/learning/recommend";
import { getProgressRepository, getStudentId } from "@/lib/progress/store";
import { dueCards, revisionInvite } from "@/lib/learning/revision";
import { PAGE_HELP } from "@/lib/voice/pageHelp";
import { tryLab } from "@/lib/lab/bus";
import { currentRewards } from "@/lib/motivation/store";

// The command parser and the spoken page texts load on first use, so they
// don't add to every page (lesson pages never show this bar). The service
// worker saves lazily loaded files too, so this works offline.
const loadCommands = () => import("@/lib/voice/pageCommands");

const ACTION_WORD = { continue: "Continuing", start: "Starting", revise: "Revising", review: "Reviewing", done: "Reviewing" };

// "Talk to VaaNi" bar on every page outside a lesson (lessons have their own
// voice loop). Speak or type: "continue", "open percentages", "how am I
// doing", "settings". Results are spoken and also sent to screen readers.
export function PageVoice({ catalog }: { catalog: LessonMeta[] }) {
  const pathname = usePathname();
  const router = useRouter();
  const announce = useAnnouncer();
  const [settings, updateSettings] = useSettings();
  const voice = useVoice(announce, {
    lang: settings.lang,
    rate: settings.rate,
    volume: settings.volume,
    earcons: settings.earcons,
    speechOnDevice: settings.speechOnDevice,
  });
  const [text, setText] = useState("");
  const [reply, setReply] = useState("");
  const inLesson = pathname.startsWith("/learn/");
  const lastSpoken = useRef("");
  const settingsRef = useRef(settings);
  useEffect(() => {
    settingsRef.current = settings;
  });

  const say = useCallback(
    (msg: string, opts: { queue?: boolean } = {}) => {
      lastSpoken.current = msg;
      setReply(msg);
      const s = settingsRef.current;
      if (s.autoSpeak && !s.screenReaderMode && voice.ttsSupported !== false) voice.speak(msg, { queue: opts.queue });
      else announce(msg);
    },
    [announce, voice],
  );

  /** True when the next page will introduce itself out loud (so commands can be brief). */
  const arrivalOn = useCallback(() => {
    const s = settingsRef.current;
    return s.announcePages && s.autoSpeak && !s.screenReaderMode && voice.ttsSupported !== false;
  }, [voice.ttsSupported]);

  const progressRows = useCallback(async () => {
    try {
      return await getProgressRepository().list(getStudentId());
    } catch {
      return [];
    }
  }, []);

  const act = useCallback(
    async (input: string) => {
      // In the Maths Lab, lab phrases ("move 3 right", "50 percent") go to the lab first.
      if (pathname.startsWith("/lab") && tryLab(input)) return;
      let pc: Awaited<ReturnType<typeof loadCommands>>;
      let rw: typeof import("@/lib/motivation/rewards");
      try {
        [pc, rw] = await Promise.all([loadCommands(), import("@/lib/motivation/rewards")]);
      } catch {
        return say("Sorry, voice commands could not load. Please reload the page.");
      }
      const { arrivalText, lessonsList, pageOrientation, progressSummary } = pc;
      const cmd = pc.parsePageCommand(input, catalog);
      const topic = (id: string) => catalog.find((l) => l.id === id)?.topic ?? "the lesson";
      switch (cmd.kind) {
        case "open":
          say(`Opening ${topic(cmd.lessonId)}.`);
          return router.push(`/learn/${cmd.lessonId}`);
        case "continue": {
          const rec = recommendNext(catalog, await progressRows());
          if (!rec) return say("There are no lessons yet.");
          say(`${ACTION_WORD[rec.kind]} ${topic(rec.lessonId)}.`);
          return router.push(`/learn/${rec.lessonId}`);
        }
        case "progress":
          if (!pathname.startsWith("/progress")) {
            router.push("/progress");
            if (arrivalOn()) return say("Opening your progress.");
          }
          return say(progressSummary(catalog, await progressRows(), new Date().toISOString()));
        case "settings":
          router.push("/settings");
          return say(arrivalOn() ? "Opening settings." : pageOrientation("/settings"));
        case "home":
          router.push("/");
          return say(arrivalOn() ? "Going home." : pageOrientation("/"));
        case "lessons":
          return say(lessonsList(catalog));
        case "revise": {
          const due = dueCards(catalog, await progressRows(), new Date().toISOString()).length;
          router.push("/revise");
          if (arrivalOn()) return say("Opening revision.");
          return say(due ? `${revisionInvite(due)} Press Start revision.` : "No revision due today. Well done!");
        }
        case "exam":
          if (pathname.startsWith("/exam")) return say(pageOrientation("/exam"));
          router.push("/exam");
          return say(arrivalOn() ? "Opening exam practice." : pageOrientation("/exam"));
        case "read":
          if (pathname.startsWith("/read")) return say(pageOrientation("/read"));
          router.push("/read");
          return say(arrivalOn() ? "Opening the page reader." : pageOrientation("/read"));
        case "teachers":
          if (pathname.startsWith("/teachers")) return say(pageOrientation("/teachers"));
          router.push("/teachers");
          return say(arrivalOn() ? "Opening the page for teachers." : pageOrientation("/teachers"));
        case "demo":
          if (pathname.startsWith("/demo")) return say(pageOrientation("/demo"));
          router.push("/demo");
          return say(arrivalOn() ? "Opening the demo." : pageOrientation("/demo"));
        case "lab":
          if (pathname.startsWith("/lab")) return say(pageOrientation("/lab"));
          router.push("/lab");
          return say(arrivalOn() ? "Opening the Maths Lab." : pageOrientation("/lab"));
        case "rewards":
          return say(rw.rewardsReply(cmd.which, currentRewards(), rw.localDay(), { lang: settingsRef.current.lang, where: "page" }));
        case "where":
          return say(arrivalText(pathname, catalog, await progressRows(), new Date().toISOString()));
        case "help":
          return say(PAGE_HELP);
        case "stop":
          voice.cancelSpeech();
          return voice.listening ? voice.stopListening() : undefined;
        case "repeat":
          return say(lastSpoken.current || pageOrientation(pathname));
        case "louder":
        case "quieter": {
          const volume = clampVolume(settingsRef.current.volume + (cmd.kind === "louder" ? 0.2 : -0.2));
          updateSettings({ volume });
          settingsRef.current = { ...settingsRef.current, volume };
          lastSpoken.current = `Volume ${Math.round(volume * 100)} percent.`;
          setReply(lastSpoken.current);
          return voice.speak(lastSpoken.current, { volume });
        }
        case "slower":
        case "faster": {
          const rate = clampRate(settingsRef.current.rate + (cmd.kind === "faster" ? 0.1 : -0.1));
          updateSettings({ rate });
          lastSpoken.current = `Speed ${rate.toFixed(1)}.`;
          setReply(lastSpoken.current);
          return voice.speak(lastSpoken.current, { rate });
        }
        case "openUnknown":
          return say(`I don't have a lesson on ${cmd.text} yet. ${lessonsList(catalog)}`);
        case "unknown":
          return say(`I heard: ${cmd.text}. I didn't understand that. Say help to hear what you can say.`);
      }
    },
    [arrivalOn, catalog, pathname, progressRows, router, say, updateSettings, voice],
  );

  // Arriving on a page: say where you are and what's next. Only after the
  // student has interacted (browsers block speech before that), never on top
  // of the first-run tour, and not in screen-reader mode (the heading gets
  // focus instead; see RouteFocus).
  const firstPath = useRef(true);
  useEffect(() => {
    const first = firstPath.current;
    firstPath.current = false;
    const activated = typeof navigator !== "undefined" && navigator.userActivation?.hasBeenActive;
    if (first && !activated) return;
    if (!arrivalOn() || !settingsRef.current.onboarded) return;
    let alive = true;
    void Promise.all([progressRows(), loadCommands()])
      .then(([rows, pc]) => {
        if (alive) say(pc.arrivalText(pathname, catalog, rows, new Date().toISOString()), { queue: true });
      })
      .catch(() => {});
    return () => {
      alive = false;
    };
    // Only on navigation.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [pathname]);

  // Finalised speech -> command.
  const lastResult = useRef(0);
  useEffect(() => {
    const r = voice.finalResult;
    if (!r || r.id === lastResult.current || inLesson) return;
    lastResult.current = r.id;
    void act(r.text);
  }, [voice.finalResult, act, inLesson]);

  // Entering a lesson hands the microphone to the lesson.
  const stopRef = useRef(voice.stopListening);
  useEffect(() => {
    stopRef.current = voice.stopListening;
  });
  const wasListening = useRef(false);
  useEffect(() => {
    wasListening.current = voice.listening;
  });
  useEffect(() => {
    if (inLesson && wasListening.current) stopRef.current();
  }, [inLesson]);

  const toggleMic = () => (voice.listening ? voice.stopListening() : voice.startListening());
  const keys = settings.shortcuts ? settings.shortcutKeys : null;
  useShortcuts(
    !inLesson && settings.shortcuts,
    {
      toggleMic: voice.sttSupported ? toggleMic : undefined,
      where: () => void act("where am I"),
      help: () => (pathname.startsWith("/lab") && tryLab("help")) || say(`${PAGE_HELP} Press ${shortcutLabel("toggleMic", settings.shortcutKeys)} to talk.`),
      stop: () => voice.cancelSpeech(),
    },
    settings.shortcutKeys,
  );

  if (inLesson) return null;

  return (
    <div role="region" aria-label="Talk to VaaNi" className="border-b border-line bg-accent-soft/40">
      <form
        className="mx-auto flex max-w-[76rem] flex-wrap items-center gap-2 px-4 py-2"
        onSubmit={(e) => {
          e.preventDefault();
          const t = text.trim();
          if (!t) return;
          setText("");
          void act(t);
        }}
      >
        <label htmlFor="page-command" className="font-semibold">
          Tell VaaNi
        </label>
        <input
          id="page-command"
          className="field min-w-0 flex-1"
          value={text}
          onChange={(e) => setText(e.target.value)}
          placeholder="Type a command: continue, open percentages, how am I doing"
          aria-describedby="page-command-hint"
          autoComplete="off"
          enterKeyHint="go"
          data-testid="page-command"
        />
        <button type="submit" className="btn" disabled={!text.trim()}>
          Send
        </button>
        {voice.sttSupported ? (
          <button
            type="button"
            className="btn btn-primary"
            onClick={toggleMic}
            aria-pressed={voice.listening}
            aria-keyshortcuts={keys ? ariaShortcut("toggleMic", keys) : undefined}
          >
            {voice.listening ? "Stop listening" : "Talk"}
            {keys ? (
              <span aria-hidden="true" className="kbd">
                {shortcutLabel("toggleMic", keys)}
              </span>
            ) : null}
          </button>
        ) : null}
        <p id="page-command-hint" className="sr-only">
          {PAGE_HELP}
        </p>
        {reply ? (
          <p className="basis-full text-sm" data-testid="page-reply">
            {reply}
          </p>
        ) : null}
      </form>
    </div>
  );
}
