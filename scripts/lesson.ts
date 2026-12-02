// VaaNi authoring kit (docs/AUTHORING.md, docs/REVIEW.md).
//
//   npm run lesson:check [files...]      check lessons (all by default)
//   npm run lesson:sheet <lesson-id>     write a printable review sheet
//   npm run lesson:stats                 minutes of teaching audio per lesson
//   npm run lesson:review <file> --reviewer "Name" --role "Maths teacher"
//        [--school "..."] [--mapping] [--notes "..."] --i-have-reviewed
//
// Exit code 1 when any lesson has errors, so CI can run it.
import { readFileSync, readdirSync, statSync, writeFileSync, mkdirSync } from "node:fs";
import { join, relative } from "node:path";
import { LessonSchema, type LessonV2 } from "@/lib/lessons/schema";
import { checkLesson, formatReport, type CheckReport } from "@/lib/authoring/check";
import { checkTranslation } from "@/lib/authoring/checkTranslation";
import { reviewSheetHtml } from "@/lib/authoring/sheet";
import { applyAuthorCheck } from "@/lib/authoring/selfcheck";
import { applyReview } from "@/lib/authoring/review";
import { listLessons } from "@/lib/lessons/loader";
import { lessonStats, WORDS_PER_MINUTE } from "@/lib/lessons/stats";

const ROOT = process.cwd();
const CONTENT = join(ROOT, "content/lessons");

function jsonFiles(dir: string): string[] {
  return readdirSync(dir).flatMap((f) => {
    const p = join(dir, f);
    return statSync(p).isDirectory() ? jsonFiles(p) : f.endsWith(".json") ? [p] : [];
  });
}

const isTranslation = (f: string) => /[/\\](hi|gu)[/\\][^/\\]+\.json$/.test(f);
const read = (f: string) => JSON.parse(readFileSync(f, "utf8")) as unknown;

function knownLessons(extra: string[] = []): Record<string, LessonV2> {
  const out: Record<string, LessonV2> = {};
  for (const f of [...jsonFiles(CONTENT), ...extra].filter((f) => !isTranslation(f))) {
    try {
      const r = LessonSchema.safeParse(read(f));
      if (r.success) out[r.data.id] = r.data;
    } catch {
      /* reported by check */
    }
  }
  return out;
}

function check(files: string[]): CheckReport[] {
  const targets = files.length ? files.map((f) => join(ROOT, f)) : jsonFiles(CONTENT);
  const known = knownLessons(targets);
  return targets.map((f) => {
    const name = relative(ROOT, f);
    let raw: unknown;
    try {
      raw = read(f);
    } catch (e) {
      return { file: name, errors: [{ severity: "error", rule: "json", path: "", excerpt: "", message: (e as Error).message }], warnings: [] };
    }
    return isTranslation(f) ? checkTranslation(raw, name, known) : checkLesson(raw, name, known);
  });
}

/** Today's date where the author is (not UTC), as YYYY-MM-DD. --date overrides it. */
function today(): string {
  const d = new Date();
  return new Date(d.getTime() - d.getTimezoneOffset() * 60000).toISOString().slice(0, 10);
}

function arg(name: string): string | undefined {
  const i = process.argv.indexOf(`--${name}`);
  return i > 0 ? process.argv[i + 1] : undefined;
}

const [cmd, ...rest] = process.argv.slice(2).filter((a) => a !== "--");
const positional = rest.filter((a, i) => !a.startsWith("--") && !(rest[i - 1] ?? "").startsWith("--"));

if (cmd === "check") {
  const reports = check(positional);
  for (const r of reports) console.log(formatReport(r) + "\n");
  const bad = reports.filter((r) => r.errors.length).length;
  const warnings = reports.reduce((n, r) => n + r.warnings.length, 0);
  console.log(`${reports.length} files, ${bad} with errors, ${warnings} warnings.`);
  process.exit(bad ? 1 : 0);
} else if (cmd === "sheet") {
  const id = positional[0];
  const lesson = knownLessons()[id];
  if (!lesson) {
    console.error(`No lesson "${id}". Lessons: ${Object.keys(knownLessons()).join(", ")}`);
    process.exit(1);
  }
  const report = check([relative(ROOT, jsonFiles(CONTENT).find((f) => !isTranslation(f) && (read(f) as { id?: string }).id === id)!)])[0];
  mkdirSync(join(ROOT, "review-sheets"), { recursive: true });
  const out = join(ROOT, "review-sheets", `${id}.html`);
  writeFileSync(out, reviewSheetHtml(lesson, report, new Date().toISOString().slice(0, 10)));
  console.log(`Review sheet written: ${relative(ROOT, out)} (open it in a browser and print, or fill it in on screen).`);
} else if (cmd === "review") {
  const file = positional[0];
  if (!file) {
    console.error("Usage: npm run lesson:review -- <file> --reviewer \"Name\" --role \"Maths teacher\" --i-have-reviewed");
    process.exit(1);
  }
  const report = check([file])[0];
  const result = applyReview(read(join(ROOT, file)), report, {
    reviewer: arg("reviewer"),
    role: arg("role"),
    school: arg("school"),
    notes: arg("notes"),
    mapping: process.argv.includes("--mapping"),
    confirmed: process.argv.includes("--i-have-reviewed"),
    date: arg("date") ?? today(),
  });
  if (!result.ok) {
    console.error(result.reason);
    if (report.errors.length) console.error("\n" + formatReport(report));
    process.exit(1);
  }
  writeFileSync(join(ROOT, file), JSON.stringify(result.raw, null, 2) + "\n");
  console.log(`${file} is now marked reviewed by ${result.lesson.review!.reviewer} (${result.lesson.review!.role}).`);
} else if (cmd === "selfcheck") {
  const file = positional[0];
  if (!file) {
    console.error('Usage: npm run lesson:selfcheck -- <file> --by "VaaNi team" [--hindi] --i-have-checked');
    process.exit(1);
  }
  const report = check([file])[0];
  const result = applyAuthorCheck(read(join(ROOT, file)), report, {
    by: arg("by"),
    notes: arg("notes"),
    hindi: process.argv.includes("--hindi"),
    confirmed: process.argv.includes("--i-have-checked"),
    date: arg("date") ?? today(),
  });
  if (!result.ok) {
    console.error(result.reason);
    if (report.errors.length + report.warnings.length) console.error("\n" + formatReport(report));
    process.exit(1);
  }
  writeFileSync(join(ROOT, file), JSON.stringify(result.raw, null, 2) + "\n");
  console.log(`${file}: checked by ${result.lesson.authorCheck!.by}. Still a draft until a teacher reviews it.`);
} else if (cmd === "stats") {
  const rows = listLessons().map(lessonStats);
  console.table(rows.map((r) => ({ lesson: r.id, "path min": r.pathMinutes, "with extras min": r.totalMinutes, questions: r.questions })));
  const sum = (k: "pathWords" | "requestWords") => rows.reduce((t, r) => t + r[k], 0);
  const path = sum("pathWords");
  const all = path + sum("requestWords");
  console.log(
    `${rows.length} lessons. Teaching audio along the lesson path: ${(path / WORDS_PER_MINUTE).toFixed(0)} minutes; ` +
      `with simpler retellings and extra examples: ${(all / WORDS_PER_MINUTE).toFixed(0)} minutes (at ${WORDS_PER_MINUTE} words a minute). ` +
      `Questions: ${rows.reduce((t, r) => t + r.questions, 0)}.`,
  );
} else {
  console.log("Usage: npm run lesson:check [files...] | lesson:sheet <lesson-id> | lesson:review <file> --reviewer ... --role ... --i-have-reviewed | lesson:selfcheck <file> --by ... --i-have-checked");
  process.exit(cmd ? 1 : 0);
}
