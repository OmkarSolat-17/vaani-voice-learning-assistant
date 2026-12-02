// The certificate as a small accessible HTML file. Separate from rewards.ts so
// lesson pages load it only when a certificate is saved.

import { certificateText, type CertLang, type LessonDone } from "./rewards";

const esc = (s: string) => s.replace(/[&<>"]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" })[c]!);

/** A small, accessible HTML file: real headings, large text, high contrast, prints on one page. */
export function certificateHtml(l: LessonDone, name: string, lang: CertLang = "en"): string {
  const { title, body } = certificateText(l, name, lang);
  const htmlLang = { en: "en-IN", hi: "hi-IN", gu: "gu-IN" }[lang];
  return `<!doctype html>
<html lang="${htmlLang}"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1">
<title>${esc(title)} — ${esc(l.topic)}</title>
<style>body{font-family:system-ui,sans-serif;background:#fff;color:#111;margin:0;padding:2rem;line-height:1.6}
main{max-width:42rem;margin:auto;border:6px double #1a237e;border-radius:1rem;padding:2rem;text-align:center}
h1{font-size:2rem;margin:0 0 1rem}p{font-size:1.4rem}.small{font-size:1rem;color:#333}</style></head>
<body><main><h1>${esc(title)}</h1><p>${esc(body)}</p>
<p class="small">VaaNi, a voice-first learning companion. Lessons are drafts checked by the VaaNi team; a teacher has not reviewed them yet. This certificate is for encouragement and is not an official qualification.</p>
</main></body></html>
`;
}
