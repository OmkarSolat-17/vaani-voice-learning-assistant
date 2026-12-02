// Tactile graphs: a clean, high-contrast SVG of the current audio graph, sized
// for A4 swell (microcapsule) paper or a graphics embosser (pure, testable).
//
// Following common tactile-graphics guidance: no colour, no shading, no dense
// grid; thick axes; tick marks at whole numbers; the first line solid, the
// second dashed (different by touch); a large dot where lines meet or cross an
// axis; print labels for a sighted helper and braille labels for the student.

import { evalPoly } from "@/lib/math/expr";
import { uebGrade1 } from "@/lib/braille/braille";
import { meetPoints, rootWords, yRange, type GraphState } from "./graph";

const esc = (s: string) => s.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;");

export function tactileSvg(s: GraphState, title = "VaaNi graph"): string {
  const W = 190; // mm, fits A4 with margins
  const H = 190;
  const M = 18;
  const { min: yMin0, max: yMax0 } = yRange(s);
  // keep the y window modest so slopes stay readable by touch
  const yMin = Math.max(yMin0, -20);
  const yMax = Math.min(yMax0, 20);
  const X = (x: number) => M + ((x - s.xMin) / (s.xMax - s.xMin)) * (W - 2 * M);
  const Y = (y: number) => H - M - ((y - yMin) / (yMax - yMin)) * (H - 2 * M);
  const parts: string[] = [];
  const x0 = X(Math.min(Math.max(0, s.xMin), s.xMax));
  const y0 = Y(Math.min(Math.max(0, yMin), yMax));
  // axes
  parts.push(`<line x1="${M}" y1="${y0}" x2="${W - M}" y2="${y0}" stroke="#000" stroke-width="1.6"/>`);
  parts.push(`<line x1="${x0}" y1="${M}" x2="${x0}" y2="${H - M}" stroke="#000" stroke-width="1.6"/>`);
  // ticks every whole number (every 2 or 5 when the range is wide)
  const step = (n: number) => (n <= 24 ? 1 : n <= 50 ? 2 : 5);
  const xs = step(s.xMax - s.xMin);
  for (let x = Math.ceil(s.xMin / xs) * xs; x <= s.xMax; x += xs)
    if (x !== 0) parts.push(`<line x1="${X(x)}" y1="${y0 - 2.5}" x2="${X(x)}" y2="${y0 + 2.5}" stroke="#000" stroke-width="1"/>`);
  const ys = step(yMax - yMin);
  for (let y = Math.ceil(yMin / ys) * ys; y <= yMax; y += ys)
    if (y !== 0) parts.push(`<line x1="${x0 - 2.5}" y1="${Y(y)}" x2="${x0 + 2.5}" y2="${Y(y)}" stroke="#000" stroke-width="1"/>`);
  // axis labels: print and braille
  parts.push(`<text x="${W - M + 2}" y="${y0 + 1.5}" font-size="6" font-family="sans-serif">x</text>`);
  parts.push(`<text x="${x0 + 2}" y="${M - 3}" font-size="6" font-family="sans-serif">y</text>`);
  parts.push(`<text x="${W - M + 2}" y="${y0 + 8}" font-size="7">${uebGrade1("x")}</text>`);
  parts.push(`<text x="${x0 + 8}" y="${M - 3}" font-size="7">${uebGrade1("y")}</text>`);
  // the plots
  s.plots.forEach((p, i) => {
    const pts: string[] = [];
    const N = 200;
    for (let k = 0; k <= N; k++) {
      const x = s.xMin + ((s.xMax - s.xMin) * k) / N;
      const y = evalPoly(p.poly, x);
      if (y < yMin - 1 || y > yMax + 1) {
        if (pts.length) pts.push("M");
        continue;
      }
      pts.push(`${X(x).toFixed(2)},${Y(Math.min(yMax, Math.max(yMin, y))).toFixed(2)}`);
    }
    const d = pts
      .join(" ")
      .split("M")
      .map((seg) => seg.trim())
      .filter((seg) => seg.includes(","))
      .map((seg) => `M${seg.split(" ").join(" L")}`)
      .join(" ");
    parts.push(`<path d="${d}" fill="none" stroke="#000" stroke-width="1.2"${i === 1 ? ' stroke-dasharray="4 3"' : ""}/>`);
    // dots where it crosses the x axis
    for (const x of rootWords(p.poly).xs) if (x >= s.xMin && x <= s.xMax) parts.push(`<circle cx="${X(x)}" cy="${y0}" r="2" fill="#000"/>`);
  });
  if (s.plots.length === 2) {
    for (const x of meetPoints(s.plots[0].poly, s.plots[1].poly).xs) {
      const y = evalPoly(s.plots[0].poly, x);
      if (x >= s.xMin && x <= s.xMax && y >= yMin && y <= yMax) parts.push(`<circle cx="${X(x)}" cy="${Y(y)}" r="3" fill="#000"/>`);
    }
  }
  // key, outside the plot area
  const key = s.plots.map((p, i) => `${i === 0 ? "Solid" : "Dashed"}: ${p.label}`).join(". ");
  const keyText = esc(`${title}. ${key || "No line plotted"}. x from ${s.xMin} to ${s.xMax}.`);
  return [
    `<?xml version="1.0" encoding="UTF-8"?>`,
    `<svg xmlns="http://www.w3.org/2000/svg" width="${W}mm" height="${H + 22}mm" viewBox="0 0 ${W} ${H + 22}" role="img" aria-label="${keyText}">`,
    `<title>${keyText}</title>`,
    `<rect x="0" y="0" width="${W}" height="${H + 22}" fill="#fff"/>`,
    ...parts,
    `<text x="${M}" y="${H + 6}" font-size="5" font-family="sans-serif">${keyText}</text>`,
    `<text x="${M}" y="${H + 16}" font-size="7">${esc(uebGrade1(key.replace(/\^2/g, " squared").replace(/\^3/g, " cubed")).slice(0, 60))}</text>`,
    `</svg>`,
  ].join("\n");
}
