#!/usr/bin/env node
// Smoke test for a running VaaNi site: deploy day, and the morning of judging.
//
//   npm run smoke                                   (http://localhost:3000)
//   npm run smoke -- https://your-site.vercel.app
//   npm run smoke -- https://your-site.vercel.app --expect-ai
//
// Checks, in about 30 seconds, with nothing to install:
//   1. every page a student can open answers 200 (the list the offline saver uses),
//      plus the Lab deep links used in the demo;
//   2. the AI tutor answers, and says whether Gemini or the lesson answered;
//   3. the page reader has its AI key (503 means no key);
//   4. the recorded natural voice (optional; the browser voice is used without it).
// Exits 1 if anything a student needs is broken. With --expect-ai it also fails
// when the tutor or the reader are not using the AI (use it after adding the key).

const args = process.argv.slice(2);
const expectAi = args.includes("--expect-ai");
const base = (args.find((a) => !a.startsWith("--")) ?? "http://localhost:3000").replace(/\/$/, "");
const TIMEOUT = 25_000;

let failed = 0;
let warned = 0;
const ok = (msg) => console.log(`  ok    ${msg}`);
const warn = (msg) => {
  warned++;
  console.log(`  note  ${msg}`);
};
const fail = (msg) => {
  failed++;
  console.log(`  FAIL  ${msg}`);
};

async function get(path, init = {}) {
  const t = Date.now();
  const res = await fetch(base + path, { redirect: "follow", signal: AbortSignal.timeout(TIMEOUT), ...init });
  return { res, ms: Date.now() - t };
}

async function pages() {
  console.log("\nPages");
  let list = ["/", "/lab", "/demo", "/teachers", "/guide", "/privacy"];
  try {
    const { res } = await get("/offline-manifest.json");
    const m = await res.json();
    if (Array.isArray(m.pages) && m.pages.length) list = m.pages;
    ok(`offline list: ${list.length} pages, version ${m.version}`);
  } catch (e) {
    fail(`/offline-manifest.json could not be read (${e.message}); checking the main pages only`);
  }
  const extra = ["/read", "/lab?graph=2x%2B1", "/lab?solve=2x%2B5%3D13", "/sw.js", "/manifest.webmanifest"];
  const all = [...new Set([...list, ...extra])];
  const lessons = list.filter((p) => p.startsWith("/learn/")).length;
  let slow = 0;
  const results = await Promise.all(
    all.map(async (p) => {
      try {
        const { res, ms } = await get(p);
        const body = await res.text();
        if (ms > 5000) slow++;
        return { p, status: res.status, ms, html: /<html/i.test(body) };
      } catch (e) {
        return { p, status: 0, ms: 0, err: e.name === "TimeoutError" ? "timed out" : e.message };
      }
    }),
  );
  for (const r of results) {
    if (r.status === 200) continue;
    fail(`${r.p} -> ${r.status || r.err}`);
  }
  const good = results.filter((r) => r.status === 200).length;
  if (good === results.length) ok(`all ${good} pages answer 200 (${lessons} lessons, Lab demo links, offline files)`);
  else console.log(`        ${good} of ${results.length} pages answer 200`);
  if (lessons && lessons < 20) warn(`only ${lessons} lessons: is this an old deploy? This version has 20 or more.`);
  if (slow) warn(`${slow} pages took over 5 s (a cold start on the free tier is normal; run again)`);
}

async function tutor() {
  console.log("\nAI tutor (/api/tutor)");
  const body = { lessonId: "sci-forces", mode: "ask", text: "why does a sharp knife cut better?" };
  try {
    const { res, ms } = await get("/api/tutor", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(body),
    });
    if (res.status === 429) return warn("rate-limited: wait a minute and run again");
    if (!res.ok) return fail(`answered ${res.status}: ${(await res.text()).slice(0, 120)}`);
    const events = (await res.text())
      .split("\n")
      .filter((l) => l.trim())
      .map((l) => {
        try {
          return JSON.parse(l);
        } catch {
          return null;
        }
      })
      .filter(Boolean);
    const meta = events.find((e) => e.type === "meta");
    const text = events.filter((e) => e.type === "text").map((e) => e.text).join("");
    const error = events.find((e) => e.type === "error");
    if (!text) return fail("no answer text came back");
    if (error) warn(`the AI stopped part-way: ${error.message}`);
    if (meta?.source === "llm") ok(`Gemini answered in ${(ms / 1000).toFixed(1)} s: "${text.slice(0, 70).trim()}…"`);
    else if (meta?.notice) {
      const m = `the AI is set up but failed, so the lesson answered (${meta.notice}). Check the key, the model name and the free-tier quota.`;
      if (expectAi) fail(m);
      else warn(m);
    } else {
      const m = "the lesson answered (no AI key on this site). Students still get answers; Talk freely is simpler.";
      if (expectAi) fail(m);
      else warn(m);
    }
  } catch (e) {
    fail(e.name === "TimeoutError" ? `no reply in ${TIMEOUT / 1000} s` : e.message);
  }
}

async function reader() {
  console.log("\nPage reader (/api/read)");
  try {
    // An empty request: 400 means the key is there (and nothing is sent to the AI);
    // 503 means no key.
    const { res } = await get("/api/read", { method: "POST", headers: { "Content-Type": "application/json" }, body: "{}" });
    if (res.status === 400) ok("the reader has its AI key (an empty test photo was refused, as it should be)");
    else if (res.status === 503) {
      const m = "no AI key, so Read a page will say it needs one. Add LLM_API_KEY in Vercel and Redeploy.";
      if (expectAi) fail(m);
      else warn(m);
    } else if (res.status === 429) warn("rate-limited: wait a minute and run again");
    else if (res.status === 404) fail("/api/read is missing: this is an old deploy");
    else fail(`answered ${res.status}`);
  } catch (e) {
    fail(e.message);
  }
}

async function voice() {
  console.log("\nRecorded natural voice (optional)");
  try {
    const { res } = await get("/audio/voice/manifest.json");
    if (res.status === 404) return warn("no recorded clips, so the browser's own voice reads everything (that's fine)");
    if (!res.ok) return fail(`manifest answered ${res.status}`);
    const m = await res.json();
    const clips = Object.values(m.clips ?? {});
    if (!clips.length) return warn("the manifest has no clips yet");
    const file = clips[0]?.f;
    if (file) {
      const { res: a } = await get(`/audio/voice/${file}`, { method: "HEAD" });
      if (!a.ok) return fail(`clip ${file} answered ${a.status}`);
    }
    const mb = (m.bytes ?? 0) / 1048576;
    ok(`${clips.length} clips${mb ? `, ${mb.toFixed(1)} MB` : ""}; a sample clip plays`);
  } catch (e) {
    fail(e.message);
  }
}

const t0 = Date.now();
console.log(`VaaNi smoke test: ${base}${expectAi ? " (expecting the AI)" : ""}`);
try {
  await get("/", { method: "HEAD" });
} catch (e) {
  console.log(`\n  FAIL  cannot reach ${base} (${e.message}). Is the address right, and is the site running?`);
  process.exit(1);
}
await pages();
await tutor();
await reader();
await voice();
const secs = ((Date.now() - t0) / 1000).toFixed(1);
console.log(
  `\n${failed ? `FAILED: ${failed} problem${failed > 1 ? "s" : ""}` : "PASSED"}${warned ? `, ${warned} note${warned > 1 ? "s" : ""}` : ""} in ${secs} s`,
);
process.exit(failed ? 1 : 0);
