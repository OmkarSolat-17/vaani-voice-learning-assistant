"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";

const NAV = [
  { href: "/", label: "Learn" },
  { href: "/revise", label: "Revise" },
  { href: "/exam", label: "Exam" },
  { href: "/lab", label: "Maths Lab" },
  { href: "/progress", label: "Progress" },
  { href: "/settings", label: "Settings" },
];

export function SiteHeader() {
  const pathname = usePathname();
  const isCurrent = (href: string) => (href === "/" ? pathname === "/" || pathname.startsWith("/learn") : pathname.startsWith(href));
  return (
    <header className="border-b border-line bg-surface">
      <div className="mx-auto flex max-w-4xl flex-wrap items-center justify-between gap-3 px-4 py-3">
        <Link href="/" className="flex items-center gap-2 text-xl font-bold text-ink no-underline">
          <svg aria-hidden="true" width="28" height="28" viewBox="0 0 32 32">
            <circle cx="16" cy="16" r="15" fill="var(--accent)" />
            <path d="M9 12v8M13 9v14M17 11v10M21 13v6M25 15v2" stroke="var(--accent-ink)" strokeWidth="2.2" strokeLinecap="round" />
          </svg>
          <span>VaaNi</span>
          <span className="sr-only"> — home</span>
        </Link>
        <nav aria-label="Main">
          <ul className="flex flex-wrap gap-1">
            {NAV.map((n) => (
              <li key={n.href}>
                <Link
                  href={n.href}
                  aria-current={isCurrent(n.href) ? "page" : undefined}
                  className={`inline-flex min-h-11 items-center rounded-lg px-3 font-semibold ${
                    isCurrent(n.href) ? "bg-accent-soft text-ink underline underline-offset-4" : "text-muted hover:text-ink"
                  }`}
                >
                  {n.label}
                </Link>
              </li>
            ))}
          </ul>
        </nav>
      </div>
    </header>
  );
}
