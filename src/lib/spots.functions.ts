import { createServerFn } from "@tanstack/react-start";
import { setResponseHeader } from "@tanstack/react-start/server";
import { z } from "zod";

const input = z.object({
  lat: z.number(),
  lon: z.number(),
  category: z.enum(["food", "sights", "outdoor"]).default("sights"),
  radius: z.number().min(500).max(15000).default(4000),
});

const FILTERS: Record<string, string[]> = {
  food: [
    `nwr["amenity"~"restaurant|cafe|bar|fast_food|pub|ice_cream|food_court"](around:{r},{lat},{lon})`,
    `nwr["shop"~"bakery|confectionery|coffee"](around:{r},{lat},{lon})`,
  ],
  sights: [
    `nwr["tourism"~"attraction|museum|viewpoint|gallery|monument|artwork|zoo|aquarium"](around:{r},{lat},{lon})`,
    `nwr["historic"](around:{r},{lat},{lon})`,
    `nwr["amenity"~"place_of_worship|theatre|arts_centre"](around:{r},{lat},{lon})`,
  ],
  outdoor: [
    `nwr["leisure"~"park|garden|nature_reserve|beach_resort|playground"](around:{r},{lat},{lon})`,
    `nwr["natural"~"beach|peak|waterfall|cave_entrance|wood|water"](around:{r},{lat},{lon})`,
    `nwr["tourism"~"camp_site|picnic_site"](around:{r},{lat},{lon})`,
  ],
};

const ENDPOINTS = [
  "https://overpass-api.de/api/interpreter",
  "https://overpass.osm.ch/api/interpreter",
  "https://overpass.kumi.systems/api/interpreter",
];

export type Spot = {
  id: number;
  name: string;
  lat: number;
  lon: number;
  category: string;
  subtype?: string;
  distance: number;
  tags: Record<string, string>;
};

function haversine(lat1: number, lon1: number, lat2: number, lon2: number) {
  const R = 6371000;
  const toRad = (d: number) => (d * Math.PI) / 180;
  const dLat = toRad(lat2 - lat1);
  const dLon = toRad(lon2 - lon1);
  const a =
    Math.sin(dLat / 2) ** 2 +
    Math.cos(toRad(lat1)) * Math.cos(toRad(lat2)) * Math.sin(dLon / 2) ** 2;
  return 2 * R * Math.asin(Math.sqrt(a));
}

type OverpassElement = {
  id: number;
  type: "node" | "way" | "relation";
  lat?: number;
  lon?: number;
  center?: { lat?: number; lon?: number };
  tags?: Record<string, string>;
};

function buildQuery(category: string, radius: number, lat: number, lon: number) {
  const filter = FILTERS[category]
    .join(";")
    .replaceAll("{r}", String(radius))
    .replaceAll("{lat}", String(lat))
    .replaceAll("{lon}", String(lon));

  return `[out:json][timeout:20];(${filter};);out center tags 300;`;
}

async function fetchOverpass(endpoint: string, query: string) {
  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), 12_000);

  try {
    const res = await fetch(endpoint, {
      method: "POST",
      headers: {
        Accept: "application/json",
        "Content-Type": "application/x-www-form-urlencoded;charset=UTF-8",
        "User-Agent": "Atlas nearby search (https://vista-vibe-sky.lovable.app)",
      },
      body: "data=" + encodeURIComponent(query),
      signal: controller.signal,
    });

    if (!res.ok) {
      console.warn("overpass non-ok", endpoint, res.status);
      return null;
    }

    return (await res.json()) as { elements?: OverpassElement[] };
  } catch (e) {
    console.error("overpass", endpoint, e);
    return null;
  } finally {
    clearTimeout(timeout);
  }
}

// Race every mirror in parallel — the first that returns a usable payload wins.
async function raceEndpoints(query: string) {
  return Promise.any(
    ENDPOINTS.map(async (ep) => {
      const r = await fetchOverpass(ep, query);
      if (!r || !Array.isArray(r.elements)) throw new Error("no usable response");
      return r;
    }),
  ).catch(() => null);
}

export const getNearbySpots = createServerFn({ method: "GET" })
  .inputValidator((d) => input.parse(d))
  .handler(async ({ data }) => {
    const query = buildQuery(data.category, data.radius, data.lat, data.lon);

    // Overpass mirrors are frequently cold or rate-limited on the first hit, so
    // try two rounds before giving up. Throwing on total failure lets the client
    // (react-query) retry with backoff instead of rendering a misleading
    // "nothing found" state.
    let json = await raceEndpoints(query);
    if (!json) {
      await new Promise((r) => setTimeout(r, 500));
      json = await raceEndpoints(query);
    }
    if (!json) throw new Error("Nearby search is busy right now.");

    setResponseHeader("cache-control", "public, max-age=600, s-maxage=600");

    const spots = (json.elements ?? [])
      .flatMap<Spot>((e) => {
        const lat = e.lat ?? e.center?.lat;
        const lon = e.lon ?? e.center?.lon;
        const name =
          e.tags?.name ?? e.tags?.["name:en"] ?? e.tags?.["name:ja"] ?? e.tags?.["int_name"];
        if (!name || lat === undefined || lon === undefined) return [];
        return [
          {
            id: e.id,
            name,
            lat,
            lon,
            category: data.category,
            subtype:
              e.tags?.tourism ||
              e.tags?.amenity ||
              e.tags?.shop ||
              e.tags?.leisure ||
              e.tags?.natural ||
              e.tags?.historic,
            distance: haversine(data.lat, data.lon, lat, lon),
            tags: e.tags ?? {},
          },
        ];
      })
      .sort((a, b) => a.distance - b.distance)
      .slice(0, 30);

    return { spots, error: null };
  });
