import type { ShortcutScheme } from "@/lib/a11y/shortcuts";

// Script of the first-run audio tour. Kept as data so it is easy to review,
// translate and test; short sentences, one idea each.

export type TourStepId = "voice" | "mic" | "keys" | "done";

const spokenKey = (scheme: ShortcutScheme) =>
  scheme === "alt-shift" ? "hold Alt and Shift, and press M" : "press M";

export const TOUR: Record<TourStepId, { title: string; speech: (scheme: ShortcutScheme) => string }> = {
  voice: {
    title: "Your voice speed",
    speech: () =>
      "Hi, I'm VaaNi. I teach maths, science and AI by talking with you. First, is my voice comfortable? Choose slower, faster, or that's fine. If you use a screen reader, choose I use a screen reader, and I will speak through it instead.",
  },
  mic: {
    title: "Check your microphone",
    speech: () =>
      "Now let's check your microphone. Press Test microphone, then say: hello VaaNi. If you prefer, you can skip this and type everything instead.",
  },
  keys: {
    title: "Three things to remember",
    speech: (scheme) =>
      `Three things to remember. One: say where am I, any time, to hear where you are. Two: say go back, to go back. Three: say help, to hear what you can say. To talk on any page, ${spokenKey(scheme)}.`,
  },
  done: {
    title: "Ready",
    speech: () => "That's it. Choose Go to my first lesson, or say continue, and we'll begin.",
  },
};
