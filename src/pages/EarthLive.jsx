import { useState, useEffect, useRef, useMemo, useCallback } from 'react';
import L from 'leaflet';
import 'leaflet/dist/leaflet.css';
import { getEPICEarth, getEONETEvents } from '../services/nasaApi';
import useSEO from '../hooks/useSEO';
import LoadingSpinner from '../components/LoadingSpinner/LoadingSpinner';
import ErrorMessage from '../components/ErrorMessage/ErrorMessage';
import {
  GlobeIcon,
  CameraIcon,
  AlertTriangleIcon,
  ExternalLinkIcon,
  InfoIcon,
  FlameIcon,
  WaveIcon,
} from '../components/Icons/Icons';
import '../styles/EarthLive.css';

const EVENT_CATEGORIES = [
  { id: '', label: 'All Events', color: '#38bdf8' },
  { id: 'wildfires', label: 'Wildfires', color: '#ff4d5a' },
  { id: 'severeStorms', label: 'Severe Storms', color: '#f5a623' },
  { id: 'volcanoes', label: 'Volcanoes', color: '#f97316' },
  { id: 'seaLakeIce', label: 'Sea & Lake Ice', color: '#38bdf8' },
  { id: 'floods', label: 'Floods', color: '#10b981' },
];

const CATEGORY_COLOR_MAP = {
  wildfires: '#ff4d5a',
  severeStorms: '#f5a623',
  volcanoes: '#f97316',
  seaLakeIce: '#38bdf8',
  floods: '#10b981',
  snow: '#cbd5e1',
  drought: '#eab308',
  landslides: '#d97706',
};

const EARTH_TILE_LAYERS = {
  dark: {
    label: 'Dark Canvas',
    base: 'https://server.arcgisonline.com/ArcGIS/rest/services/Canvas/World_Dark_Gray_Base/MapServer/tile/{z}/{y}/{x}',
    ref: 'https://server.arcgisonline.com/ArcGIS/rest/services/Canvas/World_Dark_Gray_Reference/MapServer/tile/{z}/{y}/{x}',
    maxZoom: 16,
    attribution: 'Tiles &copy; Esri &mdash; Esri, DeLorme, NAVTEQ',
  },
  imagery: {
    label: 'Satellite Imagery',
    base: 'https://server.arcgisonline.com/ArcGIS/rest/services/World_Imagery/MapServer/tile/{z}/{y}/{x}',
    ref: null,
    maxZoom: 18,
    attribution: 'Tiles &copy; Esri &mdash; Source: Esri, Maxar, Earthstar Geographics',
  },
};

function getCategoryColor(categoryId) {
  return CATEGORY_COLOR_MAP[categoryId] || '#94a3b8';
}

function escapeHtml(text) {
  return String(text ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

function vectorMagnitudeKm(pos) {
  if (!pos || !Number.isFinite(Number(pos.x)) || !Number.isFinite(Number(pos.y)) || !Number.isFinite(Number(pos.z))) {
    return null;
  }
  const x = Number(pos.x);
  const y = Number(pos.y);
  const z = Number(pos.z);
  return Math.sqrt(x * x + y * y + z * z);
}

function formatEPICDate(dateStr) {
  if (!dateStr) return 'Unknown UTC';
  const iso = dateStr.replace(' ', 'T') + (dateStr.endsWith('Z') ? '' : 'Z');
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return dateStr;
  return d.toUTCString().replace('GMT', 'UTC');
}

function PlayIcon({ size = 16 }) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" fill="currentColor" aria-hidden="true">
      <polygon points="6 4 20 12 6 20 6 4" />
    </svg>
  );
}

function PauseIcon({ size = 16 }) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" fill="currentColor" aria-hidden="true">
      <rect x="6" y="4" width="4" height="16" rx="1" />
      <rect x="14" y="4" width="4" height="16" rx="1" />
    </svg>
  );
}

function EarthLive() {
  useSEO({
    title: 'Earth Live — DSCOVR EPIC Imagery & EONET Natural Events',
    description:
      'View full-disk Earth rotations from NASA DSCOVR EPIC at the Sun-Earth L1 point and explore live wildfires, severe storms, volcanoes, and ice events via NASA EONET v3.',
    canonicalUrl: 'https://astroview-space.vercel.app/earth',
  });

  // BreadcrumbList JSON-LD
  useEffect(() => {
    const scriptId = 'astroview-earth-breadcrumb-ld';
    const existing = document.getElementById(scriptId);
    if (existing) existing.remove();

    const script = document.createElement('script');
    script.id = scriptId;
    script.type = 'application/ld+json';
    script.textContent = JSON.stringify({
      '@context': 'https://schema.org',
      '@type': 'BreadcrumbList',
      itemListElement: [
        { '@type': 'ListItem', position: 1, name: 'Home', item: 'https://astroview-space.vercel.app/' },
        { '@type': 'ListItem', position: 2, name: 'Earth Live', item: 'https://astroview-space.vercel.app/earth' },
      ],
    });
    document.head.appendChild(script);
    return () => {
      script.remove();
    };
  }, []);

  // ---- EPIC State ----
  const [epicMode, setEpicMode] = useState('natural');
  const [epicFrames, setEpicFrames] = useState([]);
  const [epicIndex, setEpicIndex] = useState(0);
  const [epicPlaying, setEpicPlaying] = useState(false);
  const [epicLoading, setEpicLoading] = useState(true);
  const [epicError, setEpicError] = useState(null);
  const [epicImgFailed, setEpicImgFailed] = useState(false);

  // ---- EONET State ----
  const [categoryFilter, setCategoryFilter] = useState('');
  const [mapStyle, setMapStyle] = useState('dark');
  const [events, setEvents] = useState([]);
  const [eventsLoading, setEventsLoading] = useState(true);
  const [eventsError, setEventsError] = useState(null);
  const [selectedEventId, setSelectedEventId] = useState(null);

  const mapContainerRef = useRef(null);
  const mapRef = useRef(null);
  const baseLayerRef = useRef(null);
  const refLayerRef = useRef(null);
  const markersLayerRef = useRef(null);
  const markerByIdRef = useRef(new Map());

  // Load EPIC frames when mode switches
  const fetchEPIC = useCallback(async (mode) => {
    setEpicLoading(true);
    setEpicError(null);
    setEpicPlaying(false);
    setEpicImgFailed(false);
    try {
      const frames = await getEPICEarth(mode);
      setEpicFrames(frames);
      setEpicIndex(frames.length > 0 ? frames.length - 1 : 0);
    } catch (err) {
      setEpicFrames([]);
      setEpicError(err.message || 'NASA EPIC imagery is temporarily unavailable.');
    } finally {
      setEpicLoading(false);
    }
  }, []);

  useEffect(() => {
    fetchEPIC(epicMode);
  }, [epicMode, fetchEPIC]);

  // EPIC time-lapse timer
  useEffect(() => {
    if (!epicPlaying || epicFrames.length < 2) return undefined;
    const id = setInterval(() => {
      setEpicImgFailed(false);
      setEpicIndex((prev) => (prev + 1) % epicFrames.length);
    }, 900);
    return () => clearInterval(id);
  }, [epicPlaying, epicFrames.length]);

  const activeFrame = epicFrames[epicIndex] || null;
  const dscovrDistanceKm = useMemo(() => vectorMagnitudeKm(activeFrame?.dscovrPosition), [activeFrame]);
  const sunDistanceKm = useMemo(() => vectorMagnitudeKm(activeFrame?.sunPosition), [activeFrame]);

  // Load EONET events
  const fetchEvents = useCallback(async (category) => {
    setEventsLoading(true);
    setEventsError(null);
    setSelectedEventId(null);
    try {
      const result = await getEONETEvents({ status: 'open', limit: 60, category });
      setEvents(result.events || []);
    } catch (err) {
      setEvents([]);
      setEventsError(err.message || 'Unable to load NASA EONET live events.');
    } finally {
      setEventsLoading(false);
    }
  }, []);

  useEffect(() => {
    fetchEvents(categoryFilter);
  }, [categoryFilter, fetchEvents]);

  const plottableEvents = useMemo(
    () => events.filter((ev) => Number.isFinite(ev.lat) && Number.isFinite(ev.lng)),
    [events]
  );

  // Initialize Leaflet map once
  useEffect(() => {
    if (!mapContainerRef.current || mapRef.current) return undefined;

    const map = L.map(mapContainerRef.current, {
      center: [20, 0],
      zoom: 2,
      minZoom: 2,
      maxZoom: 12,
      worldCopyJump: true,
      attributionControl: true,
      zoomControl: true,
    });

    map.attributionControl.setPrefix(false);
    markersLayerRef.current = L.layerGroup().addTo(map);
    mapRef.current = map;

    const markerMap = markerByIdRef.current;
    return () => {
      map.remove();
      mapRef.current = null;
      baseLayerRef.current = null;
      refLayerRef.current = null;
      markersLayerRef.current = null;
      markerMap.clear();
    };
  }, []);

  // Update basemap tiles when mapStyle changes
  useEffect(() => {
    const map = mapRef.current;
    if (!map) return;

    const layerCfg = EARTH_TILE_LAYERS[mapStyle] || EARTH_TILE_LAYERS.dark;

    if (baseLayerRef.current) {
      map.removeLayer(baseLayerRef.current);
      baseLayerRef.current = null;
    }
    if (refLayerRef.current) {
      map.removeLayer(refLayerRef.current);
      refLayerRef.current = null;
    }

    baseLayerRef.current = L.tileLayer(layerCfg.base, {
      maxZoom: layerCfg.maxZoom,
      attribution: `${layerCfg.attribution} | Events: NASA EONET v3`,
    }).addTo(map);

    if (layerCfg.ref) {
      refLayerRef.current = L.tileLayer(layerCfg.ref, {
        maxZoom: layerCfg.maxZoom,
      }).addTo(map);
    }
  }, [mapStyle]);

  // Sync EONET markers onto Leaflet map
  useEffect(() => {
    const group = markersLayerRef.current;
    if (!group) return;

    group.clearLayers();
    markerByIdRef.current.clear();

    plottableEvents.forEach((ev) => {
      const catId = ev.primaryCategory?.id || 'other';
      const color = getCategoryColor(catId);
      const sourceUrl = ev.sources?.[0]?.url || '';
      const magText =
        ev.magnitudeValue != null
          ? `${ev.magnitudeValue} ${ev.magnitudeUnit || ''}`.trim()
          : '';

      const marker = L.circleMarker([ev.lat, ev.lng], {
        radius: ev.id === selectedEventId ? 9 : 6.5,
        fillColor: color,
        color: ev.id === selectedEventId ? '#ffffff' : '#03050a',
        weight: ev.id === selectedEventId ? 2 : 1.5,
        opacity: 1,
        fillOpacity: 0.88,
      });

      const popupHtml = `
        <div class="earth-popup">
          <div class="earth-popup-cat" style="color:${color}">${escapeHtml(ev.primaryCategory?.title || 'Natural Event')}</div>
          <div class="earth-popup-title">${escapeHtml(ev.title)}</div>
          <div class="earth-popup-meta">
            ${ev.date ? `<div><strong>Updated:</strong> ${escapeHtml(new Date(ev.date).toUTCString().replace('GMT', 'UTC'))}</div>` : ''}
            <div><strong>Coords:</strong> ${ev.lat.toFixed(2)}°, ${ev.lng.toFixed(2)}°</div>
            ${magText ? `<div><strong>Magnitude:</strong> ${escapeHtml(magText)}</div>` : ''}
          </div>
          ${sourceUrl ? `<a class="earth-popup-link" href="${escapeHtml(sourceUrl)}" target="_blank" rel="noopener noreferrer">NASA Source Record</a>` : ''}
        </div>
      `;

      marker.bindPopup(popupHtml);
      marker.on('click', () => setSelectedEventId(ev.id));
      marker.addTo(group);
      markerByIdRef.current.set(ev.id, marker);
    });
  }, [plottableEvents, selectedEventId]);

  const handleSelectEvent = (ev) => {
    setSelectedEventId(ev.id);
    const map = mapRef.current;
    const marker = markerByIdRef.current.get(ev.id);
    if (map && Number.isFinite(ev.lat) && Number.isFinite(ev.lng)) {
      map.flyTo([ev.lat, ev.lng], Math.max(map.getZoom(), 5), { duration: 0.8 });
      if (marker) {
        setTimeout(() => marker.openPopup(), 350);
      }
    }
  };

  return (
    <div className="earth-page">
      <header className="earth-hero">
        <div className="earth-eyebrow">
          <GlobeIcon size={15} />
          <span>Planetary Observation Deck</span>
        </div>
        <h1>Earth Live Observatory</h1>
        <p className="earth-subtitle">
          Full-disk Earth imagery from NASA&apos;s DSCOVR EPIC camera at L1 paired with live global natural events from NASA EONET v3.
        </p>
      </header>

      {/* Section 1: NASA DSCOVR EPIC */}
      <section className="earth-section earth-epic-card" aria-labelledby="earth-epic-heading">
        <div className="earth-section-head">
          <div>
            <h2 id="earth-epic-heading">
              <CameraIcon size={19} />
              <span>DSCOVR EPIC Full-Disk Imagery</span>
            </h2>
            <p className="earth-section-desc">
              Near-real-time sunlit Earth photographs captured ~1.5 million km away at the Sun-Earth L1 Lagrange point.
            </p>
          </div>

          <div className="earth-mode-toggle" role="group" aria-label="EPIC imagery color mode">
            <button
              type="button"
              className={`earth-toggle-btn ${epicMode === 'natural' ? 'active' : ''}`}
              onClick={() => setEpicMode('natural')}
            >
              Natural Color
            </button>
            <button
              type="button"
              className={`earth-toggle-btn ${epicMode === 'enhanced' ? 'active' : ''}`}
              onClick={() => setEpicMode('enhanced')}
            >
              Enhanced Color
            </button>
          </div>
        </div>

        {epicLoading && <LoadingSpinner message="Retrieving latest DSCOVR EPIC frames..." />}

        {!epicLoading && (epicError || epicFrames.length === 0) && (
          <div className="earth-unavailable">
            <AlertTriangleIcon size={22} />
            <h3>EPIC Imagery Temporarily Unavailable</h3>
            <p>
              {epicError || 'No recent full-disk imagery frames were returned by NASA EPIC for this mode.'}
            </p>
            <button type="button" className="earth-action-btn" onClick={() => fetchEPIC(epicMode)}>
              Retry Connection
            </button>
          </div>
        )}

        {!epicLoading && !epicError && activeFrame && (
          <div className="earth-epic-grid">
            <div className="earth-epic-stage">
              <div className="earth-epic-frame">
                {epicImgFailed ? (
                  <div className="earth-epic-img-fallback">
                    <GlobeIcon size={40} />
                    <span>Frame preview unavailable from NASA archive.</span>
                  </div>
                ) : (
                  <img
                    src={activeFrame.thumbUrl || activeFrame.imageUrl}
                    alt={`Earth ${epicMode} view captured ${activeFrame.date} UTC by DSCOVR EPIC`}
                    className="earth-epic-img"
                    onError={() => setEpicImgFailed(true)}
                  />
                )}
              </div>

              <div className="earth-scrubber-bar">
                <button
                  type="button"
                  className={`earth-play-btn ${epicPlaying ? 'playing' : ''}`}
                  onClick={() => setEpicPlaying((p) => !p)}
                  disabled={epicFrames.length < 2}
                  aria-label={epicPlaying ? 'Pause Earth rotation timelapse' : 'Play Earth rotation timelapse'}
                >
                  {epicPlaying ? <PauseIcon size={14} /> : <PlayIcon size={14} />}
                  <span>{epicPlaying ? 'Pause' : 'Play'}</span>
                </button>

                <label htmlFor="earth-epic-scrubber" className="earth-sr-only">
                  Select EPIC Earth image frame
                </label>
                <input
                  id="earth-epic-scrubber"
                  type="range"
                  min={0}
                  max={Math.max(0, epicFrames.length - 1)}
                  value={epicIndex}
                  onChange={(e) => {
                    setEpicPlaying(false);
                    setEpicImgFailed(false);
                    setEpicIndex(Number(e.target.value));
                  }}
                  className="earth-scrubber"
                />

                <span className="earth-frame-counter earth-mono">
                  {epicIndex + 1} / {epicFrames.length}
                </span>
              </div>
            </div>

            <aside className="earth-epic-telemetry">
              <div className="earth-telemetry-label">Active Frame Telemetry</div>
              <p className="earth-telemetry-caption">{activeFrame.caption}</p>

              <dl className="earth-telemetry-list">
                <div className="earth-telemetry-item">
                  <dt>Capture Time</dt>
                  <dd className="earth-mono">{formatEPICDate(activeFrame.date)}</dd>
                </div>
                {activeFrame.centroid && (
                  <div className="earth-telemetry-item">
                    <dt>Sub-Solar Centroid</dt>
                    <dd className="earth-mono">
                      {Number(activeFrame.centroid.lat).toFixed(2)}°, {Number(activeFrame.centroid.lon).toFixed(2)}°
                    </dd>
                  </div>
                )}
                {dscovrDistanceKm != null && (
                  <div className="earth-telemetry-item">
                    <dt>DSCOVR Distance</dt>
                    <dd className="earth-mono">{Math.round(dscovrDistanceKm).toLocaleString()} km</dd>
                  </div>
                )}
                {sunDistanceKm != null && (
                  <div className="earth-telemetry-item">
                    <dt>Sun-Earth Vector</dt>
                    <dd className="earth-mono">{(sunDistanceKm / 1e6).toFixed(2)}M km</dd>
                  </div>
                )}
                <div className="earth-telemetry-item">
                  <dt>Frame ID</dt>
                  <dd className="earth-mono">{activeFrame.identifier}</dd>
                </div>
              </dl>

              <a
                href={activeFrame.imageUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="earth-fullres-link"
              >
                <span>Open Full-Resolution PNG</span>
                <ExternalLinkIcon size={14} />
              </a>
            </aside>
          </div>
        )}
      </section>

      {/* Section 2: NASA EONET v3 Natural Events */}
      <section className="earth-section earth-eonet-section" aria-labelledby="earth-eonet-heading">
        <div className="earth-section-head">
          <div>
            <h2 id="earth-eonet-heading">
              <FlameIcon size={19} />
              <span>NASA EONET v3 Live Natural Events</span>
            </h2>
            <p className="earth-section-desc">
              Open Earth observatory events tracked globally: wildfires, severe storms, volcanic activity, sea ice, and flooding.
            </p>
          </div>

          <div className="earth-mode-toggle" role="group" aria-label="Map basemap style">
            {Object.entries(EARTH_TILE_LAYERS).map(([key, cfg]) => (
              <button
                key={key}
                type="button"
                className={`earth-toggle-btn ${mapStyle === key ? 'active' : ''}`}
                onClick={() => setMapStyle(key)}
              >
                {cfg.label}
              </button>
            ))}
          </div>
        </div>

        <div className="earth-category-bar" role="group" aria-label="Filter natural events by category">
          {EVENT_CATEGORIES.map((cat) => (
            <button
              key={cat.id || 'all'}
              type="button"
              className={`earth-chip ${categoryFilter === cat.id ? 'active' : ''}`}
              onClick={() => setCategoryFilter(cat.id)}
            >
              <span className="earth-chip-dot" style={{ backgroundColor: cat.color }} aria-hidden="true" />
              <span>{cat.label}</span>
            </button>
          ))}
        </div>

        {eventsError && <ErrorMessage message={eventsError} onRetry={() => fetchEvents(categoryFilter)} />}

        <div className="earth-eonet-layout">
          <div className="earth-map-container">
            <div ref={mapContainerRef} className="earth-map" aria-label="Interactive map of NASA EONET natural events" />
          </div>

          <aside className="earth-events-panel" aria-label="Active natural events list">
            <div className="earth-events-panel-head">
              <span className="earth-events-heading">
                <WaveIcon size={14} />
                <span>Open Events</span>
              </span>
              <span className="earth-events-count earth-mono">{plottableEvents.length}</span>
            </div>

            {eventsLoading && <LoadingSpinner message="Scanning global events..." />}

            {!eventsLoading && !eventsError && plottableEvents.length === 0 && (
              <div className="earth-events-empty">No open events found in this category.</div>
            )}

            {!eventsLoading && plottableEvents.length > 0 && (
              <ul className="earth-events-list">
                {plottableEvents.map((ev) => {
                  const catId = ev.primaryCategory?.id || 'other';
                  const color = getCategoryColor(catId);
                  const sourceUrl = ev.sources?.[0]?.url || '';
                  const isSelected = selectedEventId === ev.id;

                  return (
                    <li
                      key={ev.id}
                      className={`earth-event-item ${isSelected ? 'selected' : ''}`}
                    >
                      <button
                        type="button"
                        className="earth-event-btn"
                        onClick={() => handleSelectEvent(ev)}
                      >
                        <div className="earth-event-top">
                          <span className="earth-event-cat" style={{ color }}>
                            {ev.primaryCategory?.title || 'Event'}
                          </span>
                          {ev.date && (
                            <span className="earth-event-date earth-mono">
                              {new Date(ev.date).toLocaleDateString(undefined, { month: 'short', day: 'numeric' })}
                            </span>
                          )}
                        </div>
                        <div className="earth-event-title">{ev.title}</div>
                        <div className="earth-event-coords earth-mono">
                          {ev.lat.toFixed(2)}°, {ev.lng.toFixed(2)}°
                          {ev.magnitudeValue != null && (
                            <span className="earth-event-mag">
                              {' '}
                              &middot; {ev.magnitudeValue} {ev.magnitudeUnit}
                            </span>
                          )}
                        </div>
                      </button>

                      {sourceUrl && (
                        <a
                          href={sourceUrl}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="earth-event-source"
                        >
                          <span>Source</span>
                          <ExternalLinkIcon size={12} />
                        </a>
                      )}
                    </li>
                  );
                })}
              </ul>
            )}
          </aside>
        </div>
      </section>

      <footer className="earth-attribution">
        <InfoIcon size={14} />
        <span>
          Imagery &amp; telemetry courtesy of{' '}
          <a href="https://epic.gsfc.nasa.gov/" target="_blank" rel="noopener noreferrer">
            NASA/NOAA DSCOVR EPIC Team
            <ExternalLinkIcon size={12} />
          </a>
          , natural events via{' '}
          <a href="https://eonet.gsfc.nasa.gov/" target="_blank" rel="noopener noreferrer">
            NASA EONET v3
            <ExternalLinkIcon size={12} />
          </a>
          , basemap tiles &copy; Esri / OpenStreetMap contributors.
        </span>
      </footer>
    </div>
  );
}

export default EarthLive;
