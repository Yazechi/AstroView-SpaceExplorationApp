import { Link } from 'react-router-dom';
import useSEO from '../hooks/useSEO';
import {
  ArrowRightIcon,
  ExternalLinkIcon,
  InfoIcon,
  ShieldCheckIcon,
} from '../components/Icons/Icons';
import '../styles/Credits.css';

const DATA_SOURCES = [
  {
    name: 'NASA APOD',
    provider: 'NASA Science (science.nasa.gov)',
    usedFor: 'Daily Astronomy Picture of the Day imagery, titles, and explanations',
    url: 'https://science.nasa.gov/apod/',
    license: 'Public domain (NASA) or individual copyright holder',
  },
  {
    name: 'NASA Image & Video Library',
    provider: 'NASA Open APIs',
    usedFor: 'Archival mission, astronaut, planetary, and Mars rover photography',
    url: 'https://images.nasa.gov/',
    license: 'NASA media usage guidelines',
  },
  {
    name: 'NASA NeoWs',
    provider: 'NASA / JPL Center for Near-Earth Object Studies',
    usedFor: 'Near-Earth asteroid close approaches, sizes, and velocities',
    url: 'https://api.nasa.gov/',
    license: 'Open public API (credit NASA/JPL-Caltech)',
  },
  {
    name: 'NASA DONKI',
    provider: 'NASA Community Coordinated Modeling Center',
    usedFor: 'Coronal mass ejections, solar flares, geomagnetic storms, and SEP events',
    url: 'https://ccmc.gsfc.nasa.gov/tools/DONKI/',
    license: 'Open scientific data',
  },
  {
    name: 'NASA EPIC (DSCOVR)',
    provider: 'NASA GSFC / NOAA',
    usedFor: 'Full-disk sunlit Earth imagery from the Sun-Earth L1 Lagrange point',
    url: 'https://epic.gsfc.nasa.gov/',
    license: 'Public domain U.S. government data',
  },
  {
    name: 'NASA EONET v3',
    provider: 'NASA Earth Observatory',
    usedFor: 'Real-time natural event tracking (wildfires, storms, volcanoes, sea ice)',
    url: 'https://eonet.gsfc.nasa.gov/',
    license: 'Open public API',
  },
  {
    name: 'NASA Exoplanet Archive',
    provider: 'Caltech / IPAC',
    usedFor: 'Confirmed exoplanet catalog, orbital parameters, and host star data',
    url: 'https://exoplanetarchive.ipac.caltech.edu/',
    license: 'Open astronomical archive',
  },
  {
    name: 'NOAA SWPC',
    provider: 'NOAA Space Weather Prediction Center',
    usedFor: 'Planetary K-index observations, forecasts, and solar wind telemetry',
    url: 'https://www.swpc.noaa.gov/',
    license: 'Public domain U.S. government data',
  },
  {
    name: 'Launch Library 2 (v2.3.0)',
    provider: 'The Space Devs',
    usedFor: 'Global upcoming rocket launches, vehicles, pads, and mission windows',
    url: 'https://thespacedevs.com/llapi',
    license: 'The Space Devs API Terms',
  },
  {
    name: 'WhereTheISS.at',
    provider: 'WhereTheISS.at REST API',
    usedFor: 'Live International Space Station latitude, longitude, altitude, and velocity',
    url: 'https://wheretheiss.at/',
    license: 'Public orbital telemetry API',
  },
  {
    name: 'People in Space Feed',
    provider: 'corquaid / Open Crew Dataset',
    usedFor: 'Current humans in orbit, spacecraft assignments, and expedition metadata',
    url: 'https://github.com/corquaid/international-space-station-APIs',
    license: 'Open community dataset',
  },
  {
    name: 'Basemap Tiles',
    provider: 'Esri, OpenStreetMap & CARTO',
    usedFor: 'Interactive Leaflet map layers for ISS ground track and Earth event overlays',
    url: 'https://www.openstreetmap.org/copyright',
    license: 'Esri / ODbL / CARTO attribution required',
  },
];

const TECH_STACK = [
  'React 19',
  'Vite 7',
  'React Router 7',
  'Three.js / React Three Fiber',
  'Leaflet',
  'Vercel',
];

function Credits() {
  useSEO({
    title: 'Credits, Data Sources & Attribution',
    description:
      'Attribution for Kevin Kristian Pakpahan (Yazechi), NASA Open APIs, NOAA SWPC, The Space Devs Launch Library 2, WhereTheISS.at, and NASA media usage guidelines.',
    canonicalUrl: 'https://astroview-space.vercel.app/credits',
    jsonLd: [
      {
        '@context': 'https://schema.org',
        '@type': 'AboutPage',
        name: 'AstroView Credits & Data Sources',
        url: 'https://astroview-space.vercel.app/credits',
        description:
          'Attribution, NASA non-endorsement notice, and complete open space data source list for AstroView.',
        author: {
          '@type': 'Person',
          name: 'Kevin Kristian Pakpahan',
          alternateName: 'Yazechi',
          url: 'https://github.com/Yazechi',
        },
      },
      {
        '@context': 'https://schema.org',
        '@type': 'BreadcrumbList',
        itemListElement: [
          {
            '@type': 'ListItem',
            position: 1,
            name: 'Home',
            item: 'https://astroview-space.vercel.app/',
          },
          {
            '@type': 'ListItem',
            position: 2,
            name: 'Credits & Sources',
            item: 'https://astroview-space.vercel.app/credits',
          },
        ],
      },
    ],
  });

  return (
    <div className="page">
      <div className="container">
        <header className="credits-header">
          <span className="hud-label">Transparency &amp; Attribution</span>
          <h1 className="page-title">Credits &amp; Data Sources</h1>
          <p className="page-subtitle">
            AstroView brings together public astronomical datasets, live orbital
            telemetry, and curated spaceflight history. Below is full attribution
            for the project creator, scientific agencies, and open APIs.
          </p>
        </header>

        {/* Creator & Project Card */}
        <section className="credits-section">
          <div className="hud-panel credits-creator-card">
            <div className="credits-creator-body">
              <span className="hud-label">Creator &amp; Owner</span>
              <h2>Kevin Kristian Pakpahan (Yazechi)</h2>
              <p>
                AstroView is an independent, open-source interactive space
                exploration observatory built to make live orbital telemetry,
                planetary science, and NASA open data approachable in a clean
                web interface.
              </p>
              <div className="credits-stack">
                {TECH_STACK.map((tech) => (
                  <span key={tech} className="credits-tech-chip">
                    {tech}
                  </span>
                ))}
              </div>
            </div>

            <div className="credits-creator-links">
              <a
                href="https://github.com/Yazechi"
                target="_blank"
                rel="noopener noreferrer"
                className="btn btn-primary"
              >
                <span>GitHub Profile</span>
                <ExternalLinkIcon size={15} />
              </a>
              <a
                href="https://github.com/Yazechi/AstroView-SpaceExplorationApp"
                target="_blank"
                rel="noopener noreferrer"
                className="btn btn-secondary"
              >
                <span>Source Repository</span>
                <ExternalLinkIcon size={15} />
              </a>
            </div>
          </div>
        </section>

        {/* NASA Media Usage & Non-Endorsement Notice */}
        <section className="credits-section">
          <div className="credits-notice-grid">
            <article className="hud-panel credits-notice-card">
              <div className="credits-notice-head">
                <ShieldCheckIcon size={18} />
                <h3>Non-Endorsement Notice</h3>
              </div>
              <p>
                AstroView is an independent educational project. It is{' '}
                <strong>not affiliated with, sponsored by, or endorsed by</strong>{' '}
                NASA, NOAA, JPL, Caltech/IPAC, The Space Devs, or any other
                government or commercial space agency.
              </p>
              <p>
                Protected NASA insignia, logotypes, and identifiers governed by{' '}
                <strong>14 CFR Part 1221</strong> are not used as AstroView
                branding.
              </p>
            </article>

            <article className="hud-panel credits-notice-card">
              <div className="credits-notice-head">
                <InfoIcon size={18} />
                <h3>NASA Media &amp; APOD Copyright</h3>
              </div>
              <p>
                Generally, NASA-produced imagery and datasets are not subject to
                copyright in the United States and may be used for educational
                and informational purposes with proper source attribution.
              </p>
              <p>
                <strong>Important exception:</strong> Many Astronomy Picture of
                the Day (APOD) submissions and Launch Library 2 photographs
                belong to third-party photographers or organizations. Where
                provided by an API, copyright and image credit lines are
                displayed directly beside the media.
              </p>
            </article>
          </div>
        </section>

        {/* Data Sources Table */}
        <section className="credits-section">
          <div className="credits-section-head">
            <span className="hud-label">Open APIs &amp; Telemetry</span>
            <h2>Data Sources &amp; Providers</h2>
          </div>

          <div className="hud-panel credits-table-wrap">
            <table className="credits-table">
              <thead>
                <tr>
                  <th scope="col">Source</th>
                  <th scope="col">Provider</th>
                  <th scope="col">Used For</th>
                  <th scope="col">Terms / License</th>
                </tr>
              </thead>
              <tbody>
                {DATA_SOURCES.map((src) => (
                  <tr key={src.name}>
                    <td className="credits-source-name">
                      <a href={src.url} target="_blank" rel="noopener noreferrer">
                        <span>{src.name}</span>
                        <ExternalLinkIcon size={12} />
                      </a>
                    </td>
                    <td>{src.provider}</td>
                    <td>{src.usedFor}</td>
                    <td className="credits-license">{src.license}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </section>

        <section className="credits-footer-nav">
          <Link to="/" className="btn btn-secondary">
            <span>Return to Observatory Home</span>
            <ArrowRightIcon size={15} />
          </Link>
        </section>
      </div>
    </div>
  );
}

export default Credits;
