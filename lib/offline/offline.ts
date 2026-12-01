"use client";

// Talks to public/sw.js: saving every page for offline use and reporting how
// far that got. State is a tiny external store for useSyncExternalStore.

export type OfflineState =
  | { kind: "unsupported" }
  | { kind: "idle" }
  | { kind: "saving"; saved: number; total: number }
  | { kind: "ready"; saved: number; total: number }
  | { kind: "error" };

let state: OfflineState = { kind: "idle" };
const listeners = new Set<() => void>();
const set = (s: OfflineState) => {
  state = s;
  listeners.forEach((l) => l());
};

export const offlineStore = {
  subscribe(l: () => void) {
    listeners.add(l);
    return () => listeners.delete(l);
  },
  get: () => state,
  server: (): OfflineState => ({ kind: "idle" }),
};

export function swSupported(): boolean {
  return typeof navigator !== "undefined" && "serviceWorker" in navigator && typeof caches !== "undefined";
}

let listening = false;
function listen() {
  if (listening || !swSupported()) return;
  listening = true;
  navigator.serviceWorker.addEventListener("message", (e: MessageEvent) => {
    const d = e.data as { type?: string; saved?: number; total?: number } | null;
    if (d?.type === "precache-progress") set({ kind: "saving", saved: d.saved ?? 0, total: d.total ?? 0 });
    if (d?.type === "precache-done") {
      const saved = d.saved ?? 0;
      const total = d.total ?? 0;
      set(saved > 0 && saved === total ? { kind: "ready", saved, total } : { kind: "error" });
    }
  });
}

/** Register the service worker (production builds only). */
export async function registerServiceWorker(opts: { precache: boolean }): Promise<void> {
  if (!swSupported()) {
    set({ kind: "unsupported" });
    return;
  }
  if (process.env.NODE_ENV !== "production") return;
  listen();
  try {
    await navigator.serviceWorker.register("/sw.js", { scope: "/" });
    await refreshOfflineState();
    if (opts.precache && state.kind !== "ready") await saveForOffline();
  } catch {
    set({ kind: "error" });
  }
}

/** Ask the service worker to save every page now (Settings button, or first visit). */
export async function saveForOffline(): Promise<void> {
  if (!swSupported()) return set({ kind: "unsupported" });
  listen();
  const reg = await navigator.serviceWorker.ready;
  set({ kind: "saving", saved: 0, total: 0 });
  reg.active?.postMessage({ type: "precache" });
}

/** Count saved pages against the current page list (works offline too). */
export async function refreshOfflineState(): Promise<OfflineState> {
  if (!swSupported()) {
    set({ kind: "unsupported" });
    return state;
  }
  try {
    const keys = await caches.keys();
    const pagesKey = keys.find((k) => k.startsWith("vaani-pages-"));
    if (!pagesKey) {
      if (state.kind !== "saving") set({ kind: "idle" });
      return state;
    }
    const cache = await caches.open(pagesKey);
    const saved = (await cache.keys()).length;
    let total = saved;
    let current = true;
    try {
      const m = (await (await fetch("/offline-manifest.json", { cache: "no-store" })).json()) as {
        version: string;
        pages: string[];
      };
      total = m.pages.length;
      current = pagesKey === `vaani-pages-${m.version}`;
    } catch {
      /* offline: trust what is saved */
    }
    if (state.kind !== "saving") set(current && saved >= total ? { kind: "ready", saved, total } : { kind: "idle" });
  } catch {
    set({ kind: "error" });
  }
  return state;
}

export function describeOffline(s: OfflineState): string {
  switch (s.kind) {
    case "unsupported":
      return "This browser can't save VaaNi for offline use. Try Chrome or Edge.";
    case "idle":
      return "Not saved for offline use yet.";
    case "saving":
      return s.total ? `Saving for offline use: ${s.saved} of ${s.total} pages.` : "Saving for offline use…";
    case "ready":
      return `Ready to use offline: all ${s.total} pages and every lesson are saved on this device.`;
    case "error":
      return "Saving for offline use didn't finish. Try again when you have internet.";
  }
}

// ---------- install ("Add to home screen") ----------

interface InstallPromptEvent extends Event {
  prompt: () => Promise<void>;
  userChoice: Promise<{ outcome: "accepted" | "dismissed" }>;
}

let installEvent: InstallPromptEvent | null = null;
const installListeners = new Set<() => void>();

export const installStore = {
  subscribe(l: () => void) {
    installListeners.add(l);
    return () => installListeners.delete(l);
  },
  get: () => installEvent !== null,
  server: () => false,
};

/** Keep the browser's install offer so a real button can show it later. */
export function captureInstallPrompt(): () => void {
  const on = (e: Event) => {
    e.preventDefault();
    installEvent = e as InstallPromptEvent;
    installListeners.forEach((l) => l());
  };
  window.addEventListener("beforeinstallprompt", on);
  return () => window.removeEventListener("beforeinstallprompt", on);
}

export async function promptInstall(): Promise<boolean> {
  const e = installEvent;
  if (!e) return false;
  installEvent = null;
  installListeners.forEach((l) => l());
  await e.prompt();
  return (await e.userChoice).outcome === "accepted";
}
