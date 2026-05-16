# Atlas Weather

Spin a 3D globe, search any place on Earth, and explore live weather, marine conditions, air quality, and nearby spots in one cinematic view.

## Features

- **Interactive 3D globe** — Animated Earth with day/night, clouds, and atmosphere; spins to your searched location
- **Global search** — Find cities and coastlines via Open-Meteo geocoding (`⌘K` / `Ctrl+K`)
- **Rich weather panel** — Current conditions, 24-hour outlook, 7-day forecast, and charts
- **Marine data** — Wave height, period, and direction for coastal and ocean contexts
- **Air quality** — AQI and pollutant breakdown
- **Nearby spots** — Sights, food, and outdoor places from OpenStreetMap (Overpass API)
- **My location** — Jump to your coordinates on the explore page
- **No accounts** — Open data only; no API keys or tracking

## Tech stack

| Layer | Tools |
| --- | --- |
| Framework | [TanStack Start](https://tanstack.com/start), React 19, TypeScript |
| 3D | [Three.js](https://threejs.org/), React Three Fiber, Drei |
| UI | Tailwind CSS v4, Radix UI, Framer Motion, Recharts |
| Data | Open-Meteo, OpenStreetMap / Overpass |
| Deploy | Cloudflare Workers (Wrangler) |

## Prerequisites

- **Node.js ≥ 22.12** (required by TanStack Start and Wrangler)
- npm (or Bun)

## Getting started

```bash
git clone git@github.com:SyedFaseehUddin/Atlas-Weather.git
cd Atlas-Weather

npm install
npm run dev
```

Open [http://localhost:8003](http://localhost:8003).

### Scripts

| Command | Description |
| --- | --- |
| `npm run dev` | Start the development server |
| `npm run build` | Production build |
| `npm run preview` | Preview the production build locally |
| `npm run lint` | Run ESLint |
| `npm run format` | Format with Prettier |

## Project structure

```
src/
├── components/     # Globe, WeatherPanel, SearchCommand, NearbySpots, UI
├── lib/            # Server functions (weather, geocoding, spots)
├── routes/         # `/` landing, `/explore` location view
├── server.ts       # SSR entry (Cloudflare)
└── styles.css      # Global styles & theme
```

## Data sources

All APIs are free and keyless:

- [Open-Meteo](https://open-meteo.com/) — Forecast, air quality, marine
- [Open-Meteo Geocoding](https://open-meteo.com/en/docs/geocoding-api) — Location search
- [OpenStreetMap](https://www.openstreetmap.org/) / Overpass — Nearby points of interest

Server-side fetching uses TanStack `createServerFn` for caching and a lean client bundle.

## Deployment (Netlify)

This project is configured for [Netlify](https://www.netlify.com/) with `@netlify/vite-plugin-tanstack-start`.

### One-click / Git deploy

1. Push the repo to GitHub.
2. In Netlify: **Add new site → Import from Git** → select `SyedFaseehUddin/Atlas-Weather`.
3. Build settings are read from `netlify.toml` automatically:
   - **Build command:** `npm run build`
   - **Publish directory:** `dist/client`
   - **Node version:** 22 (via `.nvmrc` and `netlify.toml`)
4. Deploy. SSR and server functions are handled by the generated Netlify function (`.netlify/v1/functions/server.mjs` at build time).

### CLI deploy

Requires [Netlify CLI](https://docs.netlify.com/api-and-cli-guides/cli-guides/get-started-with-cli/) **v17.31+**:

```bash
npm install -g netlify-cli
netlify login
netlify init          # link site on first run
netlify deploy        # draft URL
netlify deploy --prod # production
```

### Local Netlify emulation

The Netlify Vite plugin emulates the production platform during `npm run dev` (functions, redirects, env). No separate `netlify dev` step is required for day-to-day development.

### Optimizations included

- Long-lived cache headers for hashed `/assets/*` bundles
- Security headers (`X-Frame-Options`, `X-Content-Type-Options`, etc.)
- `geolocation=(self)` on `/explore` for the “My location” feature
- Build memory bump via `NODE_OPTIONS` for large Three.js bundles

## License

Private project. Add a license file if you plan to open-source this repository.
