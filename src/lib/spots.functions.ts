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

// Full-planet Overpass mirrors that currently resolve and serve global data.
// Notes:
//  - Regional instances (e.g. overpass.osm.ch — Europe only) are excluded: they
//    return a valid but EMPTY result elsewhere, which a fastest-wins race would
//    surface as a misleading "nothing nearby".
//  - kumi.systems and private.coffee were dropped — their hostnames no longer
//    resolve (ENOTFOUND), so they only produced noise before failing over.
// If every mirror is unreachable, the handler falls back to Wikipedia GeoSearch.
const ENDPOINTS = [
  "https://overpass-api.de/api/interpreter",
  "https://overpass.osm.jp/api/interpreter",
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
  source?: "osm" | "wikipedia";
  url?: string;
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

  // Cap at 150 (we only render the 12 closest) to keep the query light and reduce
  // timeout/out-of-memory failures on busy mirrors.
  return `[out:json][timeout:25];(${filter};);out center tags 150;`;
}

type OverpassResponse = { elements: OverpassElement[]; remark?: string };

async function fetchOverpass(endpoint: string, query: string): Promise<OverpassResponse | null> {
  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), 6_000);

  try {
    const res = await fetch(endpoint, {
      method: "POST",
      headers: {
        Accept: "application/json",
        "Content-Type": "application/x-www-form-urlencoded;charset=UTF-8",
        "User-Agent": "AtlasWeather/1.0 (+https://github.com/SyedFaseehUddin/Atlas-Weather)",
      },
      body: "data=" + encodeURIComponent(query),
      signal: controller.signal,
    });

    if (!res.ok) {
      console.warn("overpass non-ok", endpoint, res.status);
      return null;
    }

    // Overpass can return HTTP 200 with an HTML/text error page, or valid JSON
    // carrying a `remark` describing a server-side failure (timeout / OOM /
    // dispatcher error) next to an empty element set. Treat both as failures so
    // we fail over to another mirror instead of reporting "nothing nearby".
    const text = await res.text();
    let json: OverpassResponse;
    try {
      json = JSON.parse(text);
    } catch {
      console.warn("overpass non-json", endpoint, text.slice(0, 120));
      return null;
    }
    if (!json || !Array.isArray(json.elements)) return null;
    if (
      json.elements.length === 0 &&
      typeof json.remark === "string" &&
      /error|timed out|timeout|out of memory|runtime/i.test(json.remark)
    ) {
      console.warn("overpass remark", endpoint, json.remark);
      return null;
    }
    return json;
  } catch (e) {
    // Expected for unreachable mirrors (DNS/ENOTFOUND) or aborts — log one terse
    // line (no stack trace) and let the caller fail over to another mirror /
    // Wikipedia.
    console.warn(`overpass ${endpoint} failed: ${e instanceof Error ? e.message : String(e)}`);
    return null;
  } finally {
    clearTimeout(timeout);
  }
}

// One round across all mirrors. Fast path: resolve as soon as ANY mirror returns
// actual results. Slow path: if none have results, wait for every mirror to
// settle so we can distinguish "genuinely empty here" (a mirror responded, just
// with no POIs) from "every mirror failed" (which the caller retries).
async function queryRound(query: string): Promise<OverpassResponse | null> {
  const attempts = ENDPOINTS.map((ep) => fetchOverpass(ep, query));

  const firstWithResults = await Promise.any(
    attempts.map(async (p) => {
      const r = await p;
      if (!r || r.elements.length === 0) throw new Error("empty or failed");
      return r;
    }),
  ).catch(() => null);
  if (firstWithResults) return firstWithResults;

  const settled = await Promise.allSettled(attempts);
  const anyResponded = settled.some((s) => s.status === "fulfilled" && s.value);
  return anyResponded ? { elements: [] } : null;
}

function mapOverpass(
  elements: OverpassElement[],
  originLat: number,
  originLon: number,
  category: string,
): Spot[] {
  return elements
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
          category,
          subtype:
            e.tags?.tourism ||
            e.tags?.amenity ||
            e.tags?.shop ||
            e.tags?.leisure ||
            e.tags?.natural ||
            e.tags?.historic,
          distance: haversine(originLat, originLon, lat, lon),
          tags: e.tags ?? {},
          source: "osm",
        },
      ];
    })
    .sort((a, b) => a.distance - b.distance)
    .slice(0, 30);
}

// Wikipedia GeoSearch — a highly reliable, keyless fallback used when every
// Overpass mirror is down or returns nothing. It surfaces nearby notable places
// so the panel stays useful even during an Overpass outage.
//
// Wikipedia isn't categorised like OSM, so we split its results by the GeoHack
// `type` into DISJOINT sets per tab: Outdoor gets only natural/geographic
// features, Sights gets everything else (landmarks, museums, stations…). That
// guarantees Outdoor and Sights never show the same fallback list. Food has no
// Wikipedia equivalent, so it gets no fallback (it relies on Overpass + retry).
type WikiGeo = {
  pageid: number;
  title: string;
  lat: number;
  lon: number;
  dist: number;
  type?: string;
};
const WIKI_OUTDOOR_TYPES = new Set([
  "mountain",
  "waterbody",
  "forest",
  "river",
  "glacier",
  "isle",
  "pass",
]);

async function fetchWikipedia(
  lat: number,
  lon: number,
  category: string,
  radius: number,
): Promise<Spot[] | null> {
  // Wikipedia has no restaurant/cafe data — let Food rely on Overpass instead.
  if (category === "food") return null;

  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), 4_000);
  try {
    const gsradius = Math.min(Math.max(radius, 1000), 10000); // Wikipedia caps at 10 km
    const url =
      `https://en.wikipedia.org/w/api.php?action=query&format=json&origin=*` +
      `&list=geosearch&gsradius=${gsradius}&gslimit=40&gsprop=type&gscoord=${lat}%7C${lon}`;
    const res = await fetch(url, {
      headers: {
        Accept: "application/json",
        "User-Agent": "AtlasWeather/1.0 (+https://github.com/SyedFaseehUddin/Atlas-Weather)",
      },
      signal: controller.signal,
    });
    if (!res.ok) return null;
    const json = (await res.json()) as { query?: { geosearch?: WikiGeo[] } };
    const results = json.query?.geosearch;
    if (!Array.isArray(results)) return null;

    // Disjoint split so the tabs never overlap: Outdoor → natural features only;
    // Sights → everything else (landmarks, museums, stations, untyped places…).
    const items =
      category === "outdoor"
        ? results.filter((g) => g.type && WIKI_OUTDOOR_TYPES.has(g.type))
        : results.filter((g) => !g.type || !WIKI_OUTDOOR_TYPES.has(g.type));

    return items
      .map<Spot>((g) => ({
        id: g.pageid,
        name: g.title,
        lat: g.lat,
        lon: g.lon,
        category,
        subtype: g.type && g.type !== "landmark" ? g.type : undefined,
        distance: g.dist,
        tags: {},
        source: "wikipedia",
        url: `https://en.wikipedia.org/?curid=${g.pageid}`,
      }))
      .sort((a, b) => a.distance - b.distance)
      .slice(0, 30);
  } catch {
    return null;
  } finally {
    clearTimeout(timeout);
  }
}

export const getNearbySpots = createServerFn({ method: "GET" })
  .inputValidator((d) => input.parse(d))
  .handler(async ({ data }) => {
    const query = buildQuery(data.category, data.radius, data.lat, data.lon);

    // Primary source: OpenStreetMap via Overpass (rich, categorised POIs). A
    // single round, bounded by the per-mirror timeout so we stay well under the
    // serverless function limit.
    const overpass = await queryRound(query);
    let spots = overpass ? mapOverpass(overpass.elements, data.lat, data.lon, data.category) : [];

    // Fallback: if Overpass failed or found nothing, try Wikipedia GeoSearch so a
    // transient Overpass outage doesn't read as "nothing nearby".
    let wiki: Spot[] | null = null;
    if (spots.length === 0) {
      wiki = await fetchWikipedia(data.lat, data.lon, data.category, data.radius);
      if (wiki && wiki.length > 0) spots = wiki;
    }

    // Never throw: a thrown server function surfaces as a noisy 500 / $TSR/Error
    // response. Instead return a status the client acts on. `unavailable` means
    // BOTH sources failed to respond at all (the client retries that, quietly);
    // `empty` means a source responded with a genuine zero result (not retryable).
    const unavailable = spots.length === 0 && overpass === null && wiki === null;
    if (!unavailable) {
      setResponseHeader("cache-control", "public, max-age=600, s-maxage=600");
    }
    const status: "ok" | "empty" | "unavailable" =
      spots.length > 0 ? "ok" : unavailable ? "unavailable" : "empty";
    return { spots, status };
  });
