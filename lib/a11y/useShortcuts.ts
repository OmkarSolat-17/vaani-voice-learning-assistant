"use client";

import { useEffect, useRef } from "react";
import { resolveShortcut, type ShortcutAction, type ShortcutScheme } from "./shortcuts";

/** Global keyboard shortcuts while `enabled`. Handlers may change every render. */
export function useShortcuts(
  enabled: boolean,
  handlers: Partial<Record<ShortcutAction, () => void>>,
  scheme: ShortcutScheme = "alt-shift",
) {
  const ref = useRef(handlers);
  useEffect(() => {
    ref.current = handlers;
  });

  useEffect(() => {
    if (!enabled) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.repeat || e.defaultPrevented) return;
      const target = e.target as HTMLElement | null;
      const action = resolveShortcut(
        {
          key: e.key,
          code: e.code,
          ctrlKey: e.ctrlKey,
          altKey: e.altKey,
          shiftKey: e.shiftKey,
          metaKey: e.metaKey,
          targetTag: target?.tagName,
          targetEditable: target?.isContentEditable,
        },
        scheme,
      );
      const fn = action ? ref.current[action] : undefined;
      if (fn) {
        e.preventDefault();
        fn();
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [enabled, scheme]);
}
