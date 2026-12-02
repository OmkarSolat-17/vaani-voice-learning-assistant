/* VaaNi service worker: makes the whole app work with no internet.
 *
 * - Pages: network first (4 s timeout for slow "2G" connections), then the
 *   saved copy. Saved on request ("precache" message), never silently on a
 *   data-saver connection — the page decides.
 * - Build files (/_next/static, hashed names): saved copy first, they never change.
 * - /api (the AI tutor): never cached; the app answers from the lesson offline.
 * - Next.js router data (RSC): network only. When it fails, Next.js falls back
 *   to a normal page load, which is served from the saved pages.
 * - Recorded voice clips (/audio/voice, made before deploying): saved copy first
 *   (names change when a clip is re-recorded), saved with "save for offline".
 * No recordings of the student, progress or personal data pass through this cache.
 */
const PAGES = "vaani-pages-";
const STATIC = "vaani-static-";
const TIMEOUT_MS = 4000;
let version = null;

self.addEventListener("install", () => self.skipWaiting());
self.addEventListener("activate", (e) => e.waitUntil(self.clients.claim()));

async function currentVersion() {
  if (version) return version;
  const keys = await caches.keys();
  const k = keys.find((x) => x.startsWith(PAGES));
  version = k ? k.slice(PAGES.length) : null;
  return version;
}

function assetsIn(html) {
  const out = new Set();
  const re = /(?:src|href)="(\/_next\/static\/[^"]+)"/g;
  let m;
  while ((m = re.exec(html))) out.add(m[1].replace(/&amp;/g, "&"));
  return [...out];
}

function lazyChunksIn(js) {
  const out = new Set();
  const re = /static\/chunks\/[\w.~-]+\.js/g;
  let m;
  while ((m = re.exec(js))) out.add("/_next/" + m[0]);
  return [...out];
}

async function precache(client) {
  const manifest = await (await fetch("/offline-manifest.json", { cache: "no-store" })).json();
  const v = String(manifest.version);
  const pages = await caches.open(PAGES + v);
  const statics = await caches.open(STATIC + v);
  let saved = 0;
  const assets = new Set(["/manifest.webmanifest", "/icons/icon-192.png", "/icons/icon-512.png", "/favicon.ico"]);
  for (const url of manifest.pages) {
    try {
      const res = await fetch(url, { cache: "no-store" });
      if (!res.ok) {
        await res.text().catch(() => "");
        continue;
      }
      const html = await res.clone().text();
      await pages.put(url, res);
      assetsIn(html).forEach((a) => assets.add(a));
      saved++;
      client?.postMessage({ type: "precache-progress", saved, total: manifest.pages.length });
    } catch {
      /* offline part-way: keep what we have */
    }
  }
  // The natural recorded voice, if this site has one (see docs/VOICE.md).
  try {
    const vr = await fetch("/audio/voice/manifest.json", { cache: "no-store" });
    if (vr.ok) {
      await statics.put("/audio/voice/manifest.json", vr.clone());
      const vm = await vr.json();
      for (const c of Object.values(vm.clips || {})) if (c && c.f) assets.add("/audio/voice/" + c.f);
    } else {
      await vr.text(); // finish the reply so the request does not stay open
    }
  } catch {
    /* no recorded voice: the browser voice is used */
  }
  // A Set grows while it is being looped over, so chunks named inside a
  // JavaScript file (parts loaded later: offline tutor, braille notes, graph
  // player, certificate, recorded voice) are saved too.
  for (const a of assets) {
    let res = await caches.match(a);
    if (!res) {
      try {
        res = await fetch(a);
      } catch {
        continue;
      }
      if (!res.ok) {
        await res.text().catch(() => "");
        continue;
      }
    }
    if (a.endsWith(".js")) lazyChunksIn(await res.clone().text()).forEach((c) => assets.add(c));
    await statics.put(a, res);
  }
  version = v;
  // Remove pages and files from older builds.
  for (const k of await caches.keys()) {
    if ((k.startsWith(PAGES) || k.startsWith(STATIC)) && !k.endsWith(v)) await caches.delete(k);
  }
  client?.postMessage({ type: "precache-done", saved, total: manifest.pages.length, version: v });
}

self.addEventListener("message", (e) => {
  if (e.data && e.data.type === "precache") e.waitUntil(precache(e.source));
});

function withTimeout(p, ms) {
  return new Promise((resolve, reject) => {
    const t = setTimeout(() => reject(new Error("timeout")), ms);
    p.then((r) => (clearTimeout(t), resolve(r)), (err) => (clearTimeout(t), reject(err)));
  });
}

const OFFLINE_HTML = `<!doctype html><html lang="en-IN"><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>Offline — VaaNi</title><body style="font:1.25rem/1.5 system-ui;max-width:40rem;margin:2rem auto;padding:0 1rem"><h1>You're offline</h1><p>This page wasn't saved on this device yet. Open VaaNi once with internet and every lesson is saved for offline use.</p><p><a href="/">Go to the home page</a></p></body></html>`;

async function page(req) {
  const url = new URL(req.url);
  const key = url.pathname;
  try {
    const res = await withTimeout(fetch(req), TIMEOUT_MS);
    if (res.ok && res.type === "basic") {
      const v = await currentVersion();
      if (v) caches.open(PAGES + v).then((c) => c.put(key, res.clone()));
    }
    return res;
  } catch {
    const hit = await caches.match(key, { ignoreSearch: true });
    return hit || new Response(OFFLINE_HTML, { headers: { "Content-Type": "text/html; charset=utf-8" } });
  }
}

async function staticFile(req) {
  const hit = await caches.match(req);
  if (hit) return hit;
  const res = await fetch(req);
  // Only whole files: audio can ask for a byte range (206), which a cache cannot hold.
  if (res.status === 200) {
    const v = (await currentVersion()) || "runtime";
    caches.open(STATIC + v).then((c) => c.put(req, res.clone()));
  }
  return res;
}

self.addEventListener("fetch", (e) => {
  const req = e.request;
  if (req.method !== "GET") return;
  const url = new URL(req.url);
  if (url.origin !== self.location.origin) return;
  if (url.pathname.startsWith("/api/") || url.pathname === "/offline-manifest.json") return;
  if (req.headers.get("RSC") || url.searchParams.has("_rsc")) return;
  if (req.mode === "navigate") return e.respondWith(page(req));
  if (url.pathname.startsWith("/_next/static/") || url.pathname.startsWith("/icons/")) return e.respondWith(staticFile(req));
  if (url.pathname === "/audio/voice/manifest.json") return e.respondWith(fetch(req).catch(() => caches.match(req, { ignoreSearch: true })));
  if (url.pathname.startsWith("/audio/voice/")) return e.respondWith(staticFile(req));
  if (url.pathname === "/manifest.webmanifest" || url.pathname === "/favicon.ico") {
    e.respondWith(fetch(req).catch(() => caches.match(req)));
  }
});
