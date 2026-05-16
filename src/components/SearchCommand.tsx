import { useEffect, useState } from "react";
import { Command } from "cmdk";
import { useNavigate } from "@tanstack/react-router";
import { useServerFn } from "@tanstack/react-start";
import { Search, MapPin, Loader2 } from "lucide-react";
import { searchLocations, type GeocodeResult } from "@/lib/weather.functions";

export function SearchCommand({ open, setOpen }: { open: boolean; setOpen: (b: boolean) => void }) {
  const [q, setQ] = useState("");
  const [results, setResults] = useState<GeocodeResult[]>([]);
  const [loading, setLoading] = useState(false);
  const search = useServerFn(searchLocations);
  const navigate = useNavigate();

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
      } finally {
        setLoading(false);
      }
    }, 220);
    return () => clearTimeout(t);
  }, [q, search]);

  const select = (r: GeocodeResult) => {
    setOpen(false);
    setQ("");
    navigate({
      to: "/explore",
      search: { lat: r.latitude, lon: r.longitude, name: `${r.name}${r.country ? ", " + r.country : ""}` },
    });
  };

  if (!open) return null;
  return (
    <div
      className="fixed inset-0 z-50 flex items-start justify-center bg-background/70 backdrop-blur-sm pt-[15vh] px-4 animate-in fade-in"
      onClick={() => setOpen(false)}
    >
      <div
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
              className="flex-1 bg-transparent outline-none text-base placeholder:text-muted-foreground"
            />
            {loading && <Loader2 className="w-4 h-4 animate-spin text-muted-foreground" />}
            <kbd className="hidden md:inline text-[10px] px-1.5 py-0.5 rounded border border-white/15 text-muted-foreground">ESC</kbd>
          </div>
          <Command.List className="max-h-[50vh] overflow-y-auto p-2">
            {!q && <Command.Empty className="px-3 py-6 text-sm text-muted-foreground">Try Tokyo, Reykjavík, or your hometown…</Command.Empty>}
            {q && !loading && results.length === 0 && (
              <Command.Empty className="px-3 py-6 text-sm text-muted-foreground">No matches.</Command.Empty>
            )}
            {results.map((r) => (
              <Command.Item
                key={r.id}
                value={`${r.id}`}
                onSelect={() => select(r)}
                className="flex items-center gap-3 px-3 py-2.5 rounded-lg cursor-pointer aria-selected:bg-white/10"
              >
                <MapPin className="w-4 h-4 text-primary" />
                <div className="flex-1 min-w-0">
                  <div className="text-sm font-medium truncate">{r.name}{r.admin1 ? `, ${r.admin1}` : ""}</div>
                  <div className="text-xs text-muted-foreground truncate">{r.country}</div>
                </div>
                <div className="text-[10px] text-muted-foreground">{r.latitude.toFixed(2)}, {r.longitude.toFixed(2)}</div>
              </Command.Item>
            ))}
          </Command.List>
        </Command>
      </div>
    </div>
  );
}
