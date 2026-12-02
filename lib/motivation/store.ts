"use client";

// The rewards log, kept in localStorage on this device only. Same pattern as
// settings: a tiny external store read with useSyncExternalStore.

import { useSyncExternalStore } from "react";
import { EMPTY_LOG, localDay, parseLog, recordAnswer, recordLesson, type LessonDone, type RewardEvent, type RewardsLog } from "./rewards";

export const REWARDS_KEY = "vaani-rewards";
const listeners = new Set<() => void>();
let cache: RewardsLog | null = null;

export function currentRewards(): RewardsLog {
  if (cache) return cache;
  try {
    cache = parseLog(JSON.parse(window.localStorage.getItem(REWARDS_KEY) ?? "null"));
  } catch {
    cache = EMPTY_LOG;
  }
  return cache;
}

function write(next: RewardsLog) {
  cache = next;
  try {
    window.localStorage.setItem(REWARDS_KEY, JSON.stringify(next));
  } catch {
    /* private mode: keep in memory for this visit */
  }
  listeners.forEach((l) => l());
}

export function rewardAnswer(correct: boolean): RewardEvent {
  const e = recordAnswer(currentRewards(), localDay(), correct);
  write(e.log);
  return e;
}

export function rewardLesson(done: Omit<LessonDone, "day">, allIdeasMastered: boolean): RewardEvent {
  const e = recordLesson(currentRewards(), localDay(), done, { allIdeasMastered });
  write(e.log);
  return e;
}

export function setCertificateName(name: string) {
  write({ ...currentRewards(), name: name.slice(0, 60) });
}

export function clearRewards() {
  write(EMPTY_LOG);
}

function subscribe(cb: () => void) {
  listeners.add(cb);
  const onStorage = (e: StorageEvent) => {
    if (e.key === REWARDS_KEY) {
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

/** The rewards log. Server render sees an empty log (no hydration mismatch). */
export function useRewards(): RewardsLog {
  return useSyncExternalStore(subscribe, currentRewards, () => EMPTY_LOG);
}
