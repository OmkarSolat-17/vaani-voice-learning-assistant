"use client";

import { useCallback, useSyncExternalStore } from "react";
import { DEFAULT_SETTINGS, SETTINGS_STORAGE_KEY, sanitizeSettings, type Settings } from "./settings";

const KEY = SETTINGS_STORAGE_KEY;
const listeners = new Set<() => void>();
let cache: Settings | null = null;

/** Current settings, read directly (safe in effects, unlike the hydration snapshot). */
export function currentSettings(): Settings {
  return read();
}

function read(): Settings {
  if (cache) return cache;
  try {
    cache = sanitizeSettings(JSON.parse(window.localStorage.getItem(KEY) ?? "null"));
  } catch {
    cache = DEFAULT_SETTINGS;
  }
  return cache;
}

/** Reflect visual preferences on <html> so CSS can react (theme, text size). */
export function applyDocumentSettings(s: Settings) {
  const el = document.documentElement;
  el.dataset.theme = s.theme;
  el.dataset.textSize = s.textSize;
}

export function saveSettings(patch: Partial<Settings>) {
  const next = sanitizeSettings({ ...read(), ...patch });
  cache = next;
  try {
    window.localStorage.setItem(KEY, JSON.stringify(next));
  } catch {
    /* storage unavailable (private mode) — keep in memory for this visit */
  }
  applyDocumentSettings(next);
  listeners.forEach((l) => l());
}

function subscribe(cb: () => void) {
  listeners.add(cb);
  const onStorage = (e: StorageEvent) => {
    if (e.key === KEY) {
      cache = null;
      cb();
    }
  };
  window.addEventListener("storage", onStorage);
  return () => {
    listeners.delete(cb);
    window.removeEventListener("storage", onStorage);
  };
}

/** Shared, persisted settings. Server render uses defaults (no mismatch). */
export function useSettings(): [Settings, (patch: Partial<Settings>) => void] {
  const settings = useSyncExternalStore(subscribe, read, () => DEFAULT_SETTINGS);
  const update = useCallback((patch: Partial<Settings>) => saveSettings(patch), []);
  return [settings, update];
}

