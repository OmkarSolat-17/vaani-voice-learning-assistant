import { describe, expect, it } from "vitest";
import { MemoryProgressStore, getProgressRepository } from "@/lib/progress/store";
import { newProgress } from "@/lib/progress/model";

describe("progress store", () => {
  it("falls back to a non-persistent memory store without IndexedDB (SSR/tests)", () => {
    expect(getProgressRepository().persistent).toBe(false);
  });

  it("saves, lists, overwrites and clears per student", async () => {
    const s = new MemoryProgressStore();
    await s.save(newProgress("a", "me"));
    await s.save(newProgress("b", "me"));
    await s.save(newProgress("a", "other"));
    await s.save({ ...newProgress("a", "me"), completed: true });
    expect((await s.list("me")).length).toBe(2);
    expect((await s.get("a", "me"))?.completed).toBe(true);
    await s.clear("me");
    expect(await s.list("me")).toEqual([]);
    expect((await s.list("other")).length).toBe(1);
  });
});
