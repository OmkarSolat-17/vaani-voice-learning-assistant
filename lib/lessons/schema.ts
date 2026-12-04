import { z } from "zod";

// Validated lesson format (v2). Lesson JSON in content/lessons/** is the
// source of truth for what VaaNi teaches; the LLM may explain it but never
// overrides it. Every lesson is parsed with this schema at build time, so a
// malformed or inconsistent lesson fails `next build` and CI.

const id = z.string().regex(/^[a-z0-9][a-z0-9-]*$/, "ids are lowercase-kebab-case");
const text = z.string().trim().min(1);

/** "lessonId/conceptId": an idea from a prerequisite lesson this one builds on. */
const conceptRef = z.string().regex(/^[a-z0-9]+(?:-[a-z0-9]+)*\/[a-z0-9]+(?:-[a-z0-9]+)*$/, "use lessonId/conceptId");

export const ConceptSchema = z.object({
  id,
  title: text,
  description: text,
  /** Used for prerequisite repair: a short refresher on these when stuck. */
  buildsOn: z.array(conceptRef).default([]),
});

export const MisconceptionSchema = z.object({
  id,
  conceptId: id,
  /** What the student wrongly believes (teacher-facing). */
  description: text,
  /** Short, spoken, targeted re-explanation (student-facing). */
  remediation: text,
  /** How the mistake is told in the lesson recap, when the remediation answers a specific reply ("Your division was right…"). */
  recap: text.optional(),
});

export const QuestionSchema = z.object({
  id,
  conceptId: id,
  prompt: text,
  expected: text,
  accept: z.array(text).default([]),
  /**
   * Phrases that make an answer wrong even though it contains the expected
   * words: "non-contact" contains "contact", "not a compound" contains "compound".
   */
  reject: z.array(text).optional(),
  type: z.enum(["numeric", "short-answer", "conceptual"]),
  /** Allowed absolute difference for numeric answers (default exact). */
  tolerance: z.number().nonnegative().optional(),
  hints: z.array(text).default([]),
  explanation: text,
  /** Specific wrong answers that reveal a known misconception. */
  misconceptionAnswers: z.array(z.object({ answer: text, misconceptionId: id })).default([]),
});

export const WorkedExampleSchema = z.object({
  problem: text,
  steps: z.array(text).min(1),
  answer: text,
});

/**
 * A graph the student can hear in this section ("hear the graph"): one or two
 * lines or curves written in symbols, like "y = 2x + 1". Played by the Audio
 * Graphs engine; every plot is checked to parse by the content tests.
 */
export const SectionGraphSchema = z.object({
  plots: z.array(text).min(1).max(2),
});

/**
 * A bar chart the student can hear in this section: one tone per bar, left to
 * right, higher pitch for a taller bar. `labels` name the bars (days, subjects).
 */
export const SectionBarsSchema = z
  .object({
    title: text,
    values: z.array(z.number()).min(2).max(12),
    labels: z.array(text).optional(),
  })
  .refine((b) => !b.labels || b.labels.length === b.values.length, { message: "bars: one label per value" });

export const SectionSchema = z.object({
  id,
  conceptId: id,
  title: text,
  narration: text,
  /** An even simpler, everyday re-telling used for "simplify". */
  simpler: text.optional(),
  examples: z.array(text).default([]),
  workedExample: WorkedExampleSchema.optional(),
  graph: SectionGraphSchema.optional(),
  bars: SectionBarsSchema.optional(),
  /** A linear equation to work out step by step in "Solve with me", like "2x + 3 = 11". */
  solve: text.optional(),
});

export const FaqSchema = z.object({
  id,
  conceptId: id.optional(),
  question: text,
  /** Extra words that should match this answer in offline mode. */
  keywords: z.array(text).default([]),
  answer: text,
});

export const CurriculumSchema = z.object({
  board: text,
  source: text,
  topics: z.array(text).min(1),
  /** true only after a teacher has checked the mapping. */
  mappingVerified: z.boolean(),
});

/**
 * A teacher's sign-off. Written by `npm run lesson:review` (docs/REVIEW.md)
 * only after the automated checks pass; never by hand-editing "status".
 */
export const ReviewSchema = z.object({
  reviewer: text,
  role: text,
  school: z.string().trim().optional(),
  date: z.string().regex(/^\d{4}-\d{2}-\d{2}$/, "date must be YYYY-MM-DD"),
  /** Each item of the review checklist the teacher confirmed. */
  checked: z.object({
    accuracy: z.literal(true),
    language: z.literal(true),
    listening: z.literal(true),
    generators: z.literal(true),
    mapping: z.boolean(),
  }),
  notes: z.string().trim().optional(),
});

/**
 * The authors' own check. Written by `npm run lesson:selfcheck` only when the
 * automated checks show no errors and no warnings. It is NOT a teacher review:
 * the lesson stays a draft and `verified` stays false. Pages show it as
 * "Checked by the VaaNi team. Teacher review pending."
 */
export const AuthorCheckSchema = z.object({
  by: text,
  date: z.string().regex(/^\d{4}-\d{2}-\d{2}$/, "date must be YYYY-MM-DD"),
  checked: z.object({
    /** Every answer worked out again by hand. */
    answers: z.literal(true),
    /** Every spoken line, hint and explanation read through for sense by ear. */
    listening: z.literal(true),
    /** The Hindi explanation read alongside the English. */
    hindi: z.boolean(),
  }),
  notes: z.string().trim().optional(),
});

export const LessonSchema = z
  .object({
    schemaVersion: z.literal(2),
    id,
    subject: text,
    topic: text,
    classLevel: text,
    language: text,
    verified: z.boolean(),
    status: z.enum(["draft", "reviewed", "stub"]),
    review: ReviewSchema.optional(),
    authorCheck: AuthorCheckSchema.optional(),
    note: z.string().optional(),
    estimatedMinutes: z.number().int().positive(),
    curriculum: CurriculumSchema,
    objectives: z.array(text).min(1),
    prerequisites: z.array(id).default([]),
    concepts: z.array(ConceptSchema).min(1),
    sections: z.array(SectionSchema).min(1),
    misconceptions: z.array(MisconceptionSchema).default([]),
    faq: z.array(FaqSchema).default([]),
    checks: z.array(QuestionSchema).default([]),
    practice: z.array(QuestionSchema).default([]),
    quiz: z.array(QuestionSchema).min(1),
  })
  .superRefine((l, ctx) => {
    const issue = (message: string, path: (string | number)[]) =>
      ctx.addIssue({ code: z.ZodIssueCode.custom, message, path });

    // Honesty rules: "reviewed" and "verified" need a teacher's review record.
    if (l.status === "reviewed" && !l.review) issue('status "reviewed" needs a review record (npm run lesson:review)', ["status"]);
    if (l.verified !== (l.status === "reviewed" && !!l.review)) issue("verified must be true exactly when the lesson is reviewed", ["verified"]);
    if (l.curriculum.mappingVerified && !l.review?.checked.mapping)
      issue("mappingVerified needs a review record that checked the curriculum mapping", ["curriculum", "mappingVerified"]);
    if (l.authorCheck && l.status === "stub") issue("a stub lesson cannot carry an author check", ["authorCheck"]);

    const conceptIds = new Set(l.concepts.map((c) => c.id));
    l.concepts.forEach((c, i) =>
      c.buildsOn.forEach((ref, j) => {
        const lessonId = ref.split("/")[0];
        if (!l.prerequisites.includes(lessonId))
          issue(`buildsOn "${ref}" must point into a prerequisite lesson`, ["concepts", i, "buildsOn", j]);
      }),
    );
    const misconceptionIds = new Set(l.misconceptions.map((m) => m.id));

    const unique = (items: { id: string }[], path: string) => {
      const seen = new Set<string>();
      items.forEach((it, i) => {
        if (seen.has(it.id)) issue(`duplicate id "${it.id}"`, [path, i, "id"]);
        seen.add(it.id);
      });
    };
    unique(l.concepts, "concepts");
    unique(l.sections, "sections");
    unique(l.misconceptions, "misconceptions");
    unique(l.faq, "faq");
    unique([...l.checks, ...l.practice, ...l.quiz], "questions");

    const needConcept = (cid: string | undefined, path: (string | number)[]) => {
      if (cid && !conceptIds.has(cid)) issue(`unknown conceptId "${cid}"`, path);
    };
    l.sections.forEach((s, i) => needConcept(s.conceptId, ["sections", i, "conceptId"]));
    l.misconceptions.forEach((m, i) => needConcept(m.conceptId, ["misconceptions", i, "conceptId"]));
    l.faq.forEach((f, i) => needConcept(f.conceptId, ["faq", i, "conceptId"]));

    (["checks", "practice", "quiz"] as const).forEach((group) =>
      l[group].forEach((q, i) => {
        needConcept(q.conceptId, [group, i, "conceptId"]);
        q.misconceptionAnswers.forEach((ma, j) => {
          if (!misconceptionIds.has(ma.misconceptionId))
            issue(`unknown misconceptionId "${ma.misconceptionId}"`, [group, i, "misconceptionAnswers", j]);
        });
      }),
    );

    // Every concept must be taught somewhere.
    l.concepts.forEach((c, i) => {
      if (!l.sections.some((s) => s.conceptId === c.id))
        issue(`concept "${c.id}" has no section teaching it`, ["concepts", i]);
    });
  });

export type Concept = z.output<typeof ConceptSchema>;
export type Misconception = z.output<typeof MisconceptionSchema>;
export type Question = z.output<typeof QuestionSchema>;
export type Section = z.output<typeof SectionSchema>;
export type Faq = z.output<typeof FaqSchema>;
export type LessonV2 = z.output<typeof LessonSchema>;
export type Review = z.output<typeof ReviewSchema>;
export type AuthorCheck = z.output<typeof AuthorCheckSchema>;

/** Parse a lesson or throw a readable error listing every problem. */
export function parseLesson(raw: unknown, source = "lesson"): LessonV2 {
  const r = LessonSchema.safeParse(raw);
  if (!r.success) {
    const lines = r.error.issues.map((i) => `  - ${i.path.join(".") || "(root)"}: ${i.message}`);
    throw new Error(`Invalid lesson in ${source}:\n${lines.join("\n")}`);
  }
  return r.data;
}

/**
 * A lesson's explanations in another language ("Hindi mein samjhao"). Questions
 * and grading stay with the English lesson; this only re-tells the sections.
 */
export const TranslationSchema = z.object({
  schemaVersion: z.literal(1),
  lessonId: id,
  language: z.enum(["hi-IN", "gu-IN"]),
  status: z.enum(["draft", "reviewed"]),
  verified: z.boolean(),
  note: z.string().optional(),
  topic: text,
  concepts: z.record(id, z.object({ title: text })),
  sections: z.record(
    id,
    z.object({
      title: text,
      narration: text,
      simpler: text.optional(),
      examples: z.array(text).default([]),
      workedExample: WorkedExampleSchema.optional(),
    }),
  ),
  /** Optional: "common mistakes" fixes in this language, by misconception id. */
  misconceptions: z.record(id, z.object({ remediation: text })).optional(),
  /** Optional, for a lesson fully in this language: the objectives, in the English order. */
  objectives: z.array(text).optional(),
  /** Optional: questions as the student hears them. Answers are still marked against the English key. */
  questions: z
    .record(id, z.object({ prompt: text, hints: z.array(text).optional(), explanation: text.optional() }))
    .optional(),
});

export type LessonTranslation = z.infer<typeof TranslationSchema>;
export type ExplainLang = LessonTranslation["language"];
