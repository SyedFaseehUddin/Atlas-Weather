import { createContext, useContext, useMemo } from "react";
import { useLocalStorage } from "@/hooks/use-local-storage";
import {
  toFahrenheit,
  toFeet,
  toInHg,
  toInches,
  toMiles,
  toMph,
  type UnitSystem,
} from "@/lib/weather-utils";

export type Units = {
  system: UnitSystem;
  setSystem: (s: UnitSystem) => void;
  toggle: () => void;
  /** Numeric converters — for charts and where the caller does its own rounding. */
  temp: (celsius: number) => number;
  speed: (kmh: number) => number;
  wave: (metres: number) => number;
  /** Pre-formatted strings — precision differs per system. */
  precipStr: (mm: number) => string;
  pressureStr: (hPa: number) => string;
  /** Units-aware distance for nearby spots. */
  dist: (metres: number) => string;
  labels: { temp: string; speed: string; precip: string; wave: string; pressure: string };
};

const metricLabels = { temp: "°C", speed: "km/h", precip: "mm", wave: "m", pressure: "hPa" };
const imperialLabels = { temp: "°F", speed: "mph", precip: "in", wave: "ft", pressure: "inHg" };

function build(system: UnitSystem, setSystem: (s: UnitSystem) => void): Units {
  const imperial = system === "imperial";
  return {
    system,
    setSystem,
    toggle: () => setSystem(imperial ? "metric" : "imperial"),
    temp: (c) => (imperial ? toFahrenheit(c) : c),
    speed: (kmh) => (imperial ? toMph(kmh) : kmh),
    wave: (m) => (imperial ? toFeet(m) : m),
    precipStr: (mm) => (imperial ? toInches(mm).toFixed(2) : mm.toFixed(mm < 10 ? 1 : 0)),
    pressureStr: (hPa) => (imperial ? toInHg(hPa).toFixed(2) : String(Math.round(hPa))),
    dist: (m) => {
      if (imperial) {
        const mi = toMiles(m);
        return mi < 0.1 ? `${Math.round(m * 3.28084)} ft` : `${mi.toFixed(1)} mi`;
      }
      return m < 1000 ? `${Math.round(m)} m` : `${(m / 1000).toFixed(1)} km`;
    },
    labels: imperial ? imperialLabels : metricLabels,
  };
}

// Default context = metric, no-op setter. Real values come from UnitsProvider;
// this fallback just keeps the hook from crashing if used outside a provider.
const UnitsContext = createContext<Units>(build("metric", () => {}));

export function UnitsProvider({ children }: { children: React.ReactNode }) {
  const [system, setSystem] = useLocalStorage<UnitSystem>("atlas:units", "metric");
  const value = useMemo(() => build(system, (s) => setSystem(s)), [system, setSystem]);
  return <UnitsContext.Provider value={value}>{children}</UnitsContext.Provider>;
}

export const useUnits = () => useContext(UnitsContext);
