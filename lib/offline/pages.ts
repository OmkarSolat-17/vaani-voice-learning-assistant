import { listLessonIds } from "@/lib/lessons/loader";

// Every page a student can open, saved by the service worker for offline use.
export function offlinePages(): string[] {
  return ["/", "/lab", "/progress", "/revise", "/settings", "/phone", "/guide", "/privacy", "/demo", "/teachers", ...listLessonIds().map((id) => `/learn/${id}`)];
}

/** Changes with every build, so old saved pages are replaced after an update. */
export const OFFLINE_VERSION = process.env.VAANI_BUILD ?? "dev";
