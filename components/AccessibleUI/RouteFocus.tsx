"use client";

import { useEffect, useRef } from "react";
import { usePathname } from "next/navigation";

// After a client-side navigation, move focus to the new page's main heading so
// screen readers announce where the student is (instead of leaving focus on
// a link that no longer exists). The first page load is left alone.
export function RouteFocus() {
  const pathname = usePathname();
  const first = useRef(true);
  useEffect(() => {
    if (first.current) {
      first.current = false;
      return;
    }
    // Wait a frame so the new page has rendered.
    const id = requestAnimationFrame(() => {
      const h1 = document.querySelector<HTMLElement>("main h1");
      const target = h1 ?? document.getElementById("main");
      if (!target) return;
      if (!target.hasAttribute("tabindex")) target.setAttribute("tabindex", "-1");
      target.focus({ preventScroll: false });
    });
    return () => cancelAnimationFrame(id);
  }, [pathname]);
  return null;
}
