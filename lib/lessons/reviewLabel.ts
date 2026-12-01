import type { AuthorCheck, Review } from "./schema";

// One honest wording for a lesson's review state, used on the home page, the
// lesson page and /author. Three states, never more than the record shows:
//   reviewed      a named teacher signed it off (npm run lesson:review)
//   team-checked  the authors checked it (npm run lesson:selfcheck); still a draft
//   draft         neither

export type ReviewState = "reviewed" | "team-checked" | "draft";

export interface ReviewLabel {
  state: ReviewState;
  /** Short text for cards. */
  short: string;
  /** One full sentence for the lesson page. */
  long: string;
}

export function reviewLabel(l: { status: string; review?: Review; authorCheck?: AuthorCheck }): ReviewLabel {
  if (l.status === "reviewed" && l.review)
    return {
      state: "reviewed",
      short: `Reviewed by ${l.review.reviewer}, ${l.review.role}`,
      long: `Reviewed by ${l.review.reviewer} (${l.review.role}) on ${l.review.date}.`,
    };
  if (l.authorCheck)
    return {
      state: "team-checked",
      short: `Checked by ${l.authorCheck.by} · teacher review pending`,
      long: `Checked by ${l.authorCheck.by} on ${l.authorCheck.date}: every answer worked out again and every line read for sense. Not yet reviewed by a teacher.`,
    };
  return { state: "draft", short: "Draft — awaiting teacher review", long: "Draft lesson: not yet reviewed by a teacher." };
}
