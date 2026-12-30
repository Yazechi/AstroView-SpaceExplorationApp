import { useState } from 'react';
import { Link } from 'react-router-dom';
import { celestialBodies } from '../data/spaceData';
import useSEO from '../hooks/useSEO';
import '../styles/CelestialBodies.css';

const BODY_TYPES = ['All', 'Planet', 'Dwarf Planet', 'Moon'];

function CelestialBodies() {
  useSEO({
    title: 'Celestial Bodies — Planets, Dwarf Planets & Moons',
    description:
      'Explore all 8 planets, 5 recognized dwarf planets (Ceres, Pluto, Haumea, Makemake, Eris), and Earth’s Moon with physical data, key facts, and NASA imagery.',
    canonicalUrl: 'https://astroview-space.vercel.app/celestial-bodies',
    jsonLd: {
      '@context': 'https://schema.org',
      '@type': 'BreadcrumbList',
      itemListElement: [
        { '@type': 'ListItem', position: 1, name: 'Home', item: 'https://astroview-space.vercel.app/' },
        { '@type': 'ListItem', position: 2, name: 'Celestial Bodies', item: 'https://astroview-space.vercel.app/celestial-bodies' },
      ],
    },
  });

  const [typeFilter, setTypeFilter] = useState('All');

  const filtered =
    typeFilter === 'All'
      ? celestialBodies
      : celestialBodies.filter((body) => body.type === typeFilter);

  return (
    <div className="page">
      <div className="container">
        <div className="cb-header">
          <div>
            <p className="hud-label">SOLAR SYSTEM CATALOG // PLANETARY SCIENCE</p>
            <h1 className="page-title">Celestial Bodies</h1>
            <p className="page-subtitle">
              Planets, dwarf planets, and natural satellites orbiting our Sun.
            </p>
          </div>
          <Link to="/solar-system" className="btn btn-primary">
            Open 3D Solar System &rarr;
          </Link>
        </div>

        <div className="cb-filters" role="group" aria-label="Filter celestial bodies by type">
          {BODY_TYPES.map((t) => (
            <button
              key={t}
              type="button"
              className={`cb-filter-btn ${typeFilter === t ? 'active' : ''}`}
              onClick={() => setTypeFilter(t)}
            >
              {t}
            </button>
          ))}
        </div>

        <div className="grid">
          {filtered.map((body) => (
            <Link to={`/celestial-bodies/${body.id}`} key={body.id} className="cb-card-link">
              <article className="card cb-card hud-panel">
                <div className="card-content">
                  <div className="cb-card-head">
                    <h2 className="card-title">{body.name}</h2>
                    <span className="cb-type-pill">{body.type}</span>
                  </div>
                  <p className="cb-dist telemetry-num">{body.distanceFromSun}</p>
                  <p className="card-text">{body.description}</p>
                  <div className="cb-card-stats">
                    <span>Diameter: {body.diameter}</span>
                    <span>Orbit: {body.orbitalPeriod}</span>
                  </div>
                </div>
              </article>
            </Link>
          ))}
        </div>
      </div>
    </div>
  );
}

export default CelestialBodies;
