# AstroView — Interactive Orbital Observatory

Space exploration web app built with React 19 + Vite 7 + Three.js. Tracks the ISS live, monitors rocket launches, renders Earth from space, explores a 3D solar system, and surfaces NASA/NOAA space data. Created by Kevin Kristian Pakpahan (Yazechi).

## Features

- 3D Solar System — Keplerian orbits, moons, dwarf planets, belts, comets, probes (Three.js / R3F)
- ISS Live Tracker — real-time position, velocity, altitude, ground track
- Launches — upcoming global launch manifest (Launch Library 2)
- Earth from Space — DSCOVR EPIC imagery + EONET natural events
- Space Weather — DONKI CME/GST/FLR + NOAA SWPC Kp index
- Asteroids Radar — near-Earth object close approaches (NeoWs)
- APOD Gallery — Astronomy Picture of the Day archive
- Mars Rover + InSight archive — surface imagery and historical weather
- Exoplanets — queryable catalog from NASA Exoplanet Archive
- Missions, Astronauts, Celestial Bodies, Timeline, Global Search
- Credits & data sources page

## Tech Stack

| Category | Tech |
|---|---|
| Framework | React 19, React Router 7 |
| Build | Vite 7 |
| 3D | Three.js, @react-three/fiber, @react-three/drei |
| Maps | Leaflet |
| Hosting | Vercel (serverless proxies in `api/`) |
| APIs | NASA Open APIs, Exoplanet Archive TAP, Where the ISS At, The Space Devs LL2, NOAA SWPC |

## Getting Started

Prerequisites: Node.js 18+.

```bash
git clone https://github.com/Yazechi/AstroView-SpaceExplorationApp.git
cd AstroView-SpaceExplorationApp
npm install
cp .env.example .env.local   # then fill keys
npm run dev
```

Open http://localhost:5173.

## Environment Variables

| Variable | Where | Notes |
|---|---|---|
| `VITE_NASA_API_KEY` | client (optional) | Falls back to `DEMO_KEY` |
| `NASA_API_KEY` | Vercel serverless (`api/nasa.js`) | Server-side proxy key |
| `LL2_API_KEY` | Vercel serverless (`api/launches.js`) | Optional, raises LL2 rate limit |

## Scripts

- `npm run dev` — Vite dev server with API proxies
- `npm run build` — production build to `dist/`
- `npm run preview` — preview production build
- `npm run lint` — ESLint

## Project Structure

```
AstroView/
├── api/          # Vercel serverless proxies (nasa, launches, noaa)
├── public/       # Static assets, robots.txt, sitemap.xml, manifest, llms.txt
├── src/
│   ├── components/   # Navbar, Footer, Layout, SolarSystem, Starfield, ...
│   ├── data/         # Static missions/astronauts/celestial bodies
│   ├── hooks/        # useSEO
│   ├── pages/        # Route-level pages
│   ├── services/     # nasaApi.js
│   └── styles/       # Page CSS
├── index.html
├── vite.config.js
├── vercel.json
└── package.json
```

## Production Notes

- Exoplanet/EPIC/LL2/NOAA proxies configured in `vercel.json` rewrites.
- `dist/` is build output; not committed.
- `.vercel/` is local link metadata; not committed.

## License

Educational/personal use. NASA data and imagery public domain unless noted. See NASA Media Usage Guidelines.