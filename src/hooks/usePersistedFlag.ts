import { useCallback, useState } from "react";

/**
 * A boolean that is remembered in this browser (localStorage), so it survives
 * refreshes and signing out. Read synchronously on first render, so there is no
 * flash of the wrong state.
 */
export function usePersistedFlag(key: string, defaultValue: boolean) {
  const [value, setValue] = useState<boolean>(() => {
    try {
      const stored = localStorage.getItem(key);
      return stored === null ? defaultValue : stored === "1";
    } catch {
      return defaultValue;
    }
  });

  const set = useCallback(
    (next: boolean) => {
      setValue(next);
      try {
        localStorage.setItem(key, next ? "1" : "0");
      } catch {
        // Storage can be unavailable (private mode, quota); the toggle still works for this visit
      }
    },
    [key]
  );

  return [value, set] as const;
}
