import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  ALL_BODIES_MAP,
  COMETS,
  DWARF_PLANETS,
  LINKABLE_BODY_IDS,
  MISSION_LABELS,
  PLANETS,
  PROBES,
  SPEED_PRESETS,
  SUN_DATA,
} from './solarSystemData';
import { formatSimulatedDate } from './orbitalMath';

const LAYER_CONFIG = [
  { key: 'orbits', label: 'Orbits' },
  { key: 'labels', label: 'Labels' },
  { key: 'moons', label: 'Moons' },
  { key: 'dwarfs', label: 'Dwarfs' },
  { key: 'asteroids', label: 'Asteroids' },
  { key: 'kuiper', label: 'Kuiper' },
  { key: 'comets', label: 'Comets' },
  { key: 'probes', label: 'Probes' },
];

export default function SolarSystemHUD({
  simRef,
  playing,
  speed,
  layers,
  selectedId,
  isFullscreen,
  onTogglePlay,
  onSpeedChange,
  onToggleLayer,
  onSelect,
  onResetView,
  onToggleFullscreen,
}) {
  const [dateReadout, setDateReadout] = useState('2025 Jan 01');
  const [liveTelemetry, setLiveTelemetry] = useState(null);
  const [layersOpen, setLayersOpen] = useState(false);

  // Throttled 10 Hz readout so R3F useFrame never calls setState
  useEffect(() => {
    const id = setInterval(() => {
      const { dateLabel } = formatSimulatedDate(simRef.current.time);
      setDateReadout(dateLabel);
      if (selectedId) {
        const entry = simRef.current.telemetry.get(selectedId);
        if (entry) {
          setLiveTelemetry({
            distanceAU: entry.distanceAU,
            speedKmS: entry.speedKmS,
            angleDeg: entry.angleDeg,
          });
        }
      } else {
        setLiveTelemetry(null);
      }
    }, 100);
    return () => clearInterval(id);
  }, [simRef, selectedId]);

  const selectedBody = selectedId ? ALL_BODIES_MAP.get(selectedId) : null;
  const parentBody = selectedBody?.parentId ? ALL_BODIES_MAP.get(selectedBody.parentId) : null;

  return (
    <div className="ss-hud">
      {/* Top Bar: Quick Jump & Layer Toggles */}
      <div className="ss-top-bar">
        <div className="ss-jump-wrap">
          <label htmlFor="ss-body-select" className="ss-sr-only">
            Focus celestial body
          </label>
          <select
            id="ss-body-select"
            className="ss-select"
            value={selectedId || ''}
            onChange={(e) => onSelect(e.target.value || null)}
          >
            <option value="">Overview (Solar System)</option>
            <option value="sun">{SUN_DATA.name}</option>
            <optgroup label="Planets">
              {PLANETS.map((p) => (
                <option key={p.id} value={p.id}>
                  {p.name} ({p.moons.length} {p.moons.length === 1 ? 'moon' : 'moons'})
                </option>
              ))}
            </optgroup>
            <optgroup label="Dwarf Planets">
              {DWARF_PLANETS.map((d) => (
                <option key={d.id} value={d.id}>
                  {d.name}
                </option>
              ))}
            </optgroup>
            <optgroup label="Comets">
              {COMETS.map((c) => (
                <option key={c.id} value={c.id}>
                  {c.name}
                </option>
              ))}
            </optgroup>
            <optgroup label="Deep-Space Probes">
              {PROBES.map((pr) => (
                <option key={pr.id} value={pr.id}>
                  {pr.name}
                </option>
              ))}
            </optgroup>
          </select>

          <button
            type="button"
            className="ss-icon-btn"
            onClick={onResetView}
            title="Reset camera view"
          >
            Reset
          </button>
          <button
            type="button"
            className="ss-icon-btn"
            onClick={onToggleFullscreen}
            title={isFullscreen ? 'Exit fullscreen' : 'Fullscreen'}
          >
            {isFullscreen ? 'Exit FS' : 'Fullscreen'}
          </button>
          <button
            type="button"
            className={`ss-icon-btn ss-layers-mobile-btn ${layersOpen ? 'active' : ''}`}
            onClick={() => setLayersOpen((o) => !o)}
            aria-expanded={layersOpen}
          >
            Layers
          </button>
        </div>

        <div className={`ss-layer-chips ${layersOpen ? 'open' : ''}`}>
          {LAYER_CONFIG.map(({ key, label }) => (
            <button
              key={key}
              type="button"
              className={`ss-chip ${layers[key] ? 'active' : ''}`}
              onClick={() => onToggleLayer(key)}
              aria-pressed={layers[key]}
            >
              {label}
            </button>
          ))}
        </div>
      </div>

      {/* Inspector Drawer */}
      {selectedBody && (
        <aside className="ss-inspector" aria-label={`${selectedBody.name} details`}>
          <div className="ss-inspector-header">
            <div>
              {parentBody && (
                <button
                  type="button"
                  className="ss-back-parent"
                  onClick={() => onSelect(parentBody.id)}
                >
                  &larr; Back to {parentBody.name}
                </button>
              )}
              <span
                className="ss-type-badge"
                style={{ '--ss-badge-color': selectedBody.accentColor || '#38bdf8' }}
              >
                {selectedBody.typeLabel}
              </span>
              <h3>{selectedBody.name}</h3>
            </div>
            <button
              type="button"
              className="ss-close-btn"
              onClick={() => onSelect(null)}
              aria-label="Close inspector"
            >
              &times;
            </button>
          </div>

          <div className="ss-inspector-body">
            <p className="ss-desc">{selectedBody.description}</p>

            {liveTelemetry && selectedBody.category !== 'star' && !selectedBody.parentId && (
              <div className="ss-live-grid">
                <div className="ss-live-cell">
                  <span className="ss-live-label">Sun Dist</span>
                  <span className="ss-live-val">
                    {liveTelemetry.distanceAU.toFixed(2)} AU
                  </span>
                </div>
                <div className="ss-live-cell">
                  <span className="ss-live-label">Orbital Vel</span>
                  <span className="ss-live-val">
                    {liveTelemetry.speedKmS.toFixed(1)} km/s
                  </span>
                </div>
                <div className="ss-live-cell">
                  <span className="ss-live-label">Anomaly</span>
                  <span className="ss-live-val">
                    {liveTelemetry.angleDeg.toFixed(0)}&deg;
                  </span>
                </div>
              </div>
            )}

            <div className="ss-stat-rows">
              {selectedBody.realDistanceLabel && (
                <div className="ss-stat-row">
                  <span>Distance</span>
                  <span>{selectedBody.realDistanceLabel}</span>
                </div>
              )}
              {selectedBody.diameterKm && (
                <div className="ss-stat-row">
                  <span>Diameter</span>
                  <span>{selectedBody.diameterKm}</span>
                </div>
              )}
              {selectedBody.orbitalPeriodLabel && (
                <div className="ss-stat-row">
                  <span>Orbital Period</span>
                  <span>{selectedBody.orbitalPeriodLabel}</span>
                </div>
              )}
              {selectedBody.rotationPeriodLabel && (
                <div className="ss-stat-row">
                  <span>Rotation</span>
                  <span>{selectedBody.rotationPeriodLabel}</span>
                </div>
              )}
              {selectedBody.axialTiltDeg !== undefined && (
                <div className="ss-stat-row">
                  <span>Axial Tilt</span>
                  <span>{Math.abs(selectedBody.axialTiltDeg).toFixed(1)}&deg;</span>
                </div>
              )}
              {selectedBody.temperatureLabel && (
                <div className="ss-stat-row">
                  <span>Temperature</span>
                  <span>{selectedBody.temperatureLabel}</span>
                </div>
              )}
              {selectedBody.moonsNote && (
                <div className="ss-stat-row">
                  <span>Satellites</span>
                  <span>{selectedBody.moonsNote}</span>
                </div>
              )}
            </div>

            {selectedBody.moons && selectedBody.moons.length > 0 && (
              <div className="ss-section">
                <h4>Simulated Moons ({selectedBody.moons.length})</h4>
                <div className="ss-moon-chips">
                  {selectedBody.moons.map((m) => (
                    <button
                      key={m.id}
                      type="button"
                      className="ss-moon-chip"
                      onClick={() => onSelect(m.id)}
                    >
                      <span
                        className="ss-moon-dot"
                        style={{ backgroundColor: m.accentColor }}
                      />
                      {m.name}
                    </button>
                  ))}
                </div>
              </div>
            )}

            {selectedBody.facts && selectedBody.facts.length > 0 && (
              <div className="ss-section">
                <h4>Key Facts</h4>
                <ul className="ss-facts">
                  {selectedBody.facts.map((fact, idx) => (
                    <li key={idx}>{fact}</li>
                  ))}
                </ul>
              </div>
            )}

            {selectedBody.missionIds && selectedBody.missionIds.length > 0 && (
              <div className="ss-section">
                <h4>Related Missions</h4>
                <div className="ss-moon-chips">
                  {selectedBody.missionIds.map((mid) => (
                    <Link key={mid} to={`/missions/${mid}`} className="ss-mission-link">
                      {MISSION_LABELS[mid] || mid}
                    </Link>
                  ))}
                </div>
              </div>
            )}

            {LINKABLE_BODY_IDS.has(selectedBody.id) && (
              <Link to={`/celestial-bodies/${selectedBody.id}`} className="btn btn-primary ss-profile-cta">
                Open Full Profile &rarr;
              </Link>
            )}
          </div>
        </aside>
      )}

      {/* Bottom Time Control Dock */}
      <div className="ss-time-dock">
        <button
          type="button"
          className={`ss-play-btn ${playing ? 'playing' : ''}`}
          onClick={onTogglePlay}
          aria-label={playing ? 'Pause simulation' : 'Play simulation'}
          title="Play / Pause (Space)"
        >
          {playing ? 'Pause' : 'Play'}
        </button>

        <div className="ss-speed-presets" role="group" aria-label="Simulation speed presets">
          {SPEED_PRESETS.map((preset) => (
            <button
              key={preset}
              type="button"
              className={`ss-speed-btn ${Math.abs(speed - preset) < 0.05 ? 'active' : ''}`}
              onClick={() => onSpeedChange(preset)}
            >
              {preset}&times;
            </button>
          ))}
        </div>

        <div className="ss-speed-slider-wrap">
          <label htmlFor="ss-speed-range" className="ss-sr-only">
            Fine simulation speed
          </label>
          <input
            id="ss-speed-range"
            type="range"
            min="0.1"
            max="100"
            step="0.1"
            value={speed}
            onChange={(e) => onSpeedChange(parseFloat(e.target.value))}
          />
          <span className="ss-speed-val">{speed.toFixed(speed < 10 ? 1 : 0)}&times;</span>
        </div>

        <div className="ss-epoch" title="Simulated orbital clock">
          <span className="ss-epoch-label">SIM</span>
          <span className="ss-epoch-date">{dateReadout}</span>
        </div>
      </div>

      {!selectedBody && (
        <div className="ss-hint">
          Drag to orbit &middot; Scroll to zoom &middot; Click any planet, moon, comet, or probe &middot; Space to pause
        </div>
      )}
    </div>
  );
}
