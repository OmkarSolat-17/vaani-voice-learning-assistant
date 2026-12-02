"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";

// Five items for students. Revision and exam practice open from Learn (and by
// voice); the tools for adults are gathered under For teachers.
const NAV = [
  { href: "/", label: "Learn" },
  { href: "/lab", label: "Maths Lab" },
  { href: "/read", label: "Read a page" },
  { href: "/progress", label: "Progress" },
  { href: "/settings", label: "Settings" },
  { href: "/teachers", label: "For teachers", adults: true },
];

const LEARN = ["/learn", "/revise", "/exam"];
const ADULTS = ["/teachers", "/teacher", "/author", "/pilot", "/guide", "/phone"];

export function SiteHeader() {
  const pathname = usePathname();
  const isCurrent = (href: string) =>
    href === "/"
      ? pathname === "/" || LEARN.some((p) => pathname.startsWith(p))
      : href === "/teachers"
        ? ADULTS.some((p) => pathname === p || pathname.startsWith(`${p}/`))
        : pathname.startsWith(href);
  return (
    <header className="sticky top-0 z-40 border-b border-line bg-bg/85 backdrop-blur-md">
      <div className="mx-auto flex max-w-[76rem] flex-wrap items-center justify-between gap-3 px-4 py-3">
        <Link href="/" className="flex items-center gap-2.5 text-2xl font-bold tracking-tight text-ink no-underline">
          <VaaniMark />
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
                  className={`relative inline-flex min-h-11 items-center rounded-full px-3.5 font-semibold transition-colors ${
                    n.adults ? "lg:ml-3 lg:border lg:border-line " : ""
                  }${
                    isCurrent(n.href)
                      ? "text-accent after:absolute after:inset-x-3 after:-bottom-0.5 after:h-[3px] after:rounded-full after:bg-accent"
                      : "text-muted hover:bg-surface-2 hover:text-ink"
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

/** The VaaNi sound-wave mark: saffron to teal bars. */
export function VaaniMark({ size = 30 }: { size?: number }) {
  const bars = [8, 16, 24, 14, 20, 10];
  return (
    <svg aria-hidden="true" width={size} height={size} viewBox="0 0 32 32">
      <defs>
        <linearGradient id="vaani-mark" x1="0" y1="0" x2="1" y2="0">
          <stop offset="0" stopColor="var(--saffron)" />
          <stop offset="1" stopColor="var(--accent)" />
        </linearGradient>
      </defs>
      {bars.map((h, i) => (
        <rect key={i} x={3 + i * 4.6} y={16 - h / 2} width="2.6" height={h} rx="1.3" fill="url(#vaani-mark)" />
      ))}
    </svg>
  );
}
