import { createFileRoute, Link } from "@tanstack/react-router";
import { lazy, Suspense, useState } from "react";
import { Search, Compass, Globe2, ArrowRight, Locate, Github, Star } from "lucide-react";
import { AuroraBackground } from "@/components/AuroraBackground";
import { useMyLocation } from "@/hooks/use-my-location";

const Globe = lazy(() => import("@/components/Globe"));
const SearchCommand = lazy(() =>
  import("@/components/SearchCommand").then((m) => ({ default: m.SearchCommand })),
);

export const Route = createFileRoute("/")({
  head: () => ({
    meta: [
      { title: "Atlas — A 3D Weather Atlas" },
      {
        name: "description",
        content: "Cinematic 3D weather, marine and air-quality data for any place on Earth.",
      },
      { property: "og:title", content: "Atlas — A 3D Weather Atlas" },
      {
        property: "og:description",
        content: "Spin the globe. Search any city. See its sky, sea and surroundings.",
      },
    ],
  }),
  component: Landing,
});

function Landing() {
  const [open, setOpen] = useState(false);
  const locate = useMyLocation();
  return (
    <div className="relative min-h-screen overflow-hidden">
      <AuroraBackground />

      {/* Globe — full-screen interactive canvas */}
      <div className="fixed inset-0 md:left-[14vw] lg:left-[18vw] z-[5]">
        <Suspense fallback={null}>
          <Globe location={null} className="absolute inset-0" />
        </Suspense>
      </div>
      {/* Readability gradient — bottom on mobile, left on desktop */}
      <div
        className="fixed inset-0 z-[1] pointer-events-none md:hidden"
        style={{
          background:
            "linear-gradient(to top, oklch(0.12 0.03 270 / 0.92) 0%, oklch(0.12 0.03 270 / 0.55) 35%, transparent 65%)",
        }}
      />
      <div
        className="hidden md:block fixed inset-y-0 left-0 w-[55vw] z-[1] pointer-events-none"
        style={{
          background:
            "linear-gradient(to right, oklch(0.12 0.03 270 / 0.85) 0%, oklch(0.12 0.03 270 / 0.55) 45%, transparent 100%)",
        }}
      />

      <Suspense fallback={null}>
        <SearchCommand open={open} setOpen={setOpen} />
      </Suspense>

      <header className="relative z-20 flex items-center justify-between px-6 md:px-10 py-5">
        <Link to="/" className="flex items-center gap-2 font-display text-lg">
          <Globe2 className="w-5 h-5 text-primary" />
          <span>Atlas</span>
        </Link>
        <button
          onClick={() => setOpen(true)}
          aria-label="Search a place"
          className="flex items-center gap-2 glass rounded-full pl-4 pr-2 py-1.5 text-sm text-muted-foreground hover:text-foreground transition-colors"
        >
          <Search className="w-3.5 h-3.5" />
          <span className="hidden sm:inline">Search a place</span>
          <kbd className="text-[10px] px-1.5 py-0.5 rounded bg-white/10 border border-white/10">
            ⌘K
          </kbd>
        </button>
      </header>

      <main className="relative z-10 px-6 md:px-10 pointer-events-none">
        <div className="max-w-2xl min-h-[78vh] flex flex-col justify-center space-y-6">
          <div className="inline-flex w-fit items-center gap-2 rounded-full px-3 py-1.5 text-xs font-medium text-foreground bg-background/70 backdrop-blur-md border border-white/15 shadow-lg">
            <span className="w-1.5 h-1.5 rounded-full bg-aurora animate-pulse" />
            Live data from Open-Meteo · OpenStreetMap
          </div>
          <h1 className="font-display text-5xl md:text-7xl leading-[0.95]">
            The weather,
            <br />
            <span className="text-aurora">in three dimensions.</span>
          </h1>
          <p className="text-lg text-muted-foreground max-w-md">
            Spin the globe. Search any city or coastline. See its sky, sea, air — and the spots
            worth visiting nearby.
          </p>
          <div className="flex flex-wrap gap-3 pt-2">
            <button
              onClick={() => setOpen(true)}
              className="group pointer-events-auto inline-flex items-center gap-2 bg-aurora text-primary-foreground rounded-full px-6 py-3 text-sm font-medium shadow-glow hover:scale-[1.02] transition-transform"
            >
              <Search className="w-4 h-4" />
              Search a place
            </button>
            <button
              onClick={locate}
              className="pointer-events-auto inline-flex items-center gap-2 glass rounded-full px-6 py-3 text-sm hover:bg-white/10 transition-colors"
            >
              <Locate className="w-4 h-4" />
              Use my location
            </button>
            <Link
              to="/explore"
              search={{ lat: 35.6762, lon: 139.6503, name: "Tokyo, Japan" }}
              className="group pointer-events-auto inline-flex items-center gap-2 glass rounded-full px-6 py-3 text-sm hover:bg-white/10 transition-colors"
            >
              <Compass className="w-4 h-4" />
              Explore Tokyo
              <ArrowRight className="w-3.5 h-3.5 group-hover:translate-x-0.5 transition-transform" />
            </Link>
          </div>

          <div className="grid grid-cols-3 gap-4 pt-8 max-w-md">
            {[
              { n: "7-day", l: "Forecast" },
              { n: "Marine", l: "Wave & swell" },
              { n: "AQI", l: "Air quality" },
            ].map((s) => (
              <div key={s.n} className="glass rounded-xl px-3 py-3">
                <div className="font-display text-xl">{s.n}</div>
                <div className="text-[11px] text-muted-foreground">{s.l}</div>
              </div>
            ))}
          </div>
        </div>
      </main>

      <footer className="fixed bottom-0 inset-x-0 z-20 px-6 py-3 bg-gradient-to-t from-background/80 to-transparent backdrop-blur-sm pointer-events-none">
        <div className="flex flex-col items-center justify-center gap-2 text-[11px] text-muted-foreground sm:flex-row sm:gap-3">
          <span className="text-center">
            Built with TanStack Start · three.js · Open-Meteo · OpenStreetMap
          </span>
          <span className="hidden opacity-30 sm:inline">·</span>
          <a
            href="https://github.com/SyedFaseehUddin/Atlas-Weather"
            target="_blank"
            rel="noreferrer"
            aria-label="Atlas is open source — contribute on GitHub"
            className="group pointer-events-auto inline-flex items-center gap-1.5 rounded-full glass px-3 py-1 text-foreground transition-all hover:bg-white/10 hover:shadow-glow"
          >
            <Github className="h-3.5 w-3.5" />
            <span>Open source — contribute on GitHub</span>
            <Star className="h-3 w-3 text-primary transition-transform group-hover:scale-110 group-hover:fill-primary" />
          </a>
        </div>
      </footer>
    </div>
  );
}
