import { useState, useEffect, useCallback, useMemo } from 'react';
import { getNearEarthObjects } from '../services/nasaApi';
import useSEO from '../hooks/useSEO';
import LoadingSpinner from '../components/LoadingSpinner/LoadingSpinner';
import ErrorMessage from '../components/ErrorMessage/ErrorMessage';
import {
  AlertTriangleIcon,
  ShieldCheckIcon,
  OrbitIcon,
  SatelliteIcon,
} from '../components/Icons/Icons';
import '../styles/Asteroids.css';

function formatDate(date) {
  return date.toISOString().split('T')[0];
}

function getThreatLevel(asteroid) {
  if (!asteroid.is_potentially_hazardous_asteroid) return 'safe';
  const dist = parseFloat(asteroid.close_approach_data[0]?.miss_distance?.lunar || 999);
  if (dist < 5) return 'high';
  if (dist < 20) return 'medium';
  return 'low';
}

function Asteroids() {
  useSEO({
    title: 'Near-Earth Asteroid Radar & Tracker',
    description:
      'Track near-Earth asteroids and monitor orbital approaches within lunar distances using live NASA NeoWS data with AstroView.',
    canonicalUrl: 'https://astroview-space.vercel.app/asteroids',
  });

  const [startDate, setStartDate] = useState(() => formatDate(new Date()));
  const [endDate, setEndDate] = useState(() => {
    const d = new Date();
    d.setDate(d.getDate() + 3);
    return formatDate(d);
  });
  const [asteroids, setAsteroids] = useState([]);
  const [stats, setStats] = useState(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState(null);
  const [sortBy, setSortBy] = useState('date');
  const [selectedRadarAsteroid, setSelectedRadarAsteroid] = useState(null);

  const fetchData = useCallback(
    async (signal) => {
      setLoading(true);
      setError(null);
      try {
        const data = await getNearEarthObjects(startDate, endDate);
        if (signal?.cancelled) return;
        const allAsteroids = [];
        Object.entries(data.near_earth_objects || {}).forEach(([date, objects]) => {
          objects.forEach((obj) => {
            allAsteroids.push({ ...obj, close_approach_date: date });
          });
        });
        setAsteroids(allAsteroids);
        setStats({
          total: data.element_count ?? allAsteroids.length,
          hazardous: allAsteroids.filter((a) => a.is_potentially_hazardous_asteroid).length,
        });
        setSelectedRadarAsteroid(null);
      } catch (err) {
        if (signal?.cancelled) return;
        setError(err.message);
      } finally {
        if (!signal?.cancelled) {
          setLoading(false);
        }
      }
    },
    [startDate, endDate]
  );

  useEffect(() => {
    const signal = { cancelled: false };
    fetchData(signal);
    return () => {
      signal.cancelled = true;
    };
  }, [fetchData]);

  const sorted = useMemo(() => {
    return [...asteroids].sort((a, b) => {
      if (sortBy === 'size') {
        return (
          b.estimated_diameter.kilometers.estimated_diameter_max -
          a.estimated_diameter.kilometers.estimated_diameter_max
        );
      }
      if (sortBy === 'distance') {
        return (
          parseFloat(a.close_approach_data[0]?.miss_distance?.kilometers || 0) -
          parseFloat(b.close_approach_data[0]?.miss_distance?.kilometers || 0)
        );
      }
      if (sortBy === 'velocity') {
        return (
          parseFloat(b.close_approach_data[0]?.relative_velocity?.kilometers_per_hour || 0) -
          parseFloat(a.close_approach_data[0]?.relative_velocity?.kilometers_per_hour || 0)
        );
      }
      return a.close_approach_date.localeCompare(b.close_approach_date);
    });
  }, [asteroids, sortBy]);

  const maxLD = 30;
  const radarRadius = 210;

  const getRadarCoords = (asteroid) => {
    const approach = asteroid.close_approach_data[0] || {};
    const missDistLD = parseFloat(approach.miss_distance?.lunar || 0);
    const idHash = asteroid.id.split('').reduce((acc, char) => acc + char.charCodeAt(0), 0);
    const angle = (idHash % 360) * (Math.PI / 180);
    const distanceFactor = Math.min(missDistLD / maxLD, 1);
    const distance = 22 + distanceFactor * (radarRadius - 22);
    return {
      x: 250 + Math.cos(angle) * distance,
      y: 250 + Math.sin(angle) * distance,
      dist: missDistLD,
    };
  };

  const focusAsteroidCard = (asteroid) => {
    setSelectedRadarAsteroid(asteroid);
    const cardElement = document.getElementById(`ast-card-${asteroid.id}`);
    if (cardElement) {
      cardElement.scrollIntoView({ behavior: 'smooth', block: 'center' });
    }
  };

  return (
    <div className="ast-page">
      <header className="ast-hero">
        <p className="ast-eyebrow">
          <OrbitIcon size={15} />
          <span>Planetary Defense Monitor</span>
        </p>
        <h1>Near-Earth Asteroid Tracker</h1>
        <p className="ast-subtitle">
          Monitor close approaches of near-Earth objects within 30 Lunar Distances using NASA NeoWS telemetry.
        </p>
      </header>

      <div className="ast-controls">
        <div className="ast-date-range">
          <div className="ast-date-field">
            <label htmlFor="ast-neo-start">Start Date</label>
            <input
              id="ast-neo-start"
              type="date"
              value={startDate}
              onChange={(e) => setStartDate(e.target.value)}
            />
          </div>
          <div className="ast-date-field">
            <label htmlFor="ast-neo-end">End Date</label>
            <input
              id="ast-neo-end"
              type="date"
              value={endDate}
              onChange={(e) => setEndDate(e.target.value)}
            />
          </div>
        </div>

        <div className="ast-sort-controls" role="group" aria-labelledby="ast-sort-label">
          <span id="ast-sort-label" className="ast-sort-label">Sort by</span>
          <div className="ast-sort-buttons">
            {['date', 'size', 'distance', 'velocity'].map((s) => (
              <button
                key={s}
                type="button"
                className={`ast-sort-btn ${sortBy === s ? 'ast-active' : ''}`}
                onClick={() => setSortBy(s)}
                aria-pressed={sortBy === s}
              >
                {s.charAt(0).toUpperCase() + s.slice(1)}
              </button>
            ))}
          </div>
        </div>
      </div>

      {stats && (
        <section className="ast-stats" aria-label="Asteroid tracking summary">
          <div className="ast-stat-card">
            <span className="ast-stat-value">{stats.total}</span>
            <span className="ast-stat-label">Total Objects Tracked</span>
          </div>
          <div className="ast-stat-card ast-stat-hazardous">
            <span className="ast-stat-value">{stats.hazardous}</span>
            <span className="ast-stat-label">Potentially Hazardous</span>
          </div>
          <div className="ast-stat-card ast-stat-safe">
            <span className="ast-stat-value">{Math.max(stats.total - stats.hazardous, 0)}</span>
            <span className="ast-stat-label">Nominal Approaches</span>
          </div>
        </section>
      )}

      {loading && <LoadingSpinner message="Scanning near-Earth orbital corridors..." />}
      {error && <ErrorMessage message={error} onRetry={() => fetchData()} />}

      {!loading && !error && asteroids.length > 0 && (
        <section className="ast-radar-section" aria-label="Visual radar map">
          <div className="ast-radar-heading">
            <h2>Visual Radar Map</h2>
            <p className="ast-radar-subtitle">
              Scanning orbital paths within 30 Lunar Distances (LD) from Earth
            </p>
          </div>

          <div className="ast-radar-dashboard">
            <div className="ast-radar-canvas-container">
              {/* Positioned wrapper so the CSS sweep overlay sits outside the SVG */}
              <div className="ast-radar-stage">
                <div className="ast-radar-sweep-effect" aria-hidden="true" />
                <svg
                  viewBox="0 0 500 500"
                  className="ast-radar-svg"
                  role="img"
                  aria-label="Concentric radar chart showing asteroid miss distances in lunar distances from Earth"
                >
                  {/* Concentric radar range lines */}
                  <circle cx="250" cy="250" r="210" fill="none" stroke="rgba(56, 189, 248, 0.24)" strokeWidth="1" />
                  <circle cx="250" cy="250" r="140" fill="none" stroke="rgba(56, 189, 248, 0.2)" strokeWidth="1" />
                  <circle cx="250" cy="250" r="70" fill="none" stroke="rgba(56, 189, 248, 0.2)" strokeWidth="1" />
                  <circle
                    cx="250"
                    cy="250"
                    r="28"
                    fill="none"
                    stroke="rgba(255, 77, 90, 0.45)"
                    strokeWidth="1"
                    strokeDasharray="4,4"
                  />

                  {/* Crosshair axes */}
                  <line x1="250" y1="20" x2="250" y2="480" stroke="rgba(56, 189, 248, 0.12)" strokeWidth="1" />
                  <line x1="20" y1="250" x2="480" y2="250" stroke="rgba(56, 189, 248, 0.12)" strokeWidth="1" />

                  {/* High-contrast range markers */}
                  <text x="250" y="31" fill="#9ec5ff" fontSize="10" fontFamily="JetBrains Mono, monospace" textAnchor="middle">
                    30 LD (11.5M km)
                  </text>
                  <text x="250" y="102" fill="#8ea3be" fontSize="10" fontFamily="JetBrains Mono, monospace" textAnchor="middle">
                    20 LD
                  </text>
                  <text x="250" y="172" fill="#8ea3be" fontSize="10" fontFamily="JetBrains Mono, monospace" textAnchor="middle">
                    10 LD
                  </text>
                  <text x="250" y="242" fill="#ff858f" fontSize="9" fontFamily="JetBrains Mono, monospace" textAnchor="middle">
                    3 LD
                  </text>

                  {/* Earth at center */}
                  <g>
                    <circle cx="250" cy="250" r="12" fill="rgba(56, 189, 248, 0.2)" className="ast-earth-pulse" />
                    <circle cx="250" cy="250" r="5.5" fill="#38bdf8" />
                    <text
                      x="250"
                      y="272"
                      fill="#7dd3fc"
                      fontSize="10"
                      fontWeight="700"
                      fontFamily="JetBrains Mono, monospace"
                      textAnchor="middle"
                    >
                      EARTH
                    </text>
                  </g>

                  {/* Plotted asteroid vectors */}
                  {sorted.map((asteroid) => {
                    const coords = getRadarCoords(asteroid);
                    const threat = getThreatLevel(asteroid);
                    const isSelected = selectedRadarAsteroid?.id === asteroid.id;
                    const cleanName = asteroid.name.replace(/[()]/g, '');

                    let markerColor = '#10b981';
                    if (threat === 'high') markerColor = '#ff4d5a';
                    else if (threat === 'medium') markerColor = '#f5a623';
                    else if (threat === 'low') markerColor = '#38bdf8';

                    return (
                      <g
                        key={asteroid.id}
                        role="button"
                        tabIndex={0}
                        aria-label={`${cleanName}, ${coords.dist.toFixed(1)} lunar distances, ${threat} hazard`}
                        className="ast-radar-dot-group"
                        onMouseEnter={() => setSelectedRadarAsteroid(asteroid)}
                        onFocus={() => setSelectedRadarAsteroid(asteroid)}
                        onClick={() => focusAsteroidCard(asteroid)}
                        onKeyDown={(e) => {
                          if (e.key === 'Enter' || e.key === ' ') {
                            e.preventDefault();
                            focusAsteroidCard(asteroid);
                          }
                        }}
                      >
                        {isSelected && (
                          <circle
                            cx={coords.x}
                            cy={coords.y}
                            r="12"
                            fill="none"
                            stroke={markerColor}
                            strokeWidth="1.5"
                            className="ast-radar-marker-pulse"
                          />
                        )}
                        <circle
                          cx={coords.x}
                          cy={coords.y}
                          r="8"
                          fill="none"
                          stroke={markerColor}
                          strokeWidth="0.75"
                          opacity="0.35"
                        />
                        <circle
                          cx={coords.x}
                          cy={coords.y}
                          r={isSelected ? 5.5 : 4.2}
                          fill={markerColor}
                          className={threat === 'high' ? 'ast-pulsing-danger-dot' : ''}
                        />
                      </g>
                    );
                  })}
                </svg>
              </div>
            </div>

            <div className="ast-radar-details-panel">
              {selectedRadarAsteroid ? (
                <div className="ast-radar-detail-content">
                  <div className="ast-panel-header">
                    <span className={`ast-detail-tag ast-level-${getThreatLevel(selectedRadarAsteroid)}`}>
                      {getThreatLevel(selectedRadarAsteroid).toUpperCase()} HAZARD
                    </span>
                    <h3>{selectedRadarAsteroid.name.replace(/[()]/g, '')}</h3>
                  </div>

                  <div className="ast-detail-rows">
                    <div className="ast-panel-row">
                      <span className="ast-panel-label">Miss Distance</span>
                      <span className="ast-panel-val">
                        {parseFloat(
                          selectedRadarAsteroid.close_approach_data[0]?.miss_distance?.kilometers || 0
                        ).toLocaleString(undefined, { maximumFractionDigits: 0 })}{' '}
                        km
                      </span>
                    </div>
                    <div className="ast-panel-row">
                      <span className="ast-panel-label">Lunar Distance</span>
                      <span className="ast-panel-val ast-panel-val-accent">
                        {parseFloat(
                          selectedRadarAsteroid.close_approach_data[0]?.miss_distance?.lunar || 0
                        ).toFixed(2)}{' '}
                        LD
                      </span>
                    </div>
                    <div className="ast-panel-row">
                      <span className="ast-panel-label">Estimated Diameter</span>
                      <span className="ast-panel-val">
                        {selectedRadarAsteroid.estimated_diameter.meters.estimated_diameter_min.toFixed(0)} &ndash;{' '}
                        {selectedRadarAsteroid.estimated_diameter.meters.estimated_diameter_max.toFixed(0)} m
                      </span>
                    </div>
                    <div className="ast-panel-row">
                      <span className="ast-panel-label">Relative Velocity</span>
                      <span className="ast-panel-val">
                        {parseFloat(
                          selectedRadarAsteroid.close_approach_data[0]?.relative_velocity?.kilometers_per_hour || 0
                        ).toLocaleString(undefined, { maximumFractionDigits: 0 })}{' '}
                        km/h
                      </span>
                    </div>
                    <div className="ast-panel-row">
                      <span className="ast-panel-label">Closest Approach</span>
                      <span className="ast-panel-val">{selectedRadarAsteroid.close_approach_date}</span>
                    </div>
                  </div>

                  {selectedRadarAsteroid.is_potentially_hazardous_asteroid ? (
                    <div className="ast-panel-warning-box">
                      <AlertTriangleIcon size={16} />
                      <span>Potentially Hazardous Space Object</span>
                    </div>
                  ) : (
                    <div className="ast-panel-safe-box">
                      <ShieldCheckIcon size={16} />
                      <span>Nominal Flyby Trajectory</span>
                    </div>
                  )}

                  <p className="ast-panel-action-hint">
                    Click or press Enter on a target dot to jump to its telemetry card below.
                  </p>
                </div>
              ) : (
                <div className="ast-radar-placeholder">
                  <div className="ast-scanner-line" aria-hidden="true" />
                  <SatelliteIcon size={30} className="ast-standby-icon" />
                  <p className="ast-standby-title">Scanner Standby</p>
                  <span>
                    Hover, focus, or click any orbital vector dot to lock coordinates and inspect close-approach telemetry.
                  </span>
                </div>
              )}
            </div>
          </div>
        </section>
      )}

      {!loading && !error && (
        <div className="ast-list">
          {sorted.map((asteroid) => {
            const approach = asteroid.close_approach_data[0] || {};
            const diamMin = asteroid.estimated_diameter.meters.estimated_diameter_min.toFixed(1);
            const diamMax = asteroid.estimated_diameter.meters.estimated_diameter_max.toFixed(1);
            const threat = getThreatLevel(asteroid);

            return (
              <article
                key={asteroid.id}
                id={`ast-card-${asteroid.id}`}
                className={`ast-card ast-threat-${threat} ${
                  selectedRadarAsteroid?.id === asteroid.id ? 'ast-highlighted-card' : ''
                }`}
              >
                <div className="ast-card-header">
                  <h3>{asteroid.name.replace(/[()]/g, '')}</h3>
                  <span className={`ast-threat-badge ast-level-${threat}`}>
                    {threat.toUpperCase()}
                  </span>
                </div>
                <div className="ast-card-details">
                  <div className="ast-detail">
                    <span className="ast-detail-label">Diameter</span>
                    <span className="ast-detail-value">
                      {diamMin} &ndash; {diamMax} m
                    </span>
                  </div>
                  <div className="ast-detail">
                    <span className="ast-detail-label">Miss Distance</span>
                    <span className="ast-detail-value">
                      {parseFloat(approach.miss_distance?.kilometers || 0).toLocaleString(undefined, {
                        maximumFractionDigits: 0,
                      })}{' '}
                      km
                    </span>
                  </div>
                  <div className="ast-detail">
                    <span className="ast-detail-label">Velocity</span>
                    <span className="ast-detail-value">
                      {parseFloat(approach.relative_velocity?.kilometers_per_hour || 0).toLocaleString(undefined, {
                        maximumFractionDigits: 0,
                      })}{' '}
                      km/h
                    </span>
                  </div>
                  <div className="ast-detail">
                    <span className="ast-detail-label">Approach Date</span>
                    <span className="ast-detail-value">{asteroid.close_approach_date}</span>
                  </div>
                  <div className="ast-detail">
                    <span className="ast-detail-label">Lunar Distance</span>
                    <span className="ast-detail-value">
                      {parseFloat(approach.miss_distance?.lunar || 0).toFixed(2)} LD
                    </span>
                  </div>
                </div>
                {asteroid.is_potentially_hazardous_asteroid && (
                  <div className="ast-hazard-warning">
                    <AlertTriangleIcon size={15} />
                    <span>Potentially Hazardous Asteroid</span>
                  </div>
                )}
              </article>
            );
          })}
        </div>
      )}
    </div>
  );
}

export default Asteroids;
