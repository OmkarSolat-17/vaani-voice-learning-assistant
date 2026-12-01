import { OFFLINE_VERSION, offlinePages } from "@/lib/offline/pages";

// Read by public/sw.js: which pages to save for offline use, and the version.
export function GET() {
  return Response.json(
    { version: OFFLINE_VERSION, pages: offlinePages() },
    { headers: { "Cache-Control": "no-cache" } },
  );
}
