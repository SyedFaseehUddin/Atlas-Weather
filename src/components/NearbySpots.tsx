import { useState } from "react";
import { motion } from "framer-motion";
import { useQuery } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import {
  UtensilsCrossed,
  Camera,
  TreePine,
  Loader2,
  MapPin,
  RefreshCw,
  CloudOff,
} from "lucide-react";
import { getNearbySpots, type Spot } from "@/lib/spots.functions";
import { useUnits } from "@/lib/units";

const TABS = [
  { id: "sights", label: "Sights", icon: Camera },
  { id: "food", label: "Food", icon: UtensilsCrossed },
  { id: "outdoor", label: "Outdoor", icon: TreePine },
] as const;

export function NearbySpots({ lat, lon }: { lat: number; lon: number }) {
  const [tab, setTab] = useState<(typeof TABS)[number]["id"]>("sights");
  const fetchSpots = useServerFn(getNearbySpots);
  const u = useUnits();

  const { data, isLoading, isError, isFetching, refetch } = useQuery({
    queryKey: ["spots", lat, lon, tab],
    queryFn: async () => {
      const r = await fetchSpots({ data: { lat, lon, category: tab, radius: 5000 } });
      // Only a total outage (both data sources down) is retryable. Throwing here
      // is caught by react-query — it never becomes a server 500 — so it retries
      // with backoff and recovers quietly. A genuine "no results" is not retried.
      if (r.status === "unavailable") throw new Error("Nearby search unavailable");
      return r;
    },
    staleTime: 10 * 60 * 1000,
    gcTime: 30 * 60 * 1000,
    refetchOnWindowFocus: false,
    retry: 4,
    retryDelay: (attempt) => Math.min(800 * 2 ** attempt, 5000),
  });
  const spots: Spot[] = data?.spots ?? [];

  return (
    <section className="space-y-4">
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
        <h3 className="font-display text-2xl">Nearby spots</h3>
        <div
          role="tablist"
          aria-label="Nearby spot categories"
          className="flex gap-1 p-1 glass rounded-xl self-start sm:self-auto"
        >
          {TABS.map(({ id, label, icon: Icon }) => (
            <button
              key={id}
              role="tab"
              aria-selected={tab === id}
              onClick={() => setTab(id)}
              className={`flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-sm transition-colors ${
                tab === id
                  ? "bg-white/10 text-foreground"
                  : "text-muted-foreground hover:text-foreground"
              }`}
            >
              <Icon className="w-3.5 h-3.5" />
              {label}
            </button>
          ))}
        </div>
      </div>

      {isLoading ? (
        <div className="glass rounded-2xl p-12 flex flex-col items-center justify-center gap-2 text-muted-foreground">
          <Loader2 className="w-5 h-5 animate-spin" />
          <span className="text-xs">{isFetching ? "Searching OpenStreetMap…" : "Loading…"}</span>
        </div>
      ) : isError ? (
        <div className="glass rounded-2xl p-8 flex flex-col items-center gap-3 text-center">
          <CloudOff className="w-6 h-6 text-muted-foreground" />
          <p className="text-sm text-muted-foreground">
            The nearby-places service is busy right now.
          </p>
          <button
            onClick={() => refetch()}
            disabled={isFetching}
            className="inline-flex items-center gap-2 rounded-full bg-aurora px-4 py-2 text-sm font-medium text-primary-foreground hover:scale-[1.02] transition-transform disabled:opacity-60"
          >
            <RefreshCw className={`w-3.5 h-3.5 ${isFetching ? "animate-spin" : ""}`} />
            {isFetching ? "Retrying…" : "Try again"}
          </button>
        </div>
      ) : spots.length === 0 ? (
        <div className="glass rounded-2xl p-8 text-sm text-muted-foreground text-center">
          Nothing within 5 km. Try another category or location.
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
          {spots.slice(0, 12).map((s, i) => (
            <motion.a
              key={s.id}
              href={
                s.url ??
                `https://www.openstreetmap.org/?mlat=${s.lat}&mlon=${s.lon}#map=18/${s.lat}/${s.lon}`
              }
              target="_blank"
              rel="noreferrer"
              initial={{ opacity: 0, y: 12 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ delay: i * 0.04, duration: 0.3 }}
              className="glass rounded-2xl p-4 hover:shadow-glow transition-all hover:-translate-y-0.5 group"
            >
              <div className="flex items-start justify-between gap-3">
                <div className="min-w-0">
                  <div className="font-medium truncate group-hover:text-primary transition-colors">
                    {s.name}
                  </div>
                  <div className="text-xs text-muted-foreground capitalize mt-0.5">
                    {s.subtype?.replaceAll("_", " ") || (s.source === "wikipedia" ? "Place" : "")}
                    {s.source === "wikipedia" && (
                      <span className="normal-case opacity-70"> · via Wikipedia</span>
                    )}
                  </div>
                </div>
                <div className="flex items-center gap-1 text-xs text-muted-foreground shrink-0">
                  <MapPin className="w-3 h-3" />
                  {u.dist(s.distance)}
                </div>
              </div>
              {(s.tags["addr:street"] || s.tags.cuisine || s.tags.opening_hours) && (
                <div className="mt-2 text-xs text-muted-foreground line-clamp-1">
                  {s.tags.cuisine && (
                    <span className="capitalize">{s.tags.cuisine.replaceAll(";", ", ")}</span>
                  )}
                  {s.tags["addr:street"] && <span> · {s.tags["addr:street"]}</span>}
                </div>
              )}
            </motion.a>
          ))}
        </div>
      )}
    </section>
  );
}
