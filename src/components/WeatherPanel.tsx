import { useMemo, useRef, useState } from "react";
import { motion, AnimatePresence } from "framer-motion";
import { Area, AreaChart, ResponsiveContainer, Tooltip, XAxis, YAxis } from "recharts";
import {
  Wind,
  Droplets,
  Eye,
  Gauge,
  Sun,
  Sunrise,
  Sunset,
  Waves,
  Activity,
  Moon,
  ArrowUp,
  ArrowDown,
} from "lucide-react";
import {
  wmo,
  aqiBand,
  compass,
  dayName,
  hourLabel,
  moonPhase,
  extractTides,
} from "@/lib/weather-utils";
import { useUnits, type Units } from "@/lib/units";
import type { WeatherBundle } from "@/lib/weather.functions";

type Tab = "now" | "hourly" | "daily" | "marine" | "air";

function UnitToggle() {
  const u = useUnits();
  return (
    <div
      role="group"
      aria-label="Measurement units"
      className="flex items-center gap-0.5 p-0.5 glass rounded-full text-xs shrink-0"
    >
      {(["metric", "imperial"] as const).map((sys) => (
        <button
          key={sys}
          type="button"
          onClick={() => u.setSystem(sys)}
          aria-pressed={u.system === sys}
          title={sys === "metric" ? "Metric — °C, km/h, mm" : "Imperial — °F, mph, in"}
          className={`px-2.5 py-1 rounded-full font-medium transition-colors ${
            u.system === sys
              ? "bg-aurora text-primary-foreground"
              : "text-muted-foreground hover:text-foreground"
          }`}
        >
          {sys === "metric" ? "°C" : "°F"}
        </button>
      ))}
    </div>
  );
}

export function WeatherPanel({ data, name }: { data: WeatherBundle; name: string }) {
  const [tab, setTab] = useState<Tab>("now");
  const u = useUnits();
  const f = data.forecast;
  const cur = f.current;
  const code = wmo(cur.weather_code);
  const tabRefs = useRef<Record<Tab, HTMLButtonElement | null>>(
    {} as Record<Tab, HTMLButtonElement | null>,
  );

  const tabs: { id: Tab; label: string }[] = [
    { id: "now", label: "Now" },
    { id: "hourly", label: "24h" },
    { id: "daily", label: "7-day" },
    { id: "marine", label: "Marine" },
    { id: "air", label: "Air" },
  ];

  // Roving-tabindex keyboard navigation for the tablist.
  const onTabKeyDown = (e: React.KeyboardEvent) => {
    const i = tabs.findIndex((t) => t.id === tab);
    let next = i;
    if (e.key === "ArrowRight") next = (i + 1) % tabs.length;
    else if (e.key === "ArrowLeft") next = (i - 1 + tabs.length) % tabs.length;
    else if (e.key === "Home") next = 0;
    else if (e.key === "End") next = tabs.length - 1;
    else return;
    e.preventDefault();
    const id = tabs[next].id;
    setTab(id);
    tabRefs.current[id]?.focus();
  };

  return (
    <div className="space-y-5">
      <header className="space-y-2">
        <div className="flex items-start justify-between gap-3">
          <div className="text-xs uppercase tracking-[0.2em] text-muted-foreground pt-1">
            Current weather
          </div>
          <UnitToggle />
        </div>
        <h2 className="font-display text-3xl md:text-4xl">{name}</h2>
        <div className="flex items-end gap-4">
          <div className="text-7xl font-display leading-none">
            {Math.round(u.temp(cur.temperature_2m))}°
          </div>
          <div className="pb-2">
            <div className="text-2xl">{code.icon}</div>
            <div className="text-sm text-muted-foreground">{code.label}</div>
            <div className="text-xs text-muted-foreground">
              Feels {Math.round(u.temp(cur.apparent_temperature))}°
            </div>
          </div>
        </div>
      </header>

      <nav
        role="tablist"
        aria-label="Weather views"
        onKeyDown={onTabKeyDown}
        className="flex gap-1 p-1 glass rounded-xl w-fit max-w-full overflow-x-auto"
      >
        {tabs.map((t) => {
          const selected = tab === t.id;
          return (
            <button
              key={t.id}
              ref={(el) => {
                tabRefs.current[t.id] = el;
              }}
              role="tab"
              id={`tab-${t.id}`}
              aria-selected={selected}
              aria-controls={`tabpanel-${t.id}`}
              tabIndex={selected ? 0 : -1}
              onClick={() => setTab(t.id)}
              className={`relative shrink-0 whitespace-nowrap px-3 sm:px-4 py-1.5 text-sm rounded-lg transition-colors ${
                selected ? "text-primary-foreground" : "text-muted-foreground hover:text-foreground"
              }`}
            >
              {selected && (
                <motion.span
                  layoutId="tab-pill"
                  className="absolute inset-0 rounded-lg bg-aurora"
                  transition={{ type: "spring", duration: 0.5 }}
                />
              )}
              <span className="relative z-10">{t.label}</span>
            </button>
          );
        })}
      </nav>

      <AnimatePresence mode="wait">
        <motion.div
          key={tab}
          role="tabpanel"
          id={`tabpanel-${tab}`}
          aria-labelledby={`tab-${tab}`}
          initial={{ opacity: 0, y: 8 }}
          animate={{ opacity: 1, y: 0 }}
          exit={{ opacity: 0, y: -8 }}
          transition={{ duration: 0.25 }}
        >
          {tab === "now" && <NowGrid f={f} u={u} />}
          {tab === "hourly" && <Hourly f={f} u={u} />}
          {tab === "daily" && <Daily f={f} u={u} />}
          {tab === "marine" && <Marine m={data.marine} u={u} />}
          {tab === "air" && <Air a={data.air} />}
        </motion.div>
      </AnimatePresence>
    </div>
  );
}

function Tile({
  icon,
  label,
  value,
  sub,
}: {
  icon: React.ReactNode;
  label: string;
  value: React.ReactNode;
  sub?: string;
}) {
  return (
    <div className="glass rounded-2xl p-4 hover:shadow-glow transition-shadow">
      <div className="flex items-center gap-2 text-muted-foreground text-xs uppercase tracking-wider">
        {icon} {label}
      </div>
      <div className="mt-2 text-2xl font-display">{value}</div>
      {sub && <div className="text-xs text-muted-foreground mt-1">{sub}</div>}
    </div>
  );
}

function NowGrid({ f, u }: { f: any; u: Units }) {
  const c = f.current;
  const sunrise = f.daily.sunrise[0];
  const sunset = f.daily.sunset[0];
  const moon = useMemo(() => moonPhase(new Date()), []);
  return (
    <div className="grid grid-cols-2 md:grid-cols-3 gap-3">
      <Tile
        icon={<Wind className="w-3.5 h-3.5" />}
        label="Wind"
        value={`${Math.round(u.speed(c.wind_speed_10m))} ${u.labels.speed}`}
        sub={`${compass(c.wind_direction_10m)} • gusts ${Math.round(u.speed(c.wind_gusts_10m))}`}
      />
      <Tile
        icon={<Droplets className="w-3.5 h-3.5" />}
        label="Humidity"
        value={`${c.relative_humidity_2m}%`}
      />
      <Tile
        icon={<Gauge className="w-3.5 h-3.5" />}
        label="Pressure"
        value={u.pressureStr(c.pressure_msl)}
        sub={u.labels.pressure}
      />
      <Tile
        icon={<Sun className="w-3.5 h-3.5" />}
        label="UV index"
        value={c.uv_index?.toFixed(1) ?? "—"}
      />
      <Tile
        icon={<Eye className="w-3.5 h-3.5" />}
        label="Cloud cover"
        value={`${c.cloud_cover}%`}
      />
      <Tile
        icon={<Activity className="w-3.5 h-3.5" />}
        label="Precip"
        value={`${u.precipStr(c.precipitation)} ${u.labels.precip}`}
      />
      <Tile
        icon={<Sunrise className="w-3.5 h-3.5" />}
        label="Sunrise"
        value={new Date(sunrise).toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" })}
      />
      <Tile
        icon={<Sunset className="w-3.5 h-3.5" />}
        label="Sunset"
        value={new Date(sunset).toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" })}
      />
      <Tile
        icon={<Moon className="w-3.5 h-3.5" />}
        label="Moon"
        value={
          <span className="flex items-center gap-2">
            {moon.icon}
            <span>{Math.round(moon.illumination * 100)}%</span>
          </span>
        }
        sub={`${moon.phase} • day ${moon.age.toFixed(1)}`}
      />
    </div>
  );
}

function Hourly({ f, u }: { f: any; u: Units }) {
  const data = useMemo(() => {
    const now = Date.now();
    return f.hourly.time
      .map((t: string, i: number) => ({
        time: t,
        label: hourLabel(t),
        temp: u.temp(f.hourly.temperature_2m[i]),
        precip: f.hourly.precipitation_probability[i],
      }))
      .filter((d: any) => new Date(d.time).getTime() >= now - 3600000)
      .slice(0, 24);
  }, [f, u]);

  return (
    <div className="glass rounded-2xl p-4">
      <div className="flex items-center justify-between mb-3">
        <div className="text-xs uppercase tracking-wider text-muted-foreground">Next 24 hours</div>
        <div className="flex items-center gap-3 text-[11px] text-muted-foreground">
          <span className="flex items-center gap-1.5">
            <span className="w-2.5 h-0.5 rounded bg-[oklch(0.78_0.17_200)]" />
            Temp
          </span>
          <span className="flex items-center gap-1.5">
            <span className="w-2.5 h-0.5 rounded bg-[oklch(0.7_0.2_320)]" />
            Precip %
          </span>
        </div>
      </div>
      <div className="h-56">
        <ResponsiveContainer width="100%" height="100%">
          <AreaChart data={data} margin={{ top: 5, right: 5, left: -20, bottom: 0 }}>
            <defs>
              <linearGradient id="g-temp" x1="0" y1="0" x2="0" y2="1">
                <stop offset="0%" stopColor="oklch(0.78 0.17 200)" stopOpacity={0.6} />
                <stop offset="100%" stopColor="oklch(0.78 0.17 200)" stopOpacity={0} />
              </linearGradient>
              <linearGradient id="g-precip" x1="0" y1="0" x2="0" y2="1">
                <stop offset="0%" stopColor="oklch(0.7 0.2 320)" stopOpacity={0.35} />
                <stop offset="100%" stopColor="oklch(0.7 0.2 320)" stopOpacity={0} />
              </linearGradient>
            </defs>
            <XAxis dataKey="label" stroke="oklch(0.7 0.03 270)" fontSize={11} interval={2} />
            <YAxis yAxisId="temp" stroke="oklch(0.7 0.03 270)" fontSize={11} width={32} />
            <YAxis
              yAxisId="precip"
              orientation="right"
              domain={[0, 100]}
              stroke="oklch(0.7 0.03 270)"
              fontSize={11}
              width={28}
              tickFormatter={(v) => `${v}`}
            />
            <Tooltip
              contentStyle={{
                background: "oklch(0.21 0.035 270)",
                border: "1px solid oklch(1 0 0 / 12%)",
                borderRadius: 12,
                fontSize: 12,
              }}
              formatter={
                ((v: any, n: any) => [
                  n === "temp" ? `${Math.round(v)}°` : `${v}%`,
                  n === "temp" ? "Temp" : "Precip",
                ]) as any
              }
            />
            <Area
              yAxisId="precip"
              type="monotone"
              dataKey="precip"
              stroke="oklch(0.7 0.2 320)"
              strokeWidth={1.5}
              fill="url(#g-precip)"
            />
            <Area
              yAxisId="temp"
              type="monotone"
              dataKey="temp"
              stroke="oklch(0.78 0.17 200)"
              strokeWidth={2}
              fill="url(#g-temp)"
            />
          </AreaChart>
        </ResponsiveContainer>
      </div>
    </div>
  );
}

function Daily({ f, u }: { f: any; u: Units }) {
  const days: Array<{ t: string; code: number; max: number; min: number; pp: number; uv: number }> =
    f.daily.time.map((t: string, i: number) => ({
      t,
      code: f.daily.weather_code[i],
      max: u.temp(f.daily.temperature_2m_max[i]),
      min: u.temp(f.daily.temperature_2m_min[i]),
      pp: f.daily.precipitation_probability_max[i],
      uv: f.daily.uv_index_max[i],
    }));
  const allMax = Math.max(...days.map((d) => d.max));
  const allMin = Math.min(...days.map((d) => d.min));
  const span = allMax - allMin || 1;

  return (
    <div className="glass rounded-2xl p-2">
      {days.map((d, i) => {
        const w = wmo(d.code);
        const lpct = ((d.min - allMin) / span) * 100;
        const wpct = ((d.max - d.min) / span) * 100;
        return (
          <div
            key={d.t}
            className="grid grid-cols-[60px_30px_1fr_70px] items-center gap-3 px-3 py-2.5 rounded-lg hover:bg-white/5"
          >
            <div className="text-sm">{i === 0 ? "Today" : dayName(d.t)}</div>
            <div className="text-lg" title={w.label}>
              {w.icon}
            </div>
            <div className="relative h-1.5 rounded-full bg-white/10">
              <div
                className="absolute h-full rounded-full bg-aurora"
                style={{ left: `${lpct}%`, width: `${wpct}%` }}
              />
            </div>
            <div className="text-sm text-right tabular-nums text-muted-foreground">
              {Math.round(d.min)}° <span className="text-foreground">{Math.round(d.max)}°</span>
            </div>
          </div>
        );
      })}
    </div>
  );
}

function Marine({ m, u }: { m: any; u: Units }) {
  const tides = useMemo(
    () => extractTides(m?.hourly?.time, m?.hourly?.sea_level_height_msl, 4),
    [m?.hourly?.time, m?.hourly?.sea_level_height_msl],
  );
  const hourly = useMemo(
    () =>
      m?.hourly?.time?.slice(0, 24).map((t: string, i: number) => ({
        label: hourLabel(t),
        h: u.wave(m.hourly.wave_height[i] ?? 0),
      })) ?? [],
    [m, u],
  );

  if (!m?.current) {
    return (
      <div className="glass rounded-2xl p-6 text-sm text-muted-foreground">
        No marine data for this location (likely inland).
      </div>
    );
  }
  const c = m.current;
  const seaLevelNow = c.sea_level_height_msl;
  const wu = u.labels.wave;

  return (
    <div className="space-y-3">
      <div className="grid grid-cols-2 md:grid-cols-3 gap-3">
        <Tile
          icon={<Waves className="w-3.5 h-3.5" />}
          label="Wave height"
          value={`${u.wave(c.wave_height ?? 0).toFixed(1)} ${wu}`}
        />
        <Tile
          icon={<Activity className="w-3.5 h-3.5" />}
          label="Period"
          value={`${(c.wave_period ?? 0).toFixed(1)} s`}
        />
        <Tile
          icon={<Wind className="w-3.5 h-3.5" />}
          label="Direction"
          value={compass(c.wave_direction ?? 0)}
        />
        <Tile
          icon={<Waves className="w-3.5 h-3.5" />}
          label="Swell height"
          value={`${u.wave(c.swell_wave_height ?? 0).toFixed(1)} ${wu}`}
        />
        <Tile
          icon={<Activity className="w-3.5 h-3.5" />}
          label="Swell period"
          value={`${(c.swell_wave_period ?? 0).toFixed(1)} s`}
        />
        {seaLevelNow != null && (
          <Tile
            icon={<Waves className="w-3.5 h-3.5" />}
            label="Sea level"
            value={`${u.wave(seaLevelNow).toFixed(2)} ${wu}`}
            sub="MSL"
          />
        )}
      </div>

      {tides.length > 0 && (
        <div className="glass rounded-2xl p-4">
          <div className="text-xs uppercase tracking-wider text-muted-foreground mb-3">
            Upcoming tides
          </div>
          <div className="grid grid-cols-2 md:grid-cols-4 gap-2">
            {tides.map((t) => (
              <div key={t.time} className="rounded-xl bg-white/5 px-3 py-2.5">
                <div
                  className={`flex items-center gap-1.5 text-xs ${t.type === "high" ? "text-[oklch(0.78_0.17_200)]" : "text-[oklch(0.7_0.2_320)]"}`}
                >
                  {t.type === "high" ? (
                    <ArrowUp className="w-3 h-3" />
                  ) : (
                    <ArrowDown className="w-3 h-3" />
                  )}
                  {t.type === "high" ? "High" : "Low"}
                </div>
                <div className="font-display text-lg leading-tight mt-0.5">
                  {new Date(t.time).toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" })}
                </div>
                <div className="text-[11px] text-muted-foreground">
                  {u.wave(t.height).toFixed(2)} {wu}
                </div>
              </div>
            ))}
          </div>
        </div>
      )}

      <div className="glass rounded-2xl p-4">
        <div className="text-xs uppercase tracking-wider text-muted-foreground mb-3">
          Wave height — next 24h
        </div>
        <div className="h-40">
          <ResponsiveContainer width="100%" height="100%">
            <AreaChart data={hourly} margin={{ top: 5, right: 5, left: -25, bottom: 0 }}>
              <defs>
                <linearGradient id="g-wave" x1="0" y1="0" x2="0" y2="1">
                  <stop offset="0%" stopColor="oklch(0.7 0.2 320)" stopOpacity={0.7} />
                  <stop offset="100%" stopColor="oklch(0.7 0.2 320)" stopOpacity={0} />
                </linearGradient>
              </defs>
              <XAxis dataKey="label" stroke="oklch(0.7 0.03 270)" fontSize={11} interval={3} />
              <YAxis stroke="oklch(0.7 0.03 270)" fontSize={11} />
              <Tooltip
                contentStyle={{
                  background: "oklch(0.21 0.035 270)",
                  border: "1px solid oklch(1 0 0 / 12%)",
                  borderRadius: 12,
                  fontSize: 12,
                }}
                formatter={(v: any) => [`${(v as number).toFixed(2)} ${wu}`, "Wave"]}
              />
              <Area
                type="monotone"
                dataKey="h"
                stroke="oklch(0.7 0.2 320)"
                strokeWidth={2}
                fill="url(#g-wave)"
              />
            </AreaChart>
          </ResponsiveContainer>
        </div>
        <div className="text-[11px] text-muted-foreground mt-2">
          Open-Meteo Marine API. Tide predictions available where coastal gauges report sea-level
          data.
        </div>
      </div>
    </div>
  );
}

function Air({ a }: { a: any }) {
  if (!a?.current) {
    return (
      <div className="glass rounded-2xl p-6 text-sm text-muted-foreground">
        No air quality data available.
      </div>
    );
  }
  const c = a.current;
  const aqi = c.us_aqi ?? null;
  const band = aqiBand(aqi);
  const pct = Math.min(100, ((aqi ?? 0) / 300) * 100);

  return (
    <div className="space-y-3">
      <div className="glass rounded-2xl p-6 flex items-center gap-6">
        <div className="relative w-32 h-32">
          <svg
            viewBox="0 0 100 100"
            className="w-full h-full -rotate-90"
            role="img"
            aria-label={`US Air Quality Index ${aqi ?? "unavailable"}, ${band.label}`}
          >
            <circle cx="50" cy="50" r="42" stroke="oklch(1 0 0 / 8%)" strokeWidth="8" fill="none" />
            <circle
              cx="50"
              cy="50"
              r="42"
              stroke={band.color}
              strokeWidth="8"
              fill="none"
              strokeDasharray={`${(pct / 100) * 264} 264`}
              strokeLinecap="round"
              style={{ transition: "stroke-dasharray 1s ease" }}
            />
          </svg>
          <div className="absolute inset-0 flex flex-col items-center justify-center">
            <div className="text-3xl font-display">{aqi ?? "—"}</div>
            <div className="text-[10px] text-muted-foreground">US AQI</div>
          </div>
        </div>
        <div>
          <div className="text-lg font-display" style={{ color: band.color }}>
            {band.label}
          </div>
          <div className="text-sm text-muted-foreground mt-1">
            PM2.5 {c.pm2_5?.toFixed(1) ?? "—"} µg/m³
          </div>
          <div className="text-sm text-muted-foreground">
            PM10 {c.pm10?.toFixed(1) ?? "—"} µg/m³
          </div>
        </div>
      </div>
      <div className="grid grid-cols-2 md:grid-cols-4 gap-3">
        <Tile icon={<span />} label="Ozone" value={`${c.ozone?.toFixed(0) ?? "—"}`} sub="µg/m³" />
        <Tile
          icon={<span />}
          label="NO₂"
          value={`${c.nitrogen_dioxide?.toFixed(0) ?? "—"}`}
          sub="µg/m³"
        />
        <Tile
          icon={<span />}
          label="SO₂"
          value={`${c.sulphur_dioxide?.toFixed(0) ?? "—"}`}
          sub="µg/m³"
        />
        <Tile
          icon={<span />}
          label="CO"
          value={`${c.carbon_monoxide?.toFixed(0) ?? "—"}`}
          sub="µg/m³"
        />
      </div>
    </div>
  );
}
