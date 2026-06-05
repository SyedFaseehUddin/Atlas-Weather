import { createContext, useCallback, useContext, useMemo } from "react";
import { useLocalStorage } from "@/hooks/use-local-storage";

export type SavedLocation = {
  name: string;
  lat: number;
  lon: number;
};

const MAX_RECENTS = 8;
const MAX_FAVORITES = 24;

// Locations within ~1km collapse to the same entry so re-opening a place from
// search doesn't create near-duplicate rows.
const keyOf = (lat: number, lon: number) => `${lat.toFixed(2)},${lon.toFixed(2)}`;

type SavedLocationsValue = {
  favorites: SavedLocation[];
  recents: SavedLocation[];
  hydrated: boolean;
  isFavorite: (lat: number, lon: number) => boolean;
  toggleFavorite: (loc: SavedLocation) => void;
  removeFavorite: (lat: number, lon: number) => void;
  addRecent: (loc: SavedLocation) => void;
  clearRecents: () => void;
};

const SavedLocationsContext = createContext<SavedLocationsValue | null>(null);

export function SavedLocationsProvider({ children }: { children: React.ReactNode }) {
  const [favorites, setFavorites, favHydrated] = useLocalStorage<SavedLocation[]>(
    "atlas:favorites",
    [],
  );
  const [recents, setRecents, recHydrated] = useLocalStorage<SavedLocation[]>("atlas:recents", []);

  const isFavorite = useCallback(
    (lat: number, lon: number) => favorites.some((f) => keyOf(f.lat, f.lon) === keyOf(lat, lon)),
    [favorites],
  );

  const toggleFavorite = useCallback(
    (loc: SavedLocation) => {
      setFavorites((prev) => {
        const k = keyOf(loc.lat, loc.lon);
        const exists = prev.some((f) => keyOf(f.lat, f.lon) === k);
        if (exists) return prev.filter((f) => keyOf(f.lat, f.lon) !== k);
        return [loc, ...prev].slice(0, MAX_FAVORITES);
      });
    },
    [setFavorites],
  );

  const removeFavorite = useCallback(
    (lat: number, lon: number) => {
      const k = keyOf(lat, lon);
      setFavorites((prev) => prev.filter((f) => keyOf(f.lat, f.lon) !== k));
    },
    [setFavorites],
  );

  const addRecent = useCallback(
    (loc: SavedLocation) => {
      const k = keyOf(loc.lat, loc.lon);
      setRecents((prev) =>
        [loc, ...prev.filter((r) => keyOf(r.lat, r.lon) !== k)].slice(0, MAX_RECENTS),
      );
    },
    [setRecents],
  );

  const clearRecents = useCallback(() => setRecents([]), [setRecents]);

  const value = useMemo<SavedLocationsValue>(
    () => ({
      favorites,
      recents,
      hydrated: favHydrated && recHydrated,
      isFavorite,
      toggleFavorite,
      removeFavorite,
      addRecent,
      clearRecents,
    }),
    [
      favorites,
      recents,
      favHydrated,
      recHydrated,
      isFavorite,
      toggleFavorite,
      removeFavorite,
      addRecent,
      clearRecents,
    ],
  );

  return <SavedLocationsContext.Provider value={value}>{children}</SavedLocationsContext.Provider>;
}

export function useSavedLocations() {
  const ctx = useContext(SavedLocationsContext);
  if (!ctx) throw new Error("useSavedLocations must be used within SavedLocationsProvider");
  return ctx;
}
