// Subjects VaaNi teaches, in the order they are offered. A lesson's
// "subject" field must be one of these names (tests/unit/content.test.ts).
// Positions are spoken per subject ("Science lesson 1 of 3"), because
// "lesson 8 of 13" mixes subjects and tells a student nothing.

export interface SubjectInfo {
  /** Exactly as written in the lesson JSON. */
  name: string;
  /** Folder under content/lessons/ and the id prefix ("math-", "sci-", "ai-"). */
  slug: string;
  idPrefix: string;
  /** Spoken in Hindi and Gujarati menus. */
  hi: string;
  gu: string;
  classes: string;
}

export const SUBJECTS: SubjectInfo[] = [
  { name: "Mathematics", slug: "math", idPrefix: "math-", hi: "गणित", gu: "ગણિત", classes: "Classes 8 to 10" },
  { name: "Science", slug: "science", idPrefix: "sci-", hi: "विज्ञान", gu: "વિજ્ઞાન", classes: "Class 8" },
  {
    name: "Artificial Intelligence",
    slug: "ai",
    idPrefix: "ai-",
    hi: "आर्टिफ़िशियल इंटेलिजेंस",
    gu: "આર્ટિફિશિયલ ઇન્ટેલિજન્સ",
    classes: "Classes 9 and 10, CBSE subject 417",
  },
];

export function subjectInfo(name?: string): SubjectInfo | undefined {
  return SUBJECTS.find((s) => s.name === name);
}

interface Entry {
  id: string;
  subject?: string;
}

/** Lessons grouped by subject, subjects in SUBJECTS order, lessons in catalog order. */
export function groupBySubject<T extends Entry>(catalog: T[]): [subject: string, lessons: T[]][] {
  const order = (s: string) => {
    const i = SUBJECTS.findIndex((x) => x.name === s);
    return i < 0 ? SUBJECTS.length : i;
  };
  const groups = new Map<string, T[]>();
  for (const l of catalog) {
    const s = l.subject ?? "";
    groups.set(s, [...(groups.get(s) ?? []), l]);
  }
  return [...groups.entries()].sort((a, b) => order(a[0]) - order(b[0]));
}

/** "Science lesson 1 of 3", or "lesson 2 of 7" when the catalog has no subjects. */
export function lessonPosition(id: string, catalog: Entry[]): string | null {
  const me = catalog.find((l) => l.id === id);
  if (!me) return null;
  const same = me.subject ? catalog.filter((l) => l.subject === me.subject) : catalog;
  const pos = same.findIndex((l) => l.id === id);
  return `${me.subject ? `${me.subject} lesson` : "lesson"} ${pos + 1} of ${same.length}`;
}
