import { useState, useEffect, useCallback, useMemo, useRef } from 'react';
import { Canvas, useFrame } from '@react-three/fiber';
import { OrbitControls, Html } from '@react-three/drei';
import * as THREE from 'three';
import { getExoplanets } from '../services/nasaApi';
import useSEO from '../hooks/useSEO';
import LoadingSpinner from '../components/LoadingSpinner/LoadingSpinner';
import ErrorMessage from '../components/ErrorMessage/ErrorMessage';
import { OrbitIcon, TelescopeIcon, InfoIcon, ArrowRightIcon, ExternalLinkIcon } from '../components/Icons/Icons';
import '../styles/Exoplanets.css';

const DISCOVERY_METHODS = [
  'All',
  'Transit',
  'Radial Velocity',
  'Imaging',
  'Microlensing',
  'Eclipse Timing Variations',
  'Transit Timing Variations',
];

const YEAR_OPTIONS = [
  'All',
  '2026',
  '2025',
  '2024',
  '2023',
  '2022',
  '2021',
  '2020',
  '2015-2019',
  '2010-2014',
  '<2010',
];

const SORT_COLUMNS = new Set([
  'disc_year',
  'pl_name',
  'pl_bmasse',
  'pl_rade',
  'pl_eqt',
  'sy_dist',
  'pl_orbper',
  'pl_orbsmax',
]);

function getSemiMajorAxisAU(planet) {
  if (planet?.pl_orbsmax && planet.pl_orbsmax > 0) {
    return planet.pl_orbsmax;
  }
  const periodDays = planet?.pl_orbper || 365.25;
  return Math.pow(periodDays / 365.25, 2 / 3);
}

function createOrbitLine(radius, color, opacity) {
  const pts = [];
  const segments = 96;
  for (let i = 0; i <= segments; i++) {
    const theta = (i / segments) * Math.PI * 2;
    pts.push(new THREE.Vector3(Math.cos(theta) * radius, 0, Math.sin(theta) * radius));
  }
  const geometry = new THREE.BufferGeometry().setFromPoints(pts);
  const material = new THREE.LineBasicMaterial({
    color,
    opacity,
    transparent: true,
  });
  return { line: new THREE.Line(geometry, material), geometry, material };
}

function ExoplanetOrbitScene({ planet }) {
  const planetRef = useRef();

  const orbitalPeriodDays = planet.pl_orbper || 365.25;
  const a = useMemo(() => getSemiMajorAxisAU(planet), [planet]);

  const exoplanetVisualRadius = 4.2;
  const earthVisualRadius = useMemo(() => 4.2 / Math.max(a, 0.01), [a]);
  const showEarthRef = earthVisualRadius < 32 && earthVisualRadius > 0.55;

  const speed = useMemo(
    () => Math.min(Math.max(1.6 * Math.sqrt(365.25 / Math.max(orbitalPeriodDays, 1)), 0.15), 4.5),
    [orbitalPeriodDays]
  );

  // Estimate visual sphere size from Earth radii when available
  const planetSphereSize = useMemo(() => {
    if (planet.pl_rade && planet.pl_rade > 0) {
      return Math.min(Math.max(planet.pl_rade * 0.045 + 0.16, 0.18), 0.65);
    }
    return 0.28;
  }, [planet.pl_rade]);

  // Build Three.js BufferGeometry imperatively inside useMemo and dispose on change/unmount
  const exoOrbit = useMemo(
    () => createOrbitLine(exoplanetVisualRadius, '#38bdf8', 0.72),
    [exoplanetVisualRadius]
  );

  const earthOrbit = useMemo(
    () => createOrbitLine(earthVisualRadius, '#10b981', 0.35),
    [earthVisualRadius]
  );

  useEffect(() => {
    return () => {
      exoOrbit.geometry.dispose();
      exoOrbit.material.dispose();
    };
  }, [exoOrbit]);

  useEffect(() => {
    return () => {
      earthOrbit.geometry.dispose();
      earthOrbit.material.dispose();
    };
  }, [earthOrbit]);

  useFrame((state) => {
    const t = state.clock.getElapsedTime() * speed * 0.4;
    if (planetRef.current) {
      planetRef.current.position.set(
        Math.cos(t) * exoplanetVisualRadius,
        0,
        Math.sin(t) * exoplanetVisualRadius
      );
      planetRef.current.rotation.y += 0.01;
    }
  });

  return (
    <>
      <ambientLight intensity={0.3} />
      <pointLight intensity={12} distance={60} decay={1} color="#f5d08a" />

      {/* Central Host Star */}
      <mesh>
        <sphereGeometry args={[1.05, 32, 32]} />
        <meshBasicMaterial color="#f5a623" />
      </mesh>
      <mesh>
        <sphereGeometry args={[1.28, 32, 32]} />
        <meshBasicMaterial color="#f5a623" transparent opacity={0.14} />
      </mesh>

      {/* Exoplanet Orbit Path */}
      <primitive object={exoOrbit.line} />

      {/* Exoplanet Node */}
      <mesh ref={planetRef}>
        <sphereGeometry args={[planetSphereSize, 32, 32]} />
        <meshStandardMaterial
          color="#38bdf8"
          roughness={0.55}
          metalness={0.15}
          emissive="#0284c7"
          emissiveIntensity={0.28}
        />
      </mesh>

      {/* Earth 1 AU Reference Ring */}
      {showEarthRef && (
        <>
          <primitive object={earthOrbit.line} />
          <Html position={[earthVisualRadius, 0.25, 0]} center>
            <span className="exo-r3f-label exo-r3f-label-earth">
              Earth Ref (1.0 AU)
            </span>
          </Html>
        </>
      )}

      <Html position={[exoplanetVisualRadius, -0.5, 0]} center>
        <span className="exo-r3f-label exo-r3f-label-planet">
          {planet.pl_name} ({a.toFixed(3)} AU)
        </span>
      </Html>
    </>
  );
}

function Exoplanets() {
  useSEO({
    title: 'Exoplanet Explorer & 3D Orbits',
    description:
      'Explore confirmed exoplanets from the NASA Exoplanet Archive (pscomppars) with interactive 3D orbital visualization on AstroView.',
    canonicalUrl: 'https://astroview-space.vercel.app/exoplanets',
  });

  const [allPlanets, setAllPlanets] = useState([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState(null);
  const [method, setMethod] = useState('All');
  const [yearFilter, setYearFilter] = useState('All');
  const [sortBy, setSortBy] = useState('disc_year');
  const [sortDir, setSortDir] = useState('DESC');
  const [page, setPage] = useState(0);
  const [stats, setStats] = useState(null);
  const [selectedPlanet, setSelectedPlanet] = useState(null);
  const perPage = 50;

  const buildQuery = useCallback(() => {
    const safeSort = SORT_COLUMNS.has(sortBy) ? sortBy : 'disc_year';
    const safeDir = sortDir === 'ASC' ? 'ASC' : 'DESC';
    const where = [];

    if (method !== 'All') {
      const escapedMethod = method.replace(/'/g, "''");
      where.push(`discoverymethod='${escapedMethod}'`);
    }
    if (yearFilter !== 'All') {
      if (yearFilter === '<2010') {
        where.push('disc_year<2010');
      } else if (yearFilter.includes('-')) {
        const [a, b] = yearFilter.split('-');
        where.push(`disc_year>=${a} AND disc_year<=${b}`);
      } else {
        where.push(`disc_year=${yearFilter}`);
      }
    }

    const whereClause = where.length > 0 ? `WHERE ${where.join(' AND ')}` : '';
    return `SELECT TOP 500 pl_name,hostname,discoverymethod,disc_year,pl_orbper,pl_rade,pl_bmasse,pl_eqt,sy_dist,pl_orbsmax FROM pscomppars ${whereClause} ORDER BY ${safeSort} ${safeDir}`;
  }, [method, yearFilter, sortBy, sortDir]);

  const planets = allPlanets.slice(page * perPage, (page + 1) * perPage);
  const totalPages = Math.ceil(allPlanets.length / perPage);

  const fetchData = useCallback(
    async (signal) => {
      setLoading(true);
      setError(null);
      try {
        const data = await getExoplanets(buildQuery());
        if (signal?.cancelled) return;
        setAllPlanets(Array.isArray(data) ? data : []);
        setSelectedPlanet(null);
      } catch (err) {
        if (signal?.cancelled) return;
        setError(err.message);
      } finally {
        if (!signal?.cancelled) {
          setLoading(false);
        }
      }
    },
    [buildQuery]
  );

  // Load canonical composite stats once from pscomppars
  useEffect(() => {
    let cancelled = false;
    getExoplanets('SELECT COUNT(*) AS total FROM pscomppars')
      .then((d) => {
        if (!cancelled && d?.[0]) {
          setStats((prev) => ({ ...prev, total: d[0].total }));
        }
      })
      .catch(() => {});

    getExoplanets(
      'SELECT discoverymethod, COUNT(*) AS cnt FROM pscomppars GROUP BY discoverymethod ORDER BY cnt DESC'
    )
      .then((d) => {
        if (!cancelled && Array.isArray(d)) {
          setStats((prev) => ({ ...prev, methods: d }));
        }
      })
      .catch(() => {});

    return () => {
      cancelled = true;
    };
  }, []);

  useEffect(() => {
    const signal = { cancelled: false };
    fetchData(signal);
    return () => {
      signal.cancelled = true;
    };
  }, [fetchData]);

  useEffect(() => {
    setPage(0);
  }, [method, yearFilter, sortBy, sortDir]);

  const handleRowKeyDown = (e, planet) => {
    if (e.key === 'Enter' || e.key === ' ') {
      e.preventDefault();
      setSelectedPlanet(planet);
    }
  };

  const getMethodClass = (discoveryMethod) =>
    discoveryMethod ? discoveryMethod.replace(/\s+/g, '-').toLowerCase() : 'other';

  return (
    <div className="exo-page">
      <header className="exo-hero">
        <p className="exo-eyebrow">
          <TelescopeIcon size={15} />
          <span>Confirmed Worlds Catalog</span>
        </p>
        <h1>Exoplanet Explorer</h1>
        <p className="exo-subtitle">
          Browse canonical confirmed exoplanets from the NASA Exoplanet Archive (<code>pscomppars</code>) and simulate their orbits in 3D.
        </p>
      </header>

      {stats && (
        <section className="exo-stats" aria-label="Exoplanet catalog statistics">
          {stats.total != null && (
            <div className="exo-stat-card exo-stat-highlight">
              <span className="exo-stat-value">{Number(stats.total).toLocaleString()}</span>
              <span className="exo-stat-label">Confirmed Planets</span>
            </div>
          )}
          {stats.methods?.slice(0, 4).map((m) => (
            <div key={m.discoverymethod} className="exo-stat-card">
              <span className="exo-stat-value">{Number(m.cnt).toLocaleString()}</span>
              <span className="exo-stat-label">{m.discoverymethod}</span>
            </div>
          ))}
        </section>
      )}

      {selectedPlanet && (
        <section className="exo-orbit-section" aria-label={`3D orbit simulation for ${selectedPlanet.pl_name}`}>
          <div className="exo-orbit-header">
            <div className="exo-orbit-title-wrap">
              <OrbitIcon size={20} className="exo-orbit-icon" />
              <h2>3D Orbit Simulation: {selectedPlanet.pl_name}</h2>
            </div>
            <button
              type="button"
              className="exo-orbit-close"
              onClick={() => setSelectedPlanet(null)}
              aria-label="Close orbit simulation"
            >
              &times;
            </button>
          </div>

          <div className="exo-orbit-sandbox">
            <div className="exo-canvas-container">
              <Canvas camera={{ position: [0, 7, 9], fov: 45 }}>
                <ExoplanetOrbitScene planet={selectedPlanet} />
                <OrbitControls enableZoom enableRotate />
              </Canvas>
            </div>

            <div className="exo-orbit-readout">
              <h3>Readout Telemetry</h3>
              <div className="exo-readout-rows">
                <div className="exo-readout-row">
                  <span className="exo-readout-label">Host Star</span>
                  <span className="exo-readout-val">{selectedPlanet.hostname}</span>
                </div>
                <div className="exo-readout-row">
                  <span className="exo-readout-label">Semi-Major Axis</span>
                  <span className="exo-readout-val exo-val-accent">
                    {getSemiMajorAxisAU(selectedPlanet).toFixed(3)} AU
                    {selectedPlanet.pl_orbsmax == null && ' (est.)'}
                  </span>
                </div>
                <div className="exo-readout-row">
                  <span className="exo-readout-label">Orbital Period</span>
                  <span className="exo-readout-val">
                    {selectedPlanet.pl_orbper != null
                      ? `${Number(selectedPlanet.pl_orbper).toFixed(2)} days`
                      : '—'}
                  </span>
                </div>
                <div className="exo-readout-row">
                  <span className="exo-readout-label">Radius (Earth)</span>
                  <span className="exo-readout-val">
                    {selectedPlanet.pl_rade != null
                      ? `${Number(selectedPlanet.pl_rade).toFixed(2)} R⊕`
                      : '—'}
                  </span>
                </div>
                <div className="exo-readout-row">
                  <span className="exo-readout-label">Mass (Earth)</span>
                  <span className="exo-readout-val">
                    {selectedPlanet.pl_bmasse != null
                      ? `${Number(selectedPlanet.pl_bmasse).toLocaleString(undefined, { maximumFractionDigits: 2 })} M⊕`
                      : '—'}
                  </span>
                </div>
                <div className="exo-readout-row">
                  <span className="exo-readout-label">Equilibrium Temp</span>
                  <span className="exo-readout-val exo-val-solar">
                    {selectedPlanet.pl_eqt != null
                      ? `${Math.round(selectedPlanet.pl_eqt)} K (${Math.round(selectedPlanet.pl_eqt - 273.15)} °C)`
                      : '—'}
                  </span>
                </div>
                <div className="exo-readout-row">
                  <span className="exo-readout-label">System Distance</span>
                  <span className="exo-readout-val">
                    {selectedPlanet.sy_dist != null
                      ? `${Number(selectedPlanet.sy_dist).toFixed(1)} pc (${(selectedPlanet.sy_dist * 3.26156).toFixed(1)} ly)`
                      : '—'}
                  </span>
                </div>
                <div className="exo-readout-row">
                  <span className="exo-readout-label">Discovery Year</span>
                  <span className="exo-readout-val">{selectedPlanet.disc_year ?? '—'}</span>
                </div>
              </div>
              <p className="exo-readout-note">
                <InfoIcon size={14} className="exo-note-icon" />
                <span>
                  The green ring marks Earth&apos;s orbit (1.0 AU) for scale when within view. The cyan ring represents the exoplanet&apos;s circularized orbital radius.
                </span>
              </p>
            </div>
          </div>
        </section>
      )}

      <div className="exo-controls">
        <div className="exo-filter-group">
          <label htmlFor="exo-method-select">Discovery Method</label>
          <select
            id="exo-method-select"
            value={method}
            onChange={(e) => setMethod(e.target.value)}
          >
            {DISCOVERY_METHODS.map((m) => (
              <option key={m} value={m}>
                {m}
              </option>
            ))}
          </select>
        </div>

        <div className="exo-filter-group">
          <label htmlFor="exo-year-select">Discovery Year</label>
          <select
            id="exo-year-select"
            value={yearFilter}
            onChange={(e) => setYearFilter(e.target.value)}
          >
            {YEAR_OPTIONS.map((y) => (
              <option key={y} value={y}>
                {y}
              </option>
            ))}
          </select>
        </div>

        <div className="exo-filter-group">
          <label htmlFor="exo-sort-select">Sort By</label>
          <div className="exo-sort-row">
            <select
              id="exo-sort-select"
              value={sortBy}
              onChange={(e) => setSortBy(e.target.value)}
            >
              <option value="disc_year">Year</option>
              <option value="pl_name">Name</option>
              <option value="pl_orbsmax">Semi-Major Axis (AU)</option>
              <option value="pl_bmasse">Mass (Earth)</option>
              <option value="pl_rade">Radius (Earth)</option>
              <option value="pl_eqt">Eq. Temperature (K)</option>
              <option value="sy_dist">Distance (pc)</option>
              <option value="pl_orbper">Orbital Period</option>
            </select>
            <button
              type="button"
              className="exo-sort-dir-btn"
              onClick={() => setSortDir((d) => (d === 'DESC' ? 'ASC' : 'DESC'))}
              aria-label={`Sort direction: ${sortDir === 'DESC' ? 'descending' : 'ascending'}. Click to toggle.`}
            >
              {sortDir === 'DESC' ? '↓' : '↑'}
            </button>
          </div>
        </div>
      </div>

      {loading && <LoadingSpinner message="Querying NASA Exoplanet Archive..." />}
      {error && <ErrorMessage message={error} onRetry={() => fetchData()} />}

      {!loading && !error && planets.length === 0 && (
        <div className="exo-empty">No exoplanets found for the current filters.</div>
      )}

      {!loading && !error && planets.length > 0 && (
        <>
          <p className="exo-table-hint">
            <ArrowRightIcon size={13} />
            <span>Select any row (or press Enter) to open its 3D orbit simulation.</span>
          </p>
          <div className="exo-table-wrapper">
            <table className="exo-table">
              <thead>
                <tr>
                  <th>Planet</th>
                  <th>Host Star</th>
                  <th>Method</th>
                  <th>Year</th>
                  <th>Period (d)</th>
                  <th>Axis (AU)</th>
                  <th>Radius (R⊕)</th>
                  <th>Mass (M⊕)</th>
                  <th>Eq. Temp (K)</th>
                  <th>Distance (pc)</th>
                </tr>
              </thead>
              <tbody>
                {planets.map((p, i) => {
                  const isSelected = selectedPlanet?.pl_name === p.pl_name;
                  return (
                    <tr
                      key={`${p.pl_name}-${i}`}
                      onClick={() => setSelectedPlanet(p)}
                      onKeyDown={(e) => handleRowKeyDown(e, p)}
                      tabIndex={0}
                      role="button"
                      aria-label={`Simulate orbit for ${p.pl_name} orbiting ${p.hostname}`}
                      aria-pressed={isSelected}
                      className={isSelected ? 'exo-selected-row' : 'exo-data-row'}
                    >
                      <td className="exo-planet-name">{p.pl_name}</td>
                      <td>{p.hostname}</td>
                      <td>
                        <span className={`exo-method-badge exo-method-${getMethodClass(p.discoverymethod)}`}>
                          {p.discoverymethod}
                        </span>
                      </td>
                      <td className="exo-mono">{p.disc_year ?? '—'}</td>
                      <td className="exo-mono">{p.pl_orbper != null ? Number(p.pl_orbper).toFixed(2) : '—'}</td>
                      <td className="exo-mono">{p.pl_orbsmax != null ? Number(p.pl_orbsmax).toFixed(3) : '—'}</td>
                      <td className="exo-mono">{p.pl_rade != null ? Number(p.pl_rade).toFixed(2) : '—'}</td>
                      <td className="exo-mono">
                        {p.pl_bmasse != null ? Number(p.pl_bmasse).toLocaleString(undefined, { maximumFractionDigits: 1 }) : '—'}
                      </td>
                      <td className="exo-mono">{p.pl_eqt != null ? Math.round(p.pl_eqt) : '—'}</td>
                      <td className="exo-mono">{p.sy_dist != null ? Number(p.sy_dist).toFixed(1) : '—'}</td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </>
      )}

      {totalPages > 0 && (
        <div className="exo-pagination">
          <button
            type="button"
            disabled={page === 0}
            onClick={() => setPage((p) => p - 1)}
          >
            &larr; Previous
          </button>
          <span className="exo-mono">
            Page {page + 1} of {totalPages}
          </span>
          <button
            type="button"
            disabled={page + 1 >= totalPages}
            onClick={() => setPage((p) => p + 1)}
          >
            Next &rarr;
          </button>
        </div>
      )}

      <footer className="exo-credit">
        <InfoIcon size={14} />
        <span>
          Data courtesy of the{' '}
          <a
            href="https://exoplanetarchive.ipac.caltech.edu/"
            target="_blank"
            rel="noopener noreferrer"
            className="exo-credit-link"
          >
            NASA Exoplanet Archive (Caltech/IPAC)
            <ExternalLinkIcon size={12} />
          </a>{' '}
          &mdash; Planetary Systems Composite Parameters (<code>pscomppars</code>).
        </span>
      </footer>
    </div>
  );
}

export default Exoplanets;
