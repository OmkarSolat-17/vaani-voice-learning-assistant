// Gentle break reminders. Listening-based learning is tiring; short breaks
// improve recall. Only offered between sections, never mid-question.

export const BREAK_AFTER_MIN = 25;

export function shouldOfferBreak(startedMs: number, nowMs: number, lastOfferMs: number | null): boolean {
  const since = nowMs - (lastOfferMs ?? startedMs);
  return since >= BREAK_AFTER_MIN * 60_000;
}

export function breakMessage(startedMs: number, nowMs: number): string {
  const min = Math.max(1, Math.round((nowMs - startedMs) / 60_000));
  return `You've been learning for ${min} minutes. Well done. A five-minute break helps you remember. Your place is saved, so you can stop now, or say next to carry on.`;
}
