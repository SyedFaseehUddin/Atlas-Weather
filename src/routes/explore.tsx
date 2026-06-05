import { createFileRoute, Link, useRouter } from "@tanstack/react-router";
import { lazy, Suspense, useEffect, useState } from "react";
import { keepPreviousData, useQuery } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import { toast } from "sonner";
import { z } from "zod";
import { Globe2, Search, Loader2, Locate, Star, Share2, Github } from "lucide-react";
import { AuroraBackground } from "@/components/AuroraBackground";
import { WeatherPanel } from "@/components/WeatherPanel";
import { getWeather } from "@/lib/weather.functions";
import { useSavedLocations } from "@/lib/saved-locations";
import { useMyLocation } from "@/hooks/use-my-location";

const Globe = lazy(() => import("@/components/Globe"));
const SearchCommand = lazy(() =>
  import("@/components/SearchCommand").then((m) => ({ default: m.SearchCommand })),
);
const NearbySpots = lazy(() =>
  import("@/components/NearbySpots").then((m) => ({ default: m.NearbySpots })),
);

function formatInTz(tz: string) {
  const now = new Date();
  const date = new Intl.DateTimeFormat("en-US", {
    timeZone: tz,
    weekday: "short",
    month: "short",
    day: "numeric",
  }).format(now);
  const time = new Intl.DateTimeFormat("en-US", {
    timeZone: tz,
    hour: "2-digit",
    minute: "2-digit",
    second: "2-digit",
    hour12: false,
  }).format(now);
  return { date, time };
}

function TzClock({ tz }: { tz: string }) {
  const [{ date, time }, setState] = useState(() => formatInTz(tz));
  useEffect(() => {
    const id = setInterval(() => setState(formatInTz(tz)), 1000);
    return () => clearInterval(id);
  }, [tz]);
  return (
    <>
      <div className="text-muted-foreground font-normal text-[10px] mb-0.5">{date}</div>
      <span className="font-mono tabular-nums">{time}</span>
    </>
  );
}

function GlobeFallback() {
  return (
    <div className="absolute inset-0 grid place-items-center">
      <div className="h-[min(52vh,34rem)] aspect-square rounded-full bg-aurora opacity-80 shadow-glow animate-float" />
    </div>
  );
}

const searchSchema = z.object({
  lat: z.number().default(48.8566),
  lon: z.number().default(2.3522),
  name: z.string().default("Paris, France"),
});

export const Route = createFileRoute("/explore")({
  validateSearch: (s) => searchSchema.parse(s),
  loaderDeps: ({ search: { lat, lon } }) => ({ lat, lon }),
  loader: ({ context, deps: { lat, lon } }) => {
    context.queryClient.prefetchQuery({
      queryKey: ["weather", lat, lon],
      queryFn: () => getWeather({ data: { lat, lon } }),
      staleTime: 5 * 60 * 1000,
    });
  },
  head: ({ match }) => ({
    meta: [
      { title: `${(match.search as any).name} — Atlas` },
      {
        name: "description",
        content: `Live weather, marine and air-quality data for ${(match.search as any).name}.`,
      },
      { property: "og:title", content: `${(match.search as any).name} — Atlas` },
    ],
  }),
  component: Explore,
  errorComponent: ExploreError,
});

function ExploreError({ error }: { error: Error }) {
  const router = useRouter();
  return (
    <div className="min-h-screen flex items-center justify-center p-6">
      <div className="glass rounded-2xl p-6 max-w-md text-center space-y-4">
        <h2 className="font-display text-xl">Something went sideways</h2>
        <p className="text-sm text-muted-foreground">{error.message}</p>
        <div className="flex flex-wrap justify-center gap-2">
          <button
            onClick={() => router.invalidate()}
            className="inline-flex items-center justify-center rounded-full bg-aurora px-5 py-2 text-sm font-medium text-primary-foreground hover:scale-[1.02] transition-transform"
          >
            Try again
          </button>
          <Link
            to="/"
            className="inline-flex items-center justify-center rounded-full glass px-5 py-2 text-sm hover:bg-white/10 transition-colors"
          >
            Go home
          </Link>
        </div>
      </div>
    </div>
  );
}

function Explore() {
  const { lat, lon, name } = Route.useSearch();
  const [open, setOpen] = useState(false);
  const fetchWeather = useServerFn(getWeather);
  const locate = useMyLocation();
  const { isFavorite, toggleFavorite, addRecent } = useSavedLocations();
  const saved = isFavorite(lat, lon);

  const { data, isLoading } = useQuery({
    queryKey: ["weather", lat, lon],
    queryFn: () => fetchWeather({ data: { lat, lon } }),
    staleTime: 5 * 60 * 1000,
    gcTime: 30 * 60 * 1000,
    refetchOnWindowFocus: false,
    notifyOnChangeProps: ["data", "status", "error"],
    placeholderData: keepPreviousData,
  });

  // Record every viewed location as a recent — covers search, links and direct URLs.
  useEffect(() => {
    addRecent({ lat, lon, name });
  }, [lat, lon, name, addRecent]);

  const share = async () => {
    const url = window.location.href;
    if (typeof navigator.share === "function") {
      try {
        await navigator.share({ title: `${name} — Atlas`, url });
      } catch {
        /* user dismissed the share sheet — nothing to do */
      }
      return;
    }
    try {
      await navigator.clipboard.writeText(url);
      toast.success("Link copied to clipboard");
    } catch {
      toast.error("Couldn't copy the link.");
    }
  };

  const toggleSave = () => {
    toggleFavorite({ lat, lon, name });
    toast.success(saved ? "Removed from saved" : "Saved location");
  };

  return (
    <div className="relative h-screen overflow-hidden flex flex-col">
      <AuroraBackground />
      <Suspense fallback={null}>
        <SearchCommand open={open} setOpen={setOpen} />
      </Suspense>

      <header className="relative z-20 flex-none flex items-center justify-between px-6 md:px-10 py-5">
        <Link to="/" className="flex items-center gap-2 font-display text-lg">
          <Globe2 className="w-5 h-5 text-primary" />
          <span>Atlas</span>
        </Link>
        <div className="flex items-center gap-2">
          <button
            onClick={toggleSave}
            aria-pressed={saved}
            aria-label={saved ? "Remove from saved locations" : "Save this location"}
            title={saved ? "Saved" : "Save location"}
            className="flex items-center gap-1.5 glass rounded-full px-3 py-1.5 text-xs text-muted-foreground hover:text-foreground transition-colors"
          >
            <Star className={`w-3.5 h-3.5 ${saved ? "fill-primary text-primary" : ""}`} />
            <span className="hidden sm:inline">{saved ? "Saved" : "Save"}</span>
          </button>
          <button
            onClick={share}
            aria-label="Share this location"
            title="Share"
            className="flex items-center gap-1.5 glass rounded-full px-3 py-1.5 text-xs text-muted-foreground hover:text-foreground transition-colors"
          >
            <Share2 className="w-3.5 h-3.5" />
            <span className="hidden sm:inline">Share</span>
          </button>
          <button
            onClick={locate}
            aria-label="Use my location"
            className="flex items-center gap-1.5 glass rounded-full px-3 py-1.5 text-xs text-muted-foreground hover:text-foreground transition-colors"
            title="Use my location"
          >
            <Locate className="w-3.5 h-3.5" />
            <span className="hidden sm:inline">My location</span>
          </button>
          <button
            onClick={() => setOpen(true)}
            aria-label="Search places"
            className="flex items-center gap-2 glass rounded-full pl-4 pr-2 py-1.5 text-sm text-muted-foreground hover:text-foreground transition-colors"
          >
            <Search className="w-3.5 h-3.5" />
            <span className="hidden sm:inline">Search</span>
            <kbd className="text-[10px] px-1.5 py-0.5 rounded bg-white/10 border border-white/10">
              ⌘K
            </kbd>
          </button>
        </div>
      </header>

      {/* main is the single scroll container — no sub-panel scrollbars */}
      <main className="relative z-10 flex-1 min-h-0 overflow-y-auto lg:overflow-hidden">
        <div className="lg:h-full grid lg:grid-cols-[minmax(0,1fr)_minmax(0,520px)] lg:gap-x-6 max-w-[1600px] mx-auto w-full">
          {/* Globe column — edge-to-edge, no side padding so no visible strip artifacts */}
          <div className="h-[55vh] lg:h-full">
            <div className="relative w-full h-full overflow-hidden">
              <Suspense fallback={<GlobeFallback />}>
                <Globe location={{ lat, lon }} className="absolute inset-0" />
              </Suspense>
              <div className="absolute bottom-4 left-4 right-4 flex items-end justify-between pointer-events-none">
                <div className="glass rounded-xl px-3 py-2 text-xs">
                  <div className="text-muted-foreground">Coordinates</div>
                  <div className="font-mono">
                    {lat.toFixed(3)}°, {lon.toFixed(3)}°
                  </div>
                </div>
                {data?.data?.forecast?.timezone && (
                  <div className="glass rounded-xl px-3 py-2 text-xs text-right">
                    <div className="text-muted-foreground">Timezone</div>
                    <div>{data.data.forecast.timezone}</div>
                    <div className="text-primary font-medium mt-0.5 text-[13px]">
                      <TzClock tz={data.data.forecast.timezone} />
                    </div>
                  </div>
                )}
              </div>
            </div>
          </div>

          {/* Data column — only this panel scrolls on desktop, owns its own padding */}
          <div className="lg:h-full lg:overflow-y-auto">
            <div className="space-y-6 py-6 pb-10 px-4 md:px-8 lg:px-6">
              {isLoading || !data ? (
                <div className="glass rounded-3xl p-12 flex items-center justify-center text-muted-foreground">
                  <Loader2 className="w-6 h-6 animate-spin" />
                </div>
              ) : data.error || !data.data ? (
                <div className="glass rounded-3xl p-8 text-center">
                  <p className="text-sm text-muted-foreground">{data.error ?? "No data."}</p>
                </div>
              ) : (
                <WeatherPanel data={data.data} name={name} />
              )}
              <Suspense
                fallback={
                  <div className="glass rounded-2xl p-8 text-sm text-muted-foreground">
                    Loading nearby spots…
                  </div>
                }
              >
                <NearbySpots lat={lat} lon={lon} />
              </Suspense>

              <footer className="flex items-center justify-center pt-2">
                <a
                  href="https://github.com/SyedFaseehUddin/Atlas-Weather"
                  target="_blank"
                  rel="noreferrer"
                  aria-label="Atlas is open source — contribute on GitHub"
                  className="group inline-flex items-center gap-1.5 rounded-full glass px-3 py-1.5 text-[11px] text-muted-foreground transition-all hover:bg-white/10 hover:text-foreground hover:shadow-glow"
                >
                  <Github className="h-3.5 w-3.5" />
                  <span>Open source — contribute on GitHub</span>
                  <Star className="h-3 w-3 text-primary transition-transform group-hover:scale-110 group-hover:fill-primary" />
                </a>
              </footer>
            </div>
          </div>
        </div>
      </main>
    </div>
  );
}
