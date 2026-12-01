import type { MetadataRoute } from "next";

// Installable app (PWA). Shortcuts appear on a long press of the home-screen
// icon, so TalkBack users can jump straight to revision or the lab.
export default function manifest(): MetadataRoute.Manifest {
  return {
    name: "VaaNi — Voice Learning Companion",
    short_name: "VaaNi",
    description: "A voice-first tutor for mathematics, science and AI, for visually impaired students. Works offline once opened.",
    lang: "en-IN",
    start_url: "/",
    scope: "/",
    display: "standalone",
    orientation: "any",
    background_color: "#090d2a",
    theme_color: "#090d2a",
    categories: ["education"],
    icons: [
      { src: "/icons/icon-192.png", sizes: "192x192", type: "image/png", purpose: "any" },
      { src: "/icons/icon-512.png", sizes: "512x512", type: "image/png", purpose: "any" },
      { src: "/icons/maskable-512.png", sizes: "512x512", type: "image/png", purpose: "maskable" },
    ],
    shortcuts: [
      { name: "Continue learning", short_name: "Continue", url: "/?continue=1" },
      { name: "Daily revision", short_name: "Revise", url: "/revise" },
      { name: "Audio Maths Lab", short_name: "Lab", url: "/lab" },
    ],
  };
}
