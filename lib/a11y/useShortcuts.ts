"use client";

import { useEffect, useRef } from "react";
import { resolveShortcut, type ShortcutAction } from "./shortcuts";

/** Global keyboard shortcuts while `enabled`. Handlers may change every render. */
export function useShortcuts(enabled: boolean, handlers: Partial<Record<ShortcutAction, () => void>>) {
  const ref = useRef(handlers);
  useEffect(() => {
    ref.current = handlers;
  });

  useEffect(() => {
    if (!enabled) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.repeat || e.defaultPrevented) return;
      const target = e.target as HTMLElement | null;
      const action = resolveShortcut({
        key: e.key,
        ctrlKey: e.ctrlKey,
        altKey: e.altKey,
        metaKey: e.metaKey,
        targetTag: target?.tagName,
        targetEditable: target?.isContentEditable,
      });
      const fn = action ? ref.current[action] : undefined;
      if (fn) {
        e.preventDefault();
        fn();
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [enabled]);
}
