import type { Metadata, Viewport } from "next";
import Script from "next/script";
import "./globals.css";
import { AnnouncerProvider } from "@/components/AccessibleUI/Announcer";
import { SiteHeader } from "@/components/Layout/SiteHeader";
import { SETTINGS_STORAGE_KEY } from "@/lib/settings/settings";
import { PRIVACY_SHORT } from "@/lib/privacy/notice";
import { PageVoice } from "@/components/VoiceNav/PageVoice";
import { RouteFocus } from "@/components/AccessibleUI/RouteFocus";
import { OfflineSupport } from "@/components/Offline/OfflineSupport";
import { listLessons } from "@/lib/lessons/loader";
import { toLessonMeta } from "@/lib/learning/recommend";

export const metadata: Metadata = {
  title: "VaaNi — Voice Learning Companion",
  description:
    "A voice-first, screen-reader-friendly tutor for mathematics, science and AI, for visually impaired students in Classes 8–10.",
  applicationName: "VaaNi",
  appleWebApp: { capable: true, title: "VaaNi", statusBarStyle: "default" },
  icons: { icon: "/favicon.ico", apple: "/icons/apple-touch-icon.png" },
};

// manifest.webmanifest comes from app/manifest.ts; iOS needs its own icon.
export const viewport: Viewport = {
  themeColor: "#090d2a",
};

// Applies the saved theme and text size before first paint (no flash of the
// wrong theme for low-vision users who rely on high contrast).
const themeBootstrap = `try{var s=JSON.parse(localStorage.getItem(${JSON.stringify(
  SETTINGS_STORAGE_KEY,
)})||"{}");var d=document.documentElement;d.dataset.theme=["light","dark","contrast"].indexOf(s.theme)>=0?s.theme:"dark";d.dataset.textSize=["normal","large","xlarge"].indexOf(s.textSize)>=0?s.textSize:"normal";}catch(e){}`;

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en-IN" data-theme="dark" data-text-size="normal" suppressHydrationWarning>
      <body className="min-h-screen bg-bg text-ink">
        <Script id="vaani-theme" strategy="beforeInteractive">
          {themeBootstrap}
        </Script>
        <a
          href="#main"
          className="sr-only focus:not-sr-only focus:absolute focus:left-2 focus:top-2 focus:z-50 focus:rounded focus:bg-surface focus:px-3 focus:py-2 focus:shadow"
        >
          Skip to main content
        </a>
        <AnnouncerProvider>
          <SiteHeader />
          <OfflineSupport />
          <PageVoice catalog={listLessons().map(toLessonMeta)} />
          <RouteFocus />
          <main id="main" tabIndex={-1} className="mx-auto max-w-4xl px-4 py-10">
            <noscript>
              <p className="card mb-6 border-warn bg-warn-soft">
                VaaNi needs JavaScript to speak, listen and keep your progress. Please turn JavaScript on, or open
                VaaNi in Chrome, Edge, Firefox or Safari.
              </p>
            </noscript>
            {children}
          </main>
          <footer className="mt-6 border-t border-line">
            <div className="mx-auto grid max-w-[76rem] gap-6 px-4 py-8 text-sm text-muted md:grid-cols-3">
              <p>
                <span className="mb-1 block font-bold text-ink">Privacy</span>
                {PRIVACY_SHORT}{" "}
                <a href="/privacy" className="link">
                  Privacy and children&apos;s data
                </a>
                . All lessons are drafts: checked by the VaaNi team, teacher review pending.
              </p>
              <p>
                <span className="mb-1 block font-bold text-ink">No smartphone?</span>
                <a href="/phone" className="link">
                  Practise maths on any phone
                </a>
                .
              </p>
              <p>
                <span className="mb-1 block font-bold text-ink">For teachers and judges</span>
                <a href="/guide" className="link">
                  Try VaaNi in 3 steps
                </a>
                .{" "}
                <a href="/teacher" className="link">
                  Teacher view
                </a>{" "}
                (class revision needs, from files students share) and{" "}
                <a href="/author" className="link">
                  lesson authoring and review
                </a>
                . Researchers:{" "}
                <a href="/pilot" className="link">
                  pilot study tools
                </a>
                .
              </p>
            </div>
          </footer>
        </AnnouncerProvider>
      </body>
    </html>
  );
}
