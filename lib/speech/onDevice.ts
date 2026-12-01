/* eslint-disable @typescript-eslint/no-explicit-any */
// On-device speech recognition (Chrome 139+): the language pack is downloaded
// once, then recognition runs on the phone — works offline and the voice
// never leaves the device. SpeechRecognition.available() answers
// "available" | "downloadable" | "downloading" | "unavailable"; install()
// must come from a button press.

export type OnDeviceStatus = "available" | "downloadable" | "downloading" | "unavailable" | "unsupported";
export type SpeechOnDevicePref = "prefer" | "only";

const cache = new Map<string, OnDeviceStatus>();

function SR(): any {
  if (typeof window === "undefined") return null;
  return (window as any).SpeechRecognition ?? (window as any).webkitSpeechRecognition ?? null;
}

export function onDeviceSupported(): boolean {
  const c = SR();
  // Headless/automated Chromium has no on-device speech service, and calling
  // available() there crashes the tab, so automation reports "unsupported".
  if (typeof navigator !== "undefined" && navigator.webdriver) return false;
  return Boolean(c && typeof c.available === "function");
}

export function cachedOnDeviceStatus(lang: string): OnDeviceStatus | undefined {
  return cache.get(lang);
}

export async function onDeviceStatus(lang: string): Promise<OnDeviceStatus> {
  if (!onDeviceSupported()) return "unsupported";
  try {
    const r = String(await SR().available({ langs: [lang], processLocally: true }));
    const s: OnDeviceStatus = ["available", "downloadable", "downloading", "unavailable"].includes(r)
      ? (r as OnDeviceStatus)
      : "unavailable";
    cache.set(lang, s);
    return s;
  } catch {
    cache.set(lang, "unavailable");
    return "unavailable";
  }
}

/** Download the language pack (call from a click). Resolves true when installed. */
export async function installOnDevice(lang: string): Promise<boolean> {
  if (!onDeviceSupported() || typeof SR().install !== "function") return false;
  cache.set(lang, "downloading");
  try {
    const ok = Boolean(await SR().install({ langs: [lang], processLocally: true }));
    cache.set(lang, ok ? "available" : "downloadable");
    return ok;
  } catch {
    cache.set(lang, "downloadable");
    return false;
  }
}

export const ON_DEVICE_ONLY_BLOCKED =
  "Speech on this device isn't ready for this language, and you chose to keep your voice on this device. Download it in Settings under Speech recognition, or type your answer.";

/** Whether to recognise on the device, use the browser's service, or not listen at all. */
export function decideRecognition(
  status: OnDeviceStatus | undefined,
  pref: SpeechOnDevicePref,
): { processLocally: boolean } | { blocked: string } {
  if (status === "available") return { processLocally: true };
  if (pref === "only") return { blocked: ON_DEVICE_ONLY_BLOCKED };
  return { processLocally: false };
}

export function describeOnDevice(status: OnDeviceStatus): string {
  switch (status) {
    case "available":
      return "Ready: speech is recognised on this device. It works offline and your voice never leaves the phone.";
    case "downloadable":
      return "Available to download. After a one-time download, speech is recognised on this device and works offline.";
    case "downloading":
      return "Downloading the speech pack…";
    case "unavailable":
      return "Not available for this language on this device. Your browser's speech service is used instead.";
    case "unsupported":
      return "This browser can't recognise speech on the device. Chrome 139 or newer on Android, Windows or Mac can.";
  }
}
