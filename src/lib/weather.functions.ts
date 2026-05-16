import { createServerFn } from "@tanstack/react-start";
import { setResponseHeader } from "@tanstack/react-start/server";
import { z } from "zod";

const cache = (s = 300) => setResponseHeader("cache-control", `public, max-age=${s}, s-maxage=${s}`);

const coords = z.object({ lat: z.number(), lon: z.number() });
type ApiObject = Record<string, any>;

export type WeatherBundle = {
  forecast: ApiObject;
  air: ApiObject | null;
  marine: ApiObject | null;
};

async function fetchJson<T>(url: string, timeout = 9000, retries = 2): Promise<T | null> {
  for (let attempt = 0; attempt <= retries; attempt++) {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), timeout);
    try {
      const res = await fetch(url, { signal: controller.signal });
      if (res.ok) return (await res.json()) as T;
      console.warn(`fetchJson ${res.status} ${url}`);
      if (res.status < 500 && res.status !== 429) return null;
    } catch (e) {
      console.warn(`fetchJson error attempt ${attempt} ${url}`, (e as Error).message);
    } finally {
      clearTimeout(timer);
    }
    if (attempt < retries) await new Promise((r) => setTimeout(r, 300 * (attempt + 1)));
  }
  return null;
}

export type GeocodeResult = {
  id: number;
  name: string;
  country: string;
  admin1?: string;
  latitude: number;
  longitude: number;
  timezone?: string;
  population?: number;
  country_code?: string;
};

export const searchLocations = createServerFn({ method: "GET" })
  .inputValidator((d: { q: string }) => z.object({ q: z.string().min(1).max(100) }).parse(d))
  .handler(async ({ data }) => {
    cache(3600);
    try {
      const url = `https://geocoding-api.open-meteo.com/v1/search?name=${encodeURIComponent(data.q)}&count=8&language=en&format=json`;
      const json = await fetchJson<{ results?: GeocodeResult[] }>(url, 4500);
      if (!json) return { results: [] as GeocodeResult[], error: "Search failed" };
      return { results: json.results ?? [], error: null };
    } catch (e) {
      console.error("searchLocations", e);
      return { results: [] as GeocodeResult[], error: "Search unavailable" };
    }
  });

export const reverseGeocode = createServerFn({ method: "GET" })
  .inputValidator((d) => coords.parse(d))
  .handler(async ({ data }) => {
    cache(3600);
    try {
      // Use BigDataCloud free reverse geocoding (no key)
      const url = `https://api.bigdatacloud.net/data/reverse-geocode-client?latitude=${data.lat}&longitude=${data.lon}&localityLanguage=en`;
      const j = await fetchJson<any>(url, 4500);
      if (!j) return { name: "Unknown", country: "", error: "Reverse failed" };
      return {
        name: j.city || j.locality || j.principalSubdivision || "Unknown",
        country: j.countryName || "",
        country_code: j.countryCode || "",
        admin1: j.principalSubdivision || "",
        error: null,
      };
    } catch (e) {
      console.error("reverseGeocode", e);
      return { name: "Unknown", country: "", error: "Lookup unavailable" };
    }
  });

async function fetchWeather(lat: number, lon: number): Promise<WeatherBundle | null> {
  const forecast = `https://api.open-meteo.com/v1/forecast?latitude=${lat}&longitude=${lon}` +
    `&current=temperature_2m,relative_humidity_2m,apparent_temperature,is_day,precipitation,weather_code,cloud_cover,pressure_msl,wind_speed_10m,wind_direction_10m,wind_gusts_10m,uv_index` +
    `&hourly=temperature_2m,precipitation_probability,weather_code,wind_speed_10m,uv_index` +
    `&daily=weather_code,temperature_2m_max,temperature_2m_min,sunrise,sunset,uv_index_max,precipitation_sum,precipitation_probability_max,wind_speed_10m_max` +
    `&timezone=auto&forecast_days=7`;
  const air = `https://air-quality-api.open-meteo.com/v1/air-quality?latitude=${lat}&longitude=${lon}` +
    `&current=us_aqi,pm10,pm2_5,carbon_monoxide,ozone,nitrogen_dioxide,sulphur_dioxide&timezone=auto`;
  const marine = `https://marine-api.open-meteo.com/v1/marine?latitude=${lat}&longitude=${lon}` +
    `&current=wave_height,wave_period,wave_direction,swell_wave_height,swell_wave_period,sea_level_height_msl` +
    `&hourly=wave_height,sea_level_height_msl&timezone=auto&forecast_days=2`;

  const [forecastData, airData, marineData] = await Promise.all([
    fetchJson<ApiObject>(forecast, 10000, 2),
    fetchJson<ApiObject>(air, 7000, 1),
    fetchJson<ApiObject>(marine, 7000, 1),
  ]);

  if (!forecastData) return null;
  return { forecast: forecastData, air: airData, marine: marineData };
}

export const getWeather = createServerFn({ method: "GET" })
  .inputValidator((d) => coords.parse(d))
  .handler(async ({ data }) => {
    cache(300);
    try {
      const bundle = await fetchWeather(data.lat, data.lon);
      if (!bundle) return { data: null, error: "Weather service unavailable" };
      return { data: bundle, error: null };
    } catch (e) {
      console.error("getWeather", e);
      return { data: null, error: "Weather request failed" };
    }
  });
