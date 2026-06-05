import { useCallback, useEffect, useRef, useState } from "react";

/**
 * SSR-safe persistent state. Renders `initial` on the server and during the
 * first client paint (so hydration always matches), then loads the stored
 * value in an effect. Writes back on change and syncs across tabs via the
 * native `storage` event.
 *
 * The third tuple element, `hydrated`, flips to `true` once the stored value
 * has been read — use it to defer rendering anything that depends on persisted
 * data until it is actually available.
 */
export function useLocalStorage<T>(key: string, initial: T) {
  const [value, setValue] = useState<T>(initial);
  const [hydrated, setHydrated] = useState(false);
  // Keep the freshest value in a ref so the storage listener never goes stale.
  const valueRef = useRef(value);
  valueRef.current = value;

  useEffect(() => {
    try {
      const raw = window.localStorage.getItem(key);
      if (raw != null) setValue(JSON.parse(raw) as T);
    } catch {
      /* corrupt or unavailable storage — fall back to initial */
    }
    setHydrated(true);
  }, [key]);

  useEffect(() => {
    if (!hydrated) return;
    try {
      window.localStorage.setItem(key, JSON.stringify(value));
    } catch {
      /* quota or private-mode — silently ignore */
    }
  }, [key, value, hydrated]);

  useEffect(() => {
    const onStorage = (e: StorageEvent) => {
      if (e.key !== key || e.newValue == null) return;
      try {
        const next = JSON.parse(e.newValue) as T;
        if (JSON.stringify(next) !== JSON.stringify(valueRef.current)) setValue(next);
      } catch {
        /* ignore malformed cross-tab payload */
      }
    };
    window.addEventListener("storage", onStorage);
    return () => window.removeEventListener("storage", onStorage);
  }, [key]);

  const update = useCallback((next: T | ((prev: T) => T)) => setValue(next), []);

  return [value, update, hydrated] as const;
}
