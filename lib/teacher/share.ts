import { z } from "zod";
import type { Lesson } from "@/lib/lessons/types";
import type { MasteryStatus } from "@/lib/learning/mastery";
import type { ExamResult } from "@/lib/exam/exam";

// Teacher view (Phase 7.5): opt-in and export only. There is no account and
// no server. A student saves a "share file" and gives it to their teacher
// however they like (WhatsApp, email, a pen drive). The teacher opens several
// files in /teacher, in their own browser, to see what the class needs to
// revise. Nothing is uploaded anywhere.
//
// A share file holds only what a teacher needs: the name the student typed,
// mastery per idea, active misconceptions, and (if they choose) exam practice
// scores. Not included: the random device id, transcripts (never stored),
// settings, or anything about the device.

export const SHARE_KIND = "vaani-share";
export const SHARE_VERSION = 1;

const STATUS = z.enum(["new", "learning", "needs-revision", "mastered"]);

export const ShareSchema = z.object({
  kind: z.literal(SHARE_KIND),
  version: z.literal(SHARE_VERSION),
  createdAt: z.string().datetime(),
  student: z.object({ name: z.string().trim().min(1).max(60), className: z.string().trim().max(30).optional() }),
  lessons: z
    .array(
      z.object({
        lessonId: z.string().max(80),
        completed: z.boolean(),
        quiz: z.object({ right: z.number().int().min(0), total: z.number().int().min(0) }).optional(),
        concepts: z
          .array(
            z.object({
              conceptId: z.string().max(80),
              status: STATUS,
              score: z.number().min(0).max(100),
              attempts: z.number().int().min(0),
              misconceptions: z.array(z.string().max(80)).max(20),
            }),
          )
          .max(50),
      }),
    )
    .max(100),
  exams: z
    .array(
      z.object({
        date: z.string().datetime(),
        score: z.number().int().min(0),
        total: z.number().int().min(1),
        minutesUsed: z.number().min(0),
        timeMode: z.enum(["standard", "extra", "untimed"]),
        repeats: z.number().int().min(0),
        /** "lessonId/conceptId" of every question not answered correctly. */
        missed: z.array(z.string().max(160)).max(50),
      }),
    )
    .max(20),
});
export type ShareFile = z.infer<typeof ShareSchema>;

/** The parts of a progress record a share file reads. */
export interface ShareSource {
  lessonId: string;
  completed: boolean;
  quizScores: { questionId: string; correct: boolean }[];
  concepts: Record<string, { status: MasteryStatus; score: number; attempts: number; misconceptions: string[] }>;
}

export function buildShare(opts: {
  name: string;
  className?: string;
  rows: ShareSource[];
  exams?: ExamResult[];
  now?: string;
}): ShareFile {
  const share: ShareFile = {
    kind: SHARE_KIND,
    version: SHARE_VERSION,
    createdAt: opts.now ?? new Date().toISOString(),
    student: { name: opts.name.trim(), ...(opts.className?.trim() ? { className: opts.className.trim() } : {}) },
    lessons: opts.rows.map((r) => ({
      lessonId: r.lessonId,
      completed: r.completed,
      ...(r.quizScores.length ? { quiz: { right: r.quizScores.filter((q) => q.correct).length, total: r.quizScores.length } } : {}),
      concepts: Object.entries(r.concepts).map(([conceptId, m]) => ({
        conceptId,
        status: m.status,
        score: Math.round(m.score),
        attempts: m.attempts,
        misconceptions: m.misconceptions,
      })),
    })),
    exams: (opts.exams ?? []).map((e) => ({
      date: e.date,
      score: e.score,
      total: e.total,
      minutesUsed: e.minutesUsed,
      timeMode: e.timeMode,
      repeats: e.repeats,
      missed: e.questions.filter((q) => !q.correct).map((q) => `${q.lessonId}/${q.conceptId}`),
    })),
  };
  return ShareSchema.parse(share);
}

export function shareFileName(s: ShareFile): string {
  const safe = s.student.name.toLowerCase().replace(/[^a-z0-9\u0900-\u0aff]+/g, "-").replace(/^-|-$/g, "") || "student";
  return `vaani-${safe}-${s.createdAt.slice(0, 10)}.json`;
}

export type ParsedShare = { ok: true; share: ShareFile } | { ok: false; error: string };

export function parseShare(text: string): ParsedShare {
  let raw: unknown;
  try {
    raw = JSON.parse(text);
  } catch {
    return { ok: false, error: "This is not a VaaNi share file (it is not JSON)." };
  }
  const r = ShareSchema.safeParse(raw);
  if (r.success) return { ok: true, share: r.data };
  const kind = (raw as { kind?: unknown })?.kind;
  return { ok: false, error: kind === SHARE_KIND ? "This share file is damaged or from a newer version of VaaNi." : "This is not a VaaNi share file." };
}

/** One share per student name (case-insensitive): the newest wins. */
export function mergeShares(shares: ShareFile[]): ShareFile[] {
  const by = new Map<string, ShareFile>();
  for (const s of shares) {
    const k = s.student.name.toLowerCase();
    const prev = by.get(k);
    if (!prev || prev.createdAt < s.createdAt) by.set(k, s);
  }
  return [...by.values()].sort((a, b) => a.student.name.localeCompare(b.student.name));
}

// ---------- class summary ----------

export interface TeacherLesson {
  id: string;
  topic: string;
  concepts: Pick<Lesson["concepts"][number], "id" | "title">[];
  sections: Pick<Lesson["sections"][number], "id" | "conceptId" | "title">[];
  misconceptions: Pick<Lesson["misconceptions"][number], "id" | "description">[];
}
export type TeacherCatalog = TeacherLesson[];

export function toTeacherLesson(l: Lesson): TeacherLesson {
  return {
    id: l.id,
    topic: l.topic,
    concepts: l.concepts.map(({ id, title }) => ({ id, title })),
    sections: l.sections.map(({ id, conceptId, title }) => ({ id, conceptId, title })),
    misconceptions: l.misconceptions.map(({ id, description }) => ({ id, description })),
  };
}

export interface ClassNeed {
  lessonId: string;
  conceptId: string;
  topic: string;
  title: string;
  /** Section to reteach. */
  section?: string;
  /** Students whose mastery says "needs revision", or who missed it in their latest exam. */
  students: string[];
  mistakes: { id: string; description: string; students: number }[];
}

export interface StudentRow {
  name: string;
  className?: string;
  sharedOn: string;
  lessonsCompleted: number;
  mastered: number;
  needsRevision: string[];
  lastExam?: { score: number; total: number; date: string; repeats: number; timeMode: string };
}

export interface ClassSummary {
  students: StudentRow[];
  needs: ClassNeed[];
  totalConcepts: number;
}

export function classSummary(shares: ShareFile[], catalog: TeacherCatalog): ClassSummary {
  const merged = mergeShares(shares);
  const needs = new Map<string, ClassNeed>();
  const key = (l: string, c: string) => `${l}/${c}`;
  const lesson = (id: string) => catalog.find((l) => l.id === id);
  const need = (lessonId: string, conceptId: string): ClassNeed | null => {
    const l = lesson(lessonId);
    const c = l?.concepts.find((x) => x.id === conceptId);
    if (!l || !c) return null; // a lesson this copy of VaaNi does not have
    const k = key(lessonId, conceptId);
    if (!needs.has(k))
      needs.set(k, { lessonId, conceptId, topic: l.topic, title: c.title, section: l.sections.find((s) => s.conceptId === conceptId)?.title, students: [], mistakes: [] });
    return needs.get(k)!;
  };
  const addStudent = (n: ClassNeed, who: string) => {
    if (!n.students.includes(who)) n.students.push(who);
  };

  const students: StudentRow[] = merged.map((s) => {
    const who = s.student.name;
    const needsRevision: string[] = [];
    let mastered = 0;
    for (const l of s.lessons) {
      for (const c of l.concepts) {
        if (c.status === "mastered") mastered++;
        if (c.status === "needs-revision" || c.misconceptions.length) {
          const n = need(l.lessonId, c.conceptId);
          if (!n) continue;
          addStudent(n, who);
          if (!needsRevision.includes(n.title)) needsRevision.push(n.title);
          for (const m of c.misconceptions) {
            const desc = lesson(l.lessonId)?.misconceptions.find((x) => x.id === m)?.description ?? m;
            const row = n.mistakes.find((x) => x.id === m);
            if (row) row.students++;
            else n.mistakes.push({ id: m, description: desc, students: 1 });
          }
        }
      }
    }
    const last = [...s.exams].sort((a, b) => b.date.localeCompare(a.date))[0];
    for (const ref of last?.missed ?? []) {
      const [lid, cid] = ref.split("/");
      const n = need(lid, cid);
      if (n) addStudent(n, who);
    }
    return {
      name: who,
      ...(s.student.className ? { className: s.student.className } : {}),
      sharedOn: s.createdAt.slice(0, 10),
      lessonsCompleted: s.lessons.filter((l) => l.completed).length,
      mastered,
      needsRevision,
      ...(last ? { lastExam: { score: last.score, total: last.total, date: last.date.slice(0, 10), repeats: last.repeats, timeMode: last.timeMode } } : {}),
    };
  });

  const sorted = [...needs.values()]
    .map((n) => ({ ...n, mistakes: n.mistakes.sort((a, b) => b.students - a.students) }))
    .sort((a, b) => b.students.length - a.students.length || a.topic.localeCompare(b.topic));
  return { students, needs: sorted, totalConcepts: catalog.reduce((t, l) => t + l.concepts.length, 0) };
}

/** Plain-English (and screen-reader friendly) summary of the top needs. */
export function needsText(s: ClassSummary, top = 3): string {
  if (!s.students.length) return "No share files opened yet.";
  if (!s.needs.length) return `${s.students.length} ${s.students.length === 1 ? "student" : "students"}. Nothing needs revision right now.`;
  const lines = s.needs.slice(0, top).map((n) => {
    const m = n.mistakes[0];
    return `${n.title}, in ${n.topic}: ${n.students.length} of ${s.students.length}${m ? `. Most common mistake: ${m.description}` : ""}`;
  });
  return `${s.students.length} ${s.students.length === 1 ? "student" : "students"}. Revise first: ${lines.join(". ")}.`;
}

const csvCell = (v: string | number | undefined) => {
  const t = v === undefined ? "" : String(v);
  // also defuse spreadsheet formulas (=, +, -, @ at the start)
  const safe = /^[=+\-@]/.test(t) ? `'${t}` : t;
  return /[",\n]/.test(safe) ? `"${safe.replace(/"/g, '""')}"` : safe;
};

/** One row per student and idea, for a spreadsheet. */
export function classCsv(shares: ShareFile[], catalog: TeacherCatalog): string {
  const rows: (string | number | undefined)[][] = [["student", "class", "shared_on", "lesson", "idea", "status", "score", "attempts", "mistakes"]];
  for (const s of mergeShares(shares)) {
    for (const l of catalog) {
      const got = s.lessons.find((x) => x.lessonId === l.id);
      for (const c of l.concepts) {
        const m = got?.concepts.find((x) => x.conceptId === c.id);
        rows.push([
          s.student.name,
          s.student.className,
          s.createdAt.slice(0, 10),
          l.topic,
          c.title,
          m?.status ?? "not started",
          m?.score,
          m?.attempts,
          (m?.misconceptions ?? []).map((id) => l.misconceptions.find((x) => x.id === id)?.description ?? id).join("; "),
        ]);
      }
    }
  }
  return rows.map((r) => r.map(csvCell).join(",")).join("\n") + "\n";
}
