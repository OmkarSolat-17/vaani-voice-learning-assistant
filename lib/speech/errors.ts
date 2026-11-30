// Maps raw Web Speech API error codes to short, actionable messages a student
// (or a screen reader) can understand. Every message offers the keyboard
// fallback so the student is never stuck.

export interface FriendlySpeechError {
  message: string;
  /** false = expected/benign; do not show an error banner. */
  show: boolean;
}

const TYPE_INSTEAD = "You can type your question or answer instead.";

export function friendlySpeechError(code: string): FriendlySpeechError {
  switch (code) {
    case "not-allowed":
    case "service-not-allowed":
      return {
        show: true,
        message: `Microphone access is blocked. Allow the microphone in your browser's site settings. ${TYPE_INSTEAD}`,
      };
    case "no-speech":
      return { show: true, message: `I didn't hear anything. Press M to try again. ${TYPE_INSTEAD}` };
    case "audio-capture":
      return { show: true, message: `No microphone was found. ${TYPE_INSTEAD}` };
    case "network":
      return {
        show: true,
        message: `Speech recognition needs an internet connection in this browser. ${TYPE_INSTEAD}`,
      };
    case "language-not-supported":
      return {
        show: true,
        message: `This speech language is not supported here. Change it in Settings. ${TYPE_INSTEAD}`,
      };
    case "aborted":
    case "interrupted":
    case "canceled":
      return { show: false, message: "" };
    default:
      return { show: true, message: `Speech problem (${code}). ${TYPE_INSTEAD}` };
  }
}

/** Speech *output* (synthesis) errors. The text is always on screen as well. */
export function friendlyTtsError(code: string): FriendlySpeechError {
  switch (code) {
    case "interrupted":
    case "canceled":
      return { show: false, message: "" };
    case "not-allowed":
      return {
        show: true,
        message: "The browser blocked VaaNi's voice until you interact with the page. Press any button, or turn on screen-reader mode in Settings.",
      };
    case "language-unavailable":
    case "voice-unavailable":
      return {
        show: true,
        message: "No voice is installed for this language. Change the speech language in Settings, or use screen-reader mode.",
      };
    default:
      return {
        show: true,
        message:
          "VaaNi's voice isn't working in this browser, so everything is shown as text and sent to your screen reader. You can turn on screen-reader mode in Settings.",
      };
  }
}
