// Client-side progress storage (MVP). Privacy-friendly: no auth, no server.
// Stored in IndexedDB behind a repository interface so a server-side store can
// replace it later without touching callers.

export interface LessonProgress {
  lessonId: string;
  studentId: string; // local/anonymous id for MVP (no auth yet)
  completedSections: string[];
  quizScores: { questionId: string; correct: boolean }[];
  lastVisited: string; // ISO
  updatedAt: string;
}

export interface ProgressRepository {
  save(p: LessonProgress): Promise<void>;
  get(lessonId: string, studentId: string): Promise<LessonProgress | null>;
  list(studentId: string): Promise<LessonProgress[]>;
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
  });
}

class IndexedDbProgressStore implements ProgressRepository {
  async save(p: LessonProgress): Promise<void> {
    const db = await openDb();
    try {
      await new Promise<void>((resolve, reject) => {
        const tx = db.transaction(STORE, "readwrite");
        tx.objectStore(STORE).put({ ...p, updatedAt: new Date().toISOString() });
        tx.oncomplete = () => resolve();
        tx.onerror = () => reject(tx.error);
      });
    } finally {
      db.close();
    }
  }

  async get(lessonId: string, studentId: string): Promise<LessonProgress | null> {
    const db = await openDb();
    try {
      return await new Promise((resolve, reject) => {
        const tx = db.transaction(STORE, "readonly");
        const req = tx.objectStore(STORE).get([lessonId, studentId]);
        req.onsuccess = () => resolve((req.result as LessonProgress) ?? null);
        req.onerror = () => reject(req.error);
      });
    } finally {
      db.close();
    }
  }

  async list(studentId: string): Promise<LessonProgress[]> {
    const db = await openDb();
    try {
      return await new Promise((resolve, reject) => {
        const tx = db.transaction(STORE, "readonly");
        const req = tx.objectStore(STORE).getAll();
        req.onsuccess = () => {
          const all = (req.result as LessonProgress[]) ?? [];
          resolve(all.filter((p) => p.studentId === studentId));
        };
        req.onerror = () => reject(req.error);
      });
    } finally {
      db.close();
    }
  }
}

// In-memory fallback for SSR / unsupported environments (progress won't persist).
class MemoryProgressStore implements ProgressRepository {
  private mem: LessonProgress[] = [];
  async save(p: LessonProgress): Promise<void> {
    this.mem = this.mem.filter(
      (x) => !(x.lessonId === p.lessonId && x.studentId === p.studentId),
    );
    this.mem.push(p);
  }
  async get(lessonId: string, studentId: string): Promise<LessonProgress | null> {
    return (
      this.mem.find((x) => x.lessonId === lessonId && x.studentId === studentId) ?? null
    );
  }
  async list(studentId: string): Promise<LessonProgress[]> {
    return this.mem.filter((x) => x.studentId === studentId);
  }
}

let repo: ProgressRepository | null = null;

export function getProgressRepository(): ProgressRepository {
  if (repo) return repo;
  repo =
    typeof indexedDB !== "undefined" ? new IndexedDbProgressStore() : new MemoryProgressStore();
  return repo;
}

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
