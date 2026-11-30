// Single source of UI strings. Only English ships now; keeping strings here
// (instead of inline) makes future multi-language support mechanical.
export const strings = {
  appName: "VaaNi",
  welcome: "Welcome to VaaNi, your voice learning companion.",
  startLesson: "Start lesson",
  stopListening: "Stop listening",
  startListening: "Start listening",
  interrupt: "Interrupt",
  repeat: "Repeat",
  simplify: "Explain simply",
  quizPrompt: "Your answer?",
} as const;

export type StringKey = keyof typeof strings;
