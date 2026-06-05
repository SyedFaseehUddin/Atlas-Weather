export const WMO: Record<number, { label: string; icon: string }> = {
  0: { label: "Clear", icon: "☀️" },
  1: { label: "Mostly clear", icon: "🌤️" },
  2: { label: "Partly cloudy", icon: "⛅" },
  3: { label: "Overcast", icon: "☁️" },
  45: { label: "Fog", icon: "🌫️" },
  48: { label: "Rime fog", icon: "🌫️" },
  51: { label: "Light drizzle", icon: "🌦️" },
  53: { label: "Drizzle", icon: "🌦️" },
  55: { label: "Heavy drizzle", icon: "🌧️" },
  56: { label: "Freezing drizzle", icon: "🌨️" },
  57: { label: "Freezing drizzle", icon: "🌨️" },
  61: { label: "Light rain", icon: "🌦️" },
  63: { label: "Rain", icon: "🌧️" },
  65: { label: "Heavy rain", icon: "🌧️" },
  66: { label: "Freezing rain", icon: "🌨️" },
  67: { label: "Freezing rain", icon: "🌨️" },
  71: { label: "Light snow", icon: "🌨️" },
  73: { label: "Snow", icon: "❄️" },
  75: { label: "Heavy snow", icon: "❄️" },
  77: { label: "Snow grains", icon: "❄️" },
  80: { label: "Showers", icon: "🌦️" },
  81: { label: "Showers", icon: "🌧️" },
  82: { label: "Violent showers", icon: "⛈️" },
  85: { label: "Snow showers", icon: "🌨️" },
  86: { label: "Snow showers", icon: "❄️" },
  95: { label: "Thunderstorm", icon: "⛈️" },
  96: { label: "Thunderstorm + hail", icon: "⛈️" },
  99: { label: "Thunderstorm + hail", icon: "⛈️" },
};

export const wmo = (code: number) => WMO[code] ?? { label: "—", icon: "·" };

export const aqiBand = (v: number | null | undefined) => {
  if (v == null) return { label: "—", color: "oklch(0.6 0 0)" };
  if (v <= 50) return { label: "Good", color: "oklch(0.78 0.18 145)" };
  if (v <= 100) return { label: "Moderate", color: "oklch(0.85 0.18 95)" };
  if (v <= 150) return { label: "Unhealthy (sensitive)", color: "oklch(0.75 0.2 50)" };
  if (v <= 200) return { label: "Unhealthy", color: "oklch(0.65 0.24 25)" };
  if (v <= 300) return { label: "Very unhealthy", color: "oklch(0.55 0.22 320)" };
  return { label: "Hazardous", color: "oklch(0.45 0.2 15)" };
};

export const compass = (deg: number) => {
  const dirs = ["N", "NE", "E", "SE", "S", "SW", "W", "NW"];
  return dirs[Math.round((deg % 360) / 45) % 8];
};

export const fmtDist = (m: number) =>
  m < 1000 ? `${Math.round(m)} m` : `${(m / 1000).toFixed(1)} km`;

// ---------- Unit conversions ----------
// Open-Meteo returns metric (°C, km/h, mm, hPa, metres). We always fetch metric
// and convert on the client so toggling units is instant and never refetches.
export type UnitSystem = "metric" | "imperial";

export const toFahrenheit = (c: number) => c * 1.8 + 32;
export const toMph = (kmh: number) => kmh * 0.621371;
export const toInches = (mm: number) => mm / 25.4;
export const toFeet = (m: number) => m * 3.28084;
export const toInHg = (hPa: number) => hPa * 0.02953;
export const toMiles = (m: number) => m / 1609.344;

export const dayName = (iso: string) =>
  new Date(iso).toLocaleDateString(undefined, { weekday: "short" });

export const hourLabel = (iso: string) =>
  new Date(iso).toLocaleTimeString(undefined, { hour: "numeric" });

// ---------- Moon phase ----------
// Conway's algorithm — returns illuminated fraction (0..1), age in days,
// and a friendly phase name + emoji. Accurate to within a few hours.
export type MoonPhase = {
  age: number;
  illumination: number;
  phase: string;
  icon: string;
};

export function moonPhase(date: Date = new Date()): MoonPhase {
  const y = date.getUTCFullYear();
  const m = date.getUTCMonth() + 1;
  const d = date.getUTCDate() + date.getUTCHours() / 24 + date.getUTCMinutes() / 1440;
  let yr = y;
  let mo = m;
  if (mo < 3) {
    yr -= 1;
    mo += 12;
  }
  const a = Math.floor(yr / 100);
  const b = Math.floor(a / 4);
  const c = 2 - a + b;
  const e = Math.floor(365.25 * (yr + 4716));
  const f = Math.floor(30.6001 * (mo + 1));
  const jd = c + d + e + f - 1524.5;
  const daysSinceNew = jd - 2451549.5;
  const cycles = daysSinceNew / 29.53058867;
  const age = (cycles - Math.floor(cycles)) * 29.53058867;
  const illumination = (1 - Math.cos((age / 29.53058867) * 2 * Math.PI)) / 2;

  let phase = "New moon";
  let icon = "🌑";
  if (age < 1.84566) {
    phase = "New moon";
    icon = "🌑";
  } else if (age < 5.53699) {
    phase = "Waxing crescent";
    icon = "🌒";
  } else if (age < 9.22831) {
    phase = "First quarter";
    icon = "🌓";
  } else if (age < 12.91963) {
    phase = "Waxing gibbous";
    icon = "🌔";
  } else if (age < 16.61096) {
    phase = "Full moon";
    icon = "🌕";
  } else if (age < 20.30228) {
    phase = "Waning gibbous";
    icon = "🌖";
  } else if (age < 23.99361) {
    phase = "Last quarter";
    icon = "🌗";
  } else if (age < 27.68493) {
    phase = "Waning crescent";
    icon = "🌘";
  } else {
    phase = "New moon";
    icon = "🌑";
  }

  return { age, illumination, phase, icon };
}

// ---------- Tides ----------
// Find local extrema (high / low tide) from an hourly sea-level series.
export type TideEvent = { time: string; height: number; type: "high" | "low" };

export function extractTides(
  times: string[] | undefined,
  heights: (number | null)[] | undefined,
  max = 4,
): TideEvent[] {
  if (!times || !heights || times.length < 3) return [];
  const events: TideEvent[] = [];
  const now = Date.now();
  for (let i = 1; i < heights.length - 1; i++) {
    const prev = heights[i - 1];
    const cur = heights[i];
    const next = heights[i + 1];
    if (prev == null || cur == null || next == null) continue;
    if (new Date(times[i]).getTime() < now - 30 * 60 * 1000) continue;
    if (cur > prev && cur > next) events.push({ time: times[i], height: cur, type: "high" });
    else if (cur < prev && cur < next) events.push({ time: times[i], height: cur, type: "low" });
    if (events.length >= max) break;
  }
  return events;
}
