import { useEffect, useState, type Dispatch, type SetStateAction } from "react";
import { Command } from "cmdk";
import { useNavigate } from "@tanstack/react-router";
import { useServerFn } from "@tanstack/react-start";
import { toast } from "sonner";
import { Search, MapPin, Loader2, Star, Clock, X } from "lucide-react";
import { searchLocations, type GeocodeResult } from "@/lib/weather.functions";
import { useSavedLocations, type SavedLocation } from "@/lib/saved-locations";

export function SearchCommand({
  open,
  setOpen,
}: {
  open: boolean;
  setOpen: Dispatch<SetStateAction<boolean>>;
}) {
  const [q, setQ] = useState("");
  const [results, setResults] = useState<GeocodeResult[]>([]);
  const [loading, setLoading] = useState(false);
  const search = useServerFn(searchLocations);
  const navigate = useNavigate();
  const { favorites, recents, isFavorite, toggleFavorite, clearRecents } = useSavedLocations();

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if ((e.metaKey || e.ctrlKey) && e.key === "k") {
        e.preventDefault();
        setOpen((prev) => !prev);
      }
      if (e.key === "Escape") setOpen(false);
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [setOpen]);

  useEffect(() => {
    if (!open) {
      setQ("");
      setResults([]);
    }
  }, [open]);

  useEffect(() => {
    if (!q.trim()) {
      setResults([]);
      return;
    }
    setLoading(true);
    const t = setTimeout(async () => {
      try {
        const r = await search({ data: { q } });
        setResults(r.results);
        if (r.error) toast.error(r.error);
      } catch {
        toast.error("Search is unavailable right now. Please try again.");
      } finally {
        setLoading(false);
      }
    }, 220);
    return () => clearTimeout(t);
  }, [q, search]);

  const go = (loc: SavedLocation) => {
    setOpen(false);
    setQ("");
    navigate({ to: "/explore", search: { lat: loc.lat, lon: loc.lon, name: loc.name } });
  };

  const selectResult = (r: GeocodeResult) =>
    go({
      lat: r.latitude,
      lon: r.longitude,
      name: `${r.name}${r.country ? ", " + r.country : ""}`,
    });

  if (!open) return null;

  const showSaved = !q && (favorites.length > 0 || recents.length > 0);

  return (
    <div
      className="fixed inset-0 z-50 flex items-start justify-center bg-background/70 backdrop-blur-sm pt-[15vh] px-4 animate-in fade-in"
      onClick={() => setOpen(false)}
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-label="Search places"
        className="w-full max-w-xl glass rounded-2xl shadow-card overflow-hidden"
        onClick={(e) => e.stopPropagation()}
      >
        <Command shouldFilter={false} className="bg-transparent">
          <div className="flex items-center gap-3 px-4 py-3 border-b border-white/10">
            <Search className="w-4 h-4 text-muted-foreground" />
            <Command.Input
              autoFocus
              value={q}
              onValueChange={setQ}
              placeholder="Search any city, town or coastline…"
              aria-label="Search any city, town or coastline"
              className="flex-1 bg-transparent outline-none text-base placeholder:text-muted-foreground"
            />
            {loading && <Loader2 className="w-4 h-4 animate-spin text-muted-foreground" />}
            <kbd className="hidden md:inline text-[10px] px-1.5 py-0.5 rounded border border-white/15 text-muted-foreground">
              ESC
            </kbd>
          </div>
          <Command.List className="max-h-[50vh] overflow-y-auto p-2">
            {!q && !showSaved && (
              <Command.Empty className="px-3 py-6 text-sm text-muted-foreground">
                Try Tokyo, Reykjavík, or your hometown…
              </Command.Empty>
            )}
            {q && !loading && results.length === 0 && (
              <Command.Empty className="px-3 py-6 text-sm text-muted-foreground">
                No matches.
              </Command.Empty>
            )}

            {showSaved && favorites.length > 0 && (
              <Command.Group
                heading={
                  <span className="px-2 text-[10px] uppercase tracking-wider text-muted-foreground">
                    Saved
                  </span>
                }
              >
                {favorites.map((loc) => (
                  <SavedRow
                    key={`fav-${loc.lat},${loc.lon}`}
                    value={`fav-${loc.lat},${loc.lon}`}
                    icon={<Star className="w-4 h-4 text-primary fill-primary" />}
                    title={loc.name}
                    onSelect={() => go(loc)}
                    onRemove={() => toggleFavorite(loc)}
                    removeLabel="Remove from saved"
                  />
                ))}
              </Command.Group>
            )}

            {showSaved && recents.length > 0 && (
              <Command.Group
                heading={
                  <div className="flex items-center justify-between px-2">
                    <span className="text-[10px] uppercase tracking-wider text-muted-foreground">
                      Recent
                    </span>
                    <button
                      type="button"
                      onClick={clearRecents}
                      className="text-[10px] text-muted-foreground hover:text-foreground transition-colors"
                    >
                      Clear
                    </button>
                  </div>
                }
              >
                {recents.map((loc) => (
                  <SavedRow
                    key={`recent-${loc.lat},${loc.lon}`}
                    value={`recent-${loc.lat},${loc.lon}`}
                    icon={<Clock className="w-4 h-4 text-muted-foreground" />}
                    title={loc.name}
                    onSelect={() => go(loc)}
                    onRemove={() => toggleFavorite(loc)}
                    removeLabel={
                      isFavorite(loc.lat, loc.lon) ? "Remove from saved" : "Save location"
                    }
                    starred={isFavorite(loc.lat, loc.lon)}
                  />
                ))}
              </Command.Group>
            )}

            {results.map((r) => {
              const name = `${r.name}${r.country ? ", " + r.country : ""}`;
              const starred = isFavorite(r.latitude, r.longitude);
              return (
                <Command.Item
                  key={r.id}
                  value={`${r.id}`}
                  onSelect={() => selectResult(r)}
                  className="flex items-center gap-3 px-3 py-2.5 rounded-lg cursor-pointer aria-selected:bg-white/10"
                >
                  <MapPin className="w-4 h-4 text-primary shrink-0" />
                  <div className="flex-1 min-w-0">
                    <div className="text-sm font-medium truncate">
                      {r.name}
                      {r.admin1 ? `, ${r.admin1}` : ""}
                    </div>
                    <div className="text-xs text-muted-foreground truncate">{r.country}</div>
                  </div>
                  <div className="hidden sm:block text-[10px] text-muted-foreground shrink-0">
                    {r.latitude.toFixed(2)}, {r.longitude.toFixed(2)}
                  </div>
                  <button
                    type="button"
                    aria-label={starred ? "Remove from saved" : "Save location"}
                    onClick={(e) => {
                      e.stopPropagation();
                      toggleFavorite({ lat: r.latitude, lon: r.longitude, name });
                    }}
                    className="shrink-0 p-1.5 rounded-md text-muted-foreground hover:text-primary hover:bg-white/10 transition-colors"
                  >
                    <Star className={`w-4 h-4 ${starred ? "fill-primary text-primary" : ""}`} />
                  </button>
                </Command.Item>
              );
            })}
          </Command.List>
        </Command>
      </div>
    </div>
  );
}

function SavedRow({
  value,
  icon,
  title,
  onSelect,
  onRemove,
  removeLabel,
  starred = true,
}: {
  value: string;
  icon: React.ReactNode;
  title: string;
  onSelect: () => void;
  onRemove: () => void;
  removeLabel: string;
  starred?: boolean;
}) {
  return (
    <Command.Item
      value={value}
      onSelect={onSelect}
      className="flex items-center gap-3 px-3 py-2.5 rounded-lg cursor-pointer aria-selected:bg-white/10"
    >
      <span className="shrink-0">{icon}</span>
      <div className="flex-1 min-w-0 text-sm font-medium truncate">{title}</div>
      <button
        type="button"
        aria-label={removeLabel}
        onClick={(e) => {
          e.stopPropagation();
          onRemove();
        }}
        className="shrink-0 p-1.5 rounded-md text-muted-foreground hover:text-primary hover:bg-white/10 transition-colors"
      >
        {starred ? <X className="w-4 h-4" /> : <Star className="w-4 h-4" />}
      </button>
    </Command.Item>
  );
}
