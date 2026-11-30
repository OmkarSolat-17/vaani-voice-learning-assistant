import type { Metadata } from "next";
import "./globals.css";
import { AnnouncerProvider } from "@/components/AccessibleUI/Announcer";

export const metadata: Metadata = {
  title: "VaaNi — Voice Learning Companion",
  description: "A voice-first AI learning companion for visually impaired students.",
};

export default function RootLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <html lang="en">
      <body className="min-h-screen bg-slate-50 text-slate-900">
        <a
          href="#main"
          className="sr-only focus:not-sr-only focus:absolute focus:left-2 focus:top-2 focus:z-50 focus:rounded focus:bg-white focus:px-3 focus:py-2 focus:shadow"
        >
          Skip to main content
        </a>
        <AnnouncerProvider>
          <main id="main" className="mx-auto max-w-3xl px-4 py-8">
            {children}
          </main>
        </AnnouncerProvider>
      </body>
    </html>
  );
}
