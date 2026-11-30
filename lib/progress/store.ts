// Client-side progress storage. Privacy-friendly: no account, no server — the
// data never leaves this device. Stored in IndexedDB behind a repository
// interface so a server-side store can replace it later without touching
// callers. Records are migrated to the latest shape on every read.

import { migrateProgress, type LessonProgressV2 } from "./model";

export type LessonProgress = LessonProgressV2;

export interface ProgressRepository {
  /** false when we fell back to memory (private mode, blocked storage). */
  readonly persistent: boolean;
  save(p: LessonProgress): Promise<void>;
  get(lessonId: string, studentId: string): Promise<LessonProgress | null>;
  list(studentId: string): Promise<LessonProgress[]>;
  clear(studentId: string): Promise<void>;
}

const DB_NAME = "vaani";
const STORE = "progress";
const VERSION = 1;

function openDb(): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    if (typeof indexedDB === "undefined") {
      reject(new Error("IndexedDB unavailable in this environment."));
      return;
    }
    const req = indexedDB.open(DB_NAME, VERSION);
    req.onupgradeneeded = () => {
      const db = req.result;
      if (!db.objectStoreNames.contains(STORE)) {
        db.createObjectStore(STORE, { keyPath: ["lessonId", "studentId"] });
      }
    };
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => reject(req.error);
    req.onblocked = () => reject(new Error("IndexedDB is blocked."));
  });
}

function tx<T>(db: IDBDatabase, mode: IDBTransactionMode, run: (s: IDBObjectStore) => IDBRequest<T> | void): Promise<T> {
  return new Promise((resolve, reject) => {
    const t = db.transaction(STORE, mode);
    const req = run(t.objectStore(STORE));
    t.oncomplete = () => resolve(req ? req.result : (undefined as T));
    t.onerror = () => reject(t.error);
    t.onabort = () => reject(t.error);
  });
}

class IndexedDbProgressStore implements ProgressRepository {
  readonly persistent = true;

  private async with<T>(fn: (db: IDBDatabase) => Promise<T>): Promise<T> {
    const db = await openDb();
    try {
      return await fn(db);
    } finally {
      db.close();
    }
  }

  save(p: LessonProgress): Promise<void> {
    return this.with((db) =>
      tx<IDBValidKey>(db, "readwrite", (s) => s.put({ ...p, updatedAt: new Date().toISOString() })).then(() => {}),
    );
  }

  get(lessonId: string, studentId: string): Promise<LessonProgress | null> {
    return this.with((db) => tx<unknown>(db, "readonly", (s) => s.get([lessonId, studentId]))).then((r) =>
      migrateProgress(r),
    );
  }

  list(studentId: string): Promise<LessonProgress[]> {
    return this.with((db) => tx<unknown[]>(db, "readonly", (s) => s.getAll())).then((rows) =>
      (rows ?? [])
        .map((r) => migrateProgress(r))
        .filter((p): p is LessonProgress => p !== null && p.studentId === studentId),
    );
  }

  async clear(studentId: string): Promise<void> {
    const rows = await this.list(studentId);
    await this.with((db) =>
      tx<undefined>(db, "readwrite", (s) => {
        rows.forEach((r) => s.delete([r.lessonId, r.studentId]));
      }),
    );
  }
}

// In-memory fallback for SSR / unsupported environments (progress won't persist).
class MemoryProgressStore implements ProgressRepository {
  readonly persistent = false;
  private mem: LessonProgress[] = [];
  async save(p: LessonProgress): Promise<void> {
    this.mem = this.mem.filter((x) => !(x.lessonId === p.lessonId && x.studentId === p.studentId));
    this.mem.push({ ...p, updatedAt: new Date().toISOString() });
  }
  async get(lessonId: string, studentId: string): Promise<LessonProgress | null> {
    return this.mem.find((x) => x.lessonId === lessonId && x.studentId === studentId) ?? null;
  }
  async list(studentId: string): Promise<LessonProgress[]> {
    return this.mem.filter((x) => x.studentId === studentId);
  }
  async clear(studentId: string): Promise<void> {
    this.mem = this.mem.filter((x) => x.studentId !== studentId);
  }
}

/**
 * Wraps IndexedDB and permanently switches to memory if the browser refuses
 * storage at runtime (e.g. some private-browsing modes), so the lesson keeps
 * working and the UI can tell the student progress won't be kept.
 */
class ResilientProgressStore implements ProgressRepository {
  private impl: ProgressRepository = new IndexedDbProgressStore();
  private readonly memory = new MemoryProgressStore();

  get persistent() {
    return this.impl.persistent;
  }

  private async run<T>(fn: (r: ProgressRepository) => Promise<T>): Promise<T> {
    try {
      return await fn(this.impl);
    } catch {
      this.impl = this.memory;
      return fn(this.impl);
    }
  }

  save(p: LessonProgress) {
    return this.run((r) => r.save(p));
  }
  get(lessonId: string, studentId: string) {
    return this.run((r) => r.get(lessonId, studentId));
  }
  list(studentId: string) {
    return this.run((r) => r.list(studentId));
  }
  clear(studentId: string) {
    return this.run((r) => r.clear(studentId));
  }
}

let repo: ProgressRepository | null = null;

export function getProgressRepository(): ProgressRepository {
  if (repo) return repo;
  repo = typeof indexedDB !== "undefined" ? new ResilientProgressStore() : new MemoryProgressStore();
  return repo;
}

/** For tests: swap the repository implementation. */
export function setProgressRepository(r: ProgressRepository | null) {
  repo = r;
}

export { MemoryProgressStore };

// Stable, anonymous local id (no auth for the MVP). Progress is per-device and
// privacy-friendly; swap for a real user id once accounts/auth are added.
export function getStudentId(): string {
  if (typeof window === "undefined") return "anonymous";
  try {
    let id = window.localStorage.getItem("vaani-student-id");
    if (!id) {
      id = "student-" + Math.random().toString(36).slice(2, 10);
      window.localStorage.setItem("vaani-student-id", id);
    }
    return id;
  } catch {
    return "anonymous";
  }
}
