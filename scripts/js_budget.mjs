// JavaScript budget for low-end phones (~₹8,000 Android, slow 3G).
// Sums the gzipped size of every script each page loads and fails when a page
// goes over the budget. Usage: start the app, then `npm run budget [base_url]`.
import { gzipSync } from "node:zlib";

const BASE = process.argv[2] ?? "http://localhost:3000";
const BUDGET_KB = Number(process.env.JS_BUDGET_KB ?? 260);
const PAGES = ["/", "/learn/math-percentages", "/learn/sci-forces", "/learn/ai-nlp", "/lab", "/progress", "/revise", "/settings", "/phone", "/exam", "/teacher", "/author", "/pilot", "/read", "/guide", "/privacy", "/learn/math-linear-two-variables", "/demo", "/teachers"];

const cache = new Map();
async function gzSize(path) {
  if (!cache.has(path)) {
    const buf = Buffer.from(await (await fetch(BASE + path)).arrayBuffer());
    cache.set(path, { raw: buf.length, gz: gzipSync(buf, { level: 9 }).length });
  }
  return cache.get(path);
}

let failed = false;
const rows = [];
for (const page of PAGES) {
  const res = await fetch(BASE + page);
  if (res.status === 404) continue;
  const html = await res.text();
  const scripts = [...new Set([...html.matchAll(/(?:src|href)="(\/_next\/static\/[^"]+\.js)"/g)].map((m) => m[1]))];
  let raw = 0;
  let gz = 0;
  for (const s of scripts) {
    const z = await gzSize(s);
    raw += z.raw;
    gz += z.gz;
  }
  const htmlGz = gzipSync(Buffer.from(html)).length;
  const over = gz / 1024 > BUDGET_KB;
  failed ||= over;
  rows.push({ page, scripts: scripts.length, "JS KB (gzip)": (gz / 1024).toFixed(1), "JS KB (raw)": (raw / 1024).toFixed(0), "HTML KB (gzip)": (htmlGz / 1024).toFixed(1), ok: over ? "OVER" : "ok" });
}
console.table(rows);
console.log(`Budget: ${BUDGET_KB} KB of gzipped JavaScript per page.`);
if (failed) {
  console.error("JS BUDGET EXCEEDED");
  process.exit(1);
}
console.log("JS BUDGET OK");
