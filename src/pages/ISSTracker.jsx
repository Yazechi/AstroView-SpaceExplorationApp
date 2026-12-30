import { useState, useEffect, useRef, useCallback } from 'react';
import L from 'leaflet';
import 'leaflet/dist/leaflet.css';
import { getISSPosition, getPeopleInSpace } from '../services/nasaApi';
import useSEO from '../hooks/useSEO';
import LoadingSpinner from '../components/LoadingSpinner/LoadingSpinner';
import ErrorMessage from '../components/ErrorMessage/ErrorMessage';
import {
  GlobeIcon,
  SatelliteIcon,
  UsersIcon,
  GaugeIcon,
  OrbitIcon,
} from '../components/Icons/Icons';
import '../styles/ISSTracker.css';

const TILE_PROVIDERS = {
  dark: {
    name: 'Dark Observatory',
    url: 'https://{s}.basemaps.cartocdn.com/dark_all/{z}/{x}/{y}{r}.png',
    attribution: '&copy; OpenStreetMap contributors &copy; CARTO',
    maxZoom: 18,
  },
  satellite: {
    name: 'Esri Satellite',
    url: 'https://server.arcgisonline.com/ArcGIS/rest/services/World_Imagery/MapServer/tile/{z}/{y}/{x}',
    attribution: 'Tiles &copy; Esri &mdash; Source: Esri, Maxar, Earthstar Geographics',
    maxZoom: 18,
  },
  street: {
    name: 'OpenStreetMap',
    url: 'https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png',
    attribution: '&copy; OpenStreetMap contributors',
    maxZoom: 19,
  },
};

function createISSIcon() {
  return L.divIcon({
    className: 'iss-map-marker',
    html: '<div class="iss-marker-pulse"></div><div class="iss-marker-core">ISS</div>',
    iconSize: [44, 44],
    iconAnchor: [22, 22],
  });
}

function ISSTracker() {
  useSEO({
    title: 'ISS Live Tracker & Humans in Orbit',
    description:
      'Track the International Space Station in real time with live altitude, velocity, ground track map, and the current roster of astronauts in orbit.',
    canonicalUrl: 'https://astroview-space.vercel.app/iss-tracker',
    jsonLd: {
      '@context': 'https://schema.org',
      '@type': 'BreadcrumbList',
      itemListElement: [
        { '@type': 'ListItem', position: 1, name: 'Home', item: 'https://astroview-space.vercel.app/' },
        { '@type': 'ListItem', position: 2, name: 'ISS Live Tracker', item: 'https://astroview-space.vercel.app/iss-tracker' },
      ],
    },
  });

  const mapContainerRef = useRef(null);
  const mapRef = useRef(null);
  const markerRef = useRef(null);
  const pathLineRef = useRef(null);
  const tileLayerRef = useRef(null);
  const historyRef = useRef([]);
  const followRef = useRef(true);

  const [iss, setIss] = useState(null);
  const [crew, setCrew] = useState(null);
  const [crewError, setCrewError] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);
  const [mapStyle, setMapStyle] = useState('dark');
  const [followISS, setFollowISS] = useState(true);
  const [historyCount, setHistoryCount] = useState(0);

  useEffect(() => {
    followRef.current = followISS;
  }, [followISS]);

  // Initialize Leaflet map once
  useEffect(() => {
    if (!mapContainerRef.current || mapRef.current) return;
    const provider = TILE_PROVIDERS.dark;
    const map = L.map(mapContainerRef.current, {
      center: [0, 0],
      zoom: 3,
      minZoom: 2,
      maxZoom: 12,
      attributionControl: true,
      worldCopyJump: true,
    });

    const tiles = L.tileLayer(provider.url, {
      attribution: provider.attribution,
      maxZoom: provider.maxZoom,
    }).addTo(map);

    const marker = L.marker([0, 0], { icon: createISSIcon() }).addTo(map);
    const polyline = L.polyline([], {
      color: '#38bdf8',
      weight: 2,
      opacity: 0.85,
      dashArray: '6 5',
    }).addTo(map);

    mapRef.current = map;
    tileLayerRef.current = tiles;
    markerRef.current = marker;
    pathLineRef.current = polyline;

    return () => {
      map.remove();
      mapRef.current = null;
      tileLayerRef.current = null;
      markerRef.current = null;
      pathLineRef.current = null;
    };
  }, []);

  // Swap tile layer cleanly when user switches style
  useEffect(() => {
    const map = mapRef.current;
    if (!map) return;
    const provider = TILE_PROVIDERS[mapStyle] || TILE_PROVIDERS.dark;
    if (tileLayerRef.current) {
      map.removeLayer(tileLayerRef.current);
    }
    tileLayerRef.current = L.tileLayer(provider.url, {
      attribution: provider.attribution,
      maxZoom: provider.maxZoom,
    }).addTo(map);
  }, [mapStyle]);

  const fetchISS = useCallback(async () => {
    try {
      const data = await getISSPosition();
      setIss(data);
      setError(null);

      const lat = Number(data.latitude);
      const lon = Number(data.longitude);
      if (Number.isFinite(lat) && Number.isFinite(lon)) {
        // Avoid drawing ugly horizontal wrap lines across the antimeridian
        const hist = historyRef.current;
        const last = hist[hist.length - 1];
        if (last && Math.abs(last[1] - lon) > 180) {
          historyRef.current = [[lat, lon]];
        } else {
          hist.push([lat, lon]);
          if (hist.length > 180) hist.shift();
        }
        setHistoryCount(historyRef.current.length);

        if (markerRef.current) markerRef.current.setLatLng([lat, lon]);
        if (pathLineRef.current) pathLineRef.current.setLatLngs(historyRef.current);
        if (mapRef.current && followRef.current) {
          mapRef.current.setView([lat, lon], mapRef.current.getZoom(), { animate: true });
        }
      }
    } catch (err) {
      setError(err.message || 'Unable to fetch live ISS telemetry.');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    fetchISS();
    const timer = setInterval(fetchISS, 5000);
    return () => clearInterval(timer);
  }, [fetchISS]);

  useEffect(() => {
    let cancelled = false;
    getPeopleInSpace()
      .then((data) => {
        if (!cancelled) setCrew(data);
      })
      .catch((err) => {
        if (!cancelled) setCrewError(err.message);
      });
    return () => {
      cancelled = true;
    };
  }, []);

  const recenterOnISS = () => {
    if (iss && mapRef.current) {
      mapRef.current.setView([iss.latitude, iss.longitude], 4, { animate: true });
      setFollowISS(true);
    }
  };

  return (
    <div className="page">
      <div className="container">
        <div className="iss-header">
          <div>
            <p className="hud-label">NORAD 25544 // REAL-TIME TELEMETRY</p>
            <h1 className="page-title">ISS Live Tracker</h1>
            <p className="page-subtitle">
              Real-time orbital position, velocity, ground track, and current crew aboard orbiting stations.
            </p>
          </div>
          <div className="iss-live-badge">
            <span className="live-dot" />
            <span>Updating every 5s</span>
          </div>
        </div>

        {error && !iss && <ErrorMessage message={error} onRetry={fetchISS} />}
        {loading && !iss && <LoadingSpinner message="Acquiring ISS orbital signal..." />}

        {iss && (
          <div className="iss-telemetry-grid">
            <div className="iss-stat-card hud-panel">
              <div className="iss-stat-head">
                <GlobeIcon size={16} />
                <span>Latitude / Longitude</span>
              </div>
              <div className="iss-stat-value telemetry-num">
                {iss.latitude.toFixed(3)}&deg;, {iss.longitude.toFixed(3)}&deg;
              </div>
              <div className="iss-stat-sub">
                {iss.visibility === 'daylight' ? 'In Sunlight' : 'In Earth Shadow'}
              </div>
            </div>

            <div className="iss-stat-card hud-panel">
              <div className="iss-stat-head">
                <OrbitIcon size={16} />
                <span>Altitude</span>
              </div>
              <div className="iss-stat-value telemetry-num">
                {iss.altitude.toFixed(1)} <span className="iss-unit">km</span>
              </div>
              <div className="iss-stat-sub">Low Earth Orbit</div>
            </div>

            <div className="iss-stat-card hud-panel">
              <div className="iss-stat-head">
                <GaugeIcon size={16} />
                <span>Velocity</span>
              </div>
              <div className="iss-stat-value telemetry-num">
                {Math.round(iss.velocity).toLocaleString()} <span className="iss-unit">km/h</span>
              </div>
              <div className="iss-stat-sub">
                {(iss.velocity / 3600).toFixed(2)} km/s
              </div>
            </div>

            <div className="iss-stat-card hud-panel">
              <div className="iss-stat-head">
                <SatelliteIcon size={16} />
                <span>Ground Track</span>
              </div>
              <div className="iss-stat-value telemetry-num">
                {historyCount} <span className="iss-unit">pts</span>
              </div>
              <div className="iss-stat-sub">
                Footprint: {Math.round(iss.footprint || 4500)} km
              </div>
            </div>
          </div>
        )}

        <div className="iss-map-shell hud-panel">
          <div className="iss-map-toolbar">
            <div className="iss-style-switcher" role="group" aria-label="Map tile style">
              {Object.entries(TILE_PROVIDERS).map(([key, provider]) => (
                <button
                  key={key}
                  type="button"
                  className={`iss-toolbar-btn ${mapStyle === key ? 'active' : ''}`}
                  onClick={() => setMapStyle(key)}
                >
                  {provider.name}
                </button>
              ))}
            </div>
            <div className="iss-map-actions">
              <button
                type="button"
                className={`iss-toolbar-btn ${followISS ? 'active' : ''}`}
                onClick={() => setFollowISS((v) => !v)}
              >
                {followISS ? 'Lock: On' : 'Lock: Off'}
              </button>
              <button
                type="button"
                className="iss-toolbar-btn"
                onClick={recenterOnISS}
              >
                Recenter
              </button>
            </div>
          </div>

          <div ref={mapContainerRef} className="iss-map-canvas" />
        </div>

        {/* Humans Currently in Space */}
        <section className="iss-crew-section">
          <div className="iss-crew-header">
            <div className="iss-crew-title-wrap">
              <UsersIcon size={20} />
              <h2>Humans in Space Right Now</h2>
            </div>
            {crew && (
              <span className="iss-crew-count telemetry-num">
                {crew.number} in orbit
              </span>
            )}
          </div>

          {crewError && (
            <p className="iss-crew-fallback">
              Unable to load live orbital crew roster right now ({crewError}).
            </p>
          )}

          {crew?.people && (
            <div className="iss-crew-grid">
              {crew.people.map((person) => (
                <article key={`${person.name}-${person.spacecraft}`} className="iss-crew-card hud-panel">
                  <div className="iss-crew-meta">
                    <span className={`badge ${person.iss ? 'badge-active' : 'badge-completed'}`}>
                      {person.spacecraft || 'Orbital'}
                    </span>
                    {person.agency && <span className="iss-crew-agency">{person.agency}</span>}
                  </div>
                  <h3 className="iss-crew-name">{person.name}</h3>
                  <p className="iss-crew-role">{person.position || 'Crew Member'}</p>
                  {person.days_in_space != null && (
                    <p className="iss-crew-days telemetry-num">
                      {person.days_in_space} days in space
                    </p>
                  )}
                </article>
              ))}
            </div>
          )}

          <p className="iss-attribution">
            Telemetry via{' '}
            <a href="https://wheretheiss.at/" target="_blank" rel="noopener noreferrer">
              WhereTheISS.at
            </a>
            . Crew roster via{' '}
            <a
              href="https://github.com/corquaid/international-space-station-APIs"
              target="_blank"
              rel="noopener noreferrer"
            >
              corquaid/international-space-station-APIs
            </a>
            . Map tiles credited directly on the map canvas.
          </p>
        </section>
      </div>
    </div>
  );
}

export default ISSTracker;
