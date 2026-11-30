// Maps raw Web Speech API error codes to short, actionable messages a student
// (or a screen reader) can understand. Every message offers the keyboard
// fallback so the student is never stuck.

export interface FriendlySpeechError {
  message: string;
  /** false = expected/benign; do not show an error banner. */
  show: boolean;
}

const TYPE_INSTEAD = "You can type your question or answer instead.";

export type Platform = "android" | "ios" | "mac-safari" | "desktop-chrome" | "firefox" | "other";

export function detectPlatform(userAgent: string): Platform {
  const ua = userAgent.toLowerCase();
  if (/iphone|ipad|ipod/.test(ua)) return "ios";
  if (/android/.test(ua)) return "android";
  if (/firefox/.test(ua)) return "firefox";
  if (/chrome|chromium|edg\//.test(ua)) return "desktop-chrome";
  if (/safari/.test(ua) && /macintosh/.test(ua)) return "mac-safari";
  return "other";
}

/**
 * Step-by-step, screen-reader-friendly instructions to unblock the
 * microphone on the student's own device. Blocked permission is the most
 * common reason a blind student gives up on a voice app.
 */
export function micPermissionSteps(userAgent: string): string[] {
  switch (detectPlatform(userAgent)) {
    case "android":
      return [
        "In Chrome, go to the top of the page and open the button just before the web address. TalkBack calls it View site information.",
        "Open Permissions, then Microphone, and choose Allow.",
        "If Chrome itself has no microphone permission: open the phone's Settings, then Apps, then Chrome, then Permissions, then Microphone, and choose Allow.",
        "Come back and try again.",
      ];
    case "ios":
      return [
        "Open the Settings app, go to Safari, then Microphone, and choose Allow.",
        "Or, on this page, open the page settings button in the address bar, choose Website Settings, then Microphone, and choose Allow.",
        "Come back and try again.",
      ];
    case "mac-safari":
      return [
        "In the Safari menu, choose Settings for this website.",
        "Set Microphone to Allow.",
        "Come back and try again.",
      ];
    case "firefox":
      return [
        "Firefox does not support speech recognition yet. Please use Chrome or Edge to talk to VaaNi.",
        "You can keep using Firefox by typing your answers.",
      ];
    case "desktop-chrome":
      return [
        "Press Alt and D, or F6, to move to the address bar. Then press Shift Tab once to reach View site information, and press Enter.",
        "Find Microphone and change it to Allow.",
        "Reload the page with F5 and try again.",
      ];
    default:
      return ["Open your browser's settings for this website and allow the microphone.", "Then reload the page and try again."];
  }
}

export function friendlySpeechError(code: string, userAgent = ""): FriendlySpeechError {
  switch (code) {
    case "not-allowed":
    case "service-not-allowed":
      return {
        show: true,
        message: `Microphone access is blocked. ${micPermissionSteps(userAgent).join(" ")} ${TYPE_INSTEAD}`,
      };
    case "no-speech":
      return { show: true, message: `I didn't hear anything. Press Talk and try again. ${TYPE_INSTEAD}` };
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
