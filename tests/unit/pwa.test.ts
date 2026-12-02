import { describe, expect, it } from "vitest";
import { readFileSync } from "node:fs";
import manifest from "@/app/manifest";
import { offlinePages } from "@/lib/offline/pages";
import { listLessonIds } from "@/lib/lessons/loader";
import { DEFAULT_SETTINGS, sanitizeSettings } from "@/lib/settings/settings";
import { localReason } from "@/lib/tutor/useTutor";
import { decideRecognition, describeOnDevice, ON_DEVICE_ONLY_BLOCKED } from "@/lib/speech/onDevice";
import { describeOffline } from "@/lib/offline/offline";

describe("installable app", () => {
  it("has a complete manifest with maskable icons and shortcuts", () => {
    const m = manifest();
    expect(m.display).toBe("standalone");
    expect(m.start_url).toBe("/");
    expect(m.icons?.some((i) => i.purpose === "maskable" && i.sizes === "512x512")).toBe(true);
    expect(m.icons?.some((i) => i.sizes === "192x192")).toBe(true);
    expect(m.shortcuts?.map((s) => s.url)).toContain("/revise");
    for (const i of m.icons ?? []) expect(() => readFileSync(`public${i.src}`)).not.toThrow();
  });
  it("saves every page and every lesson for offline use", () => {
    const pages = offlinePages();
    for (const id of listLessonIds()) expect(pages).toContain(`/learn/${id}`);
    expect(pages).toEqual(expect.arrayContaining(["/", "/lab", "/progress", "/revise", "/settings", "/teachers"]));
  });
  it("service worker never caches the tutor API or Next.js router data", () => {
    const sw = readFileSync("public/sw.js", "utf8");
    expect(sw).toMatch(/pathname\.startsWith\("\/api\/"\)\) return;|startsWith\("\/api\/"\)/);
    expect(sw).toContain('req.headers.get("RSC")');
    expect(sw).toContain("TIMEOUT_MS = 4000");
  });
});

describe("offline status and data saver", () => {
  it("answers from the lesson when offline or saving data", () => {
    expect(localReason(false, false)).toBe("You're offline, so I'm answering from the lesson.");
    expect(localReason(true, true)).toBe("Data saver is on, so I'm answering from the lesson.");
    expect(localReason(true, false)).toBeNull();
  });
  it("describes offline readiness in plain words", () => {
    expect(describeOffline({ kind: "ready", saved: 9, total: 9 })).toMatch(/all 9 pages/);
    expect(describeOffline({ kind: "saving", saved: 3, total: 9 })).toBe("Saving for offline use: 3 of 9 pages.");
    expect(describeOffline({ kind: "unsupported" })).toMatch(/Chrome or Edge/);
  });
  it("settings keep the new options valid", () => {
    expect(DEFAULT_SETTINGS.dataSaver).toBe(false);
    expect(DEFAULT_SETTINGS.speechOnDevice).toBe("prefer");
    expect(sanitizeSettings({ dataSaver: true, speechOnDevice: "only" })).toMatchObject({ dataSaver: true, speechOnDevice: "only" });
    expect(sanitizeSettings({ dataSaver: "yes", speechOnDevice: "cloud" })).toMatchObject({ dataSaver: false, speechOnDevice: "prefer" });
  });
});

describe("on-device speech recognition", () => {
  it("uses the device when the pack is installed", () => {
    expect(decideRecognition("available", "prefer")).toEqual({ processLocally: true });
    expect(decideRecognition("available", "only")).toEqual({ processLocally: true });
  });
  it("falls back to the browser service, unless the student keeps the voice on the device", () => {
    expect(decideRecognition("downloadable", "prefer")).toEqual({ processLocally: false });
    expect(decideRecognition(undefined, "prefer")).toEqual({ processLocally: false });
    expect(decideRecognition("unsupported", "only")).toEqual({ blocked: ON_DEVICE_ONLY_BLOCKED });
    expect(ON_DEVICE_ONLY_BLOCKED).toMatch(/type your answer/);
  });
  it("explains every state", () => {
    expect(describeOnDevice("available")).toMatch(/never leaves the phone/);
    expect(describeOnDevice("downloadable")).toMatch(/one-time download/);
  });
});
