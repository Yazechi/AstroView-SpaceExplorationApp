import { useState, useEffect, useMemo, useCallback } from 'react';
import { getUpcomingLaunches } from '../services/nasaApi';
import useSEO from '../hooks/useSEO';
import LoadingSpinner from '../components/LoadingSpinner/LoadingSpinner';
import ErrorMessage from '../components/ErrorMessage/ErrorMessage';
import {
  RocketIcon,
  ClockIcon,
  SearchIcon,
  GlobeIcon,
  OrbitIcon,
  ExternalLinkIcon,
  InfoIcon,
} from '../components/Icons/Icons';
import '../styles/Launches.css';

const STATUS_FILTERS = [
  { id: 'all', label: 'All' },
  { id: 'go', label: 'Go for Launch' },
  { id: 'tbc', label: 'TBC' },
  { id: 'tbd', label: 'TBD' },
];

function getStatusCategory(abbrev = '') {
  const norm = abbrev.toLowerCase();
  if (norm === 'go' || norm === 'in flight' || norm === 'success') return 'go';
  if (norm === 'tbc' || norm === 'hold') return 'tbc';
  if (norm === 'tbd') return 'tbd';
  if (norm === 'failure' || norm === 'partial failure' || norm === 'scrubbed') return 'alert';
  return 'tbd';
}

function formatCountdown(targetIso, nowMs) {
  if (!targetIso) {
    return { prefix: 'T-', days: '--', hours: '--', minutes: '--', seconds: '--', isPast: false, label: 'Schedule pending' };
  }
  const targetMs = Date.parse(targetIso);
  if (!Number.isFinite(targetMs)) {
    return { prefix: 'T-', days: '--', hours: '--', minutes: '--', seconds: '--', isPast: false, label: 'Schedule pending' };
  }

  const diffSec = Math.floor((targetMs - nowMs) / 1000);
  const isPast = diffSec < 0;
  const abs = Math.abs(diffSec);

  const days = Math.floor(abs / 86400);
  const hours = Math.floor((abs % 86400) / 3600);
  const minutes = Math.floor((abs % 3600) / 60);
  const seconds = abs % 60;

  return {
    prefix: isPast ? 'T+' : 'T-',
    days: String(days).padStart(2, '0'),
    hours: String(hours).padStart(2, '0'),
    minutes: String(minutes).padStart(2, '0'),
    seconds: String(seconds).padStart(2, '0'),
    isPast,
    label: isPast ? 'Elapsed since NET' : 'Countdown to NET',
  };
}

function formatLaunchTime(iso) {
  if (!iso) return 'Date TBD';
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return 'Date TBD';
  return date.toLocaleString(undefined, {
    month: 'short',
    day: 'numeric',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
    timeZoneName: 'short',
  });
}

function LaunchImage({ src, alt, rocketName }) {
  const [failed, setFailed] = useState(false);

  if (!src || failed) {
    return (
      <div className="launch-image-fallback" aria-label={alt}>
        <div className="launch-fallback-grid" aria-hidden="true" />
        <RocketIcon size={34} className="launch-fallback-icon" />
        <span className="launch-fallback-label">{rocketName || 'Launch Vehicle'}</span>
      </div>
    );
  }

  return (
    <img
      src={src}
      alt={alt}
      className="launch-media-img"
      loading="lazy"
      onError={() => setFailed(true)}
    />
  );
}

function CountdownBlock({ net, nowMs, compact = false }) {
  const cd = formatCountdown(net, nowMs);
  return (
    <div
      className={`launch-countdown ${compact ? 'launch-countdown-compact' : ''} ${cd.isPast ? 'launch-countdown-past' : ''}`}
      aria-label={`${cd.label} ${cd.prefix}${cd.days}d ${cd.hours}h ${cd.minutes}m ${cd.seconds}s`}
    >
      <span className="launch-cd-prefix">{cd.prefix}</span>
      <span className="launch-cd-unit">
        <span className="launch-cd-val">{cd.days}</span>
        <span className="launch-cd-lbl">D</span>
      </span>
      <span className="launch-cd-sep">:</span>
      <span className="launch-cd-unit">
        <span className="launch-cd-val">{cd.hours}</span>
        <span className="launch-cd-lbl">H</span>
      </span>
      <span className="launch-cd-sep">:</span>
      <span className="launch-cd-unit">
        <span className="launch-cd-val">{cd.minutes}</span>
        <span className="launch-cd-lbl">M</span>
      </span>
      <span className="launch-cd-sep">:</span>
      <span className="launch-cd-unit">
        <span className="launch-cd-val">{cd.seconds}</span>
        <span className="launch-cd-lbl">S</span>
      </span>
    </div>
  );
}

function Launches() {
  useSEO({
    title: 'Upcoming Rocket Launches & Live T-Minus Countdowns',
    description:
      'Track upcoming orbital rocket launches worldwide with live T-minus countdowns, mission profiles, launch pads, and status updates powered by Launch Library 2 v2.3.0.',
    canonicalUrl: 'https://astroview-space.vercel.app/launches',
  });

  // Inject BreadcrumbList JSON-LD structured data
  useEffect(() => {
    const scriptId = 'astroview-launches-breadcrumb-ld';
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
        { '@type': 'ListItem', position: 2, name: 'Launches', item: 'https://astroview-space.vercel.app/launches' },
      ],
    });
    document.head.appendChild(script);
    return () => {
      script.remove();
    };
  }, []);

  const [launches, setLaunches] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);
  const [searchQuery, setSearchQuery] = useState('');
  const [statusFilter, setStatusFilter] = useState('all');
  const [nowMs, setNowMs] = useState(() => Date.now());
  const [lastUpdated, setLastUpdated] = useState(null);

  const loadLaunches = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const response = await getUpcomingLaunches({ limit: 20 });
      setLaunches(response.results || []);
      setLastUpdated(new Date());
    } catch (err) {
      setError(err.message || 'Unable to load upcoming launches.');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadLaunches();
  }, [loadLaunches]);

  // 1-second tick for live T-minus countdown timers
  useEffect(() => {
    const timer = setInterval(() => setNowMs(Date.now()), 1000);
    return () => clearInterval(timer);
  }, []);

  const filteredLaunches = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return launches.filter((launch) => {
      const cat = getStatusCategory(launch.status.abbrev);
      if (statusFilter !== 'all' && cat !== statusFilter) return false;
      if (!q) return true;
      return (
        launch.name.toLowerCase().includes(q) ||
        launch.agency.toLowerCase().includes(q) ||
        launch.rocket.toLowerCase().includes(q) ||
        launch.locationName.toLowerCase().includes(q) ||
        launch.missionName.toLowerCase().includes(q) ||
        launch.orbit.toLowerCase().includes(q)
      );
    });
  }, [launches, searchQuery, statusFilter]);

  const statusCounts = useMemo(() => {
    const counts = { all: launches.length, go: 0, tbc: 0, tbd: 0 };
    launches.forEach((launch) => {
      const cat = getStatusCategory(launch.status.abbrev);
      if (cat === 'go') counts.go += 1;
      else if (cat === 'tbc') counts.tbc += 1;
      else if (cat === 'tbd') counts.tbd += 1;
    });
    return counts;
  }, [launches]);

  const featuredLaunch = useMemo(() => {
    if (statusFilter !== 'all' || searchQuery.trim() !== '') return null;
    return launches.find((l) => l.net && Date.parse(l.net) > nowMs) || launches[0] || null;
  }, [launches, statusFilter, searchQuery, nowMs]);

  const gridLaunches = useMemo(() => {
    if (!featuredLaunch) return filteredLaunches;
    return filteredLaunches.filter((l) => l.id !== featuredLaunch.id);
  }, [filteredLaunches, featuredLaunch]);

  return (
    <div className="launch-page">
      <header className="launch-hero">
        <div className="launch-eyebrow">
          <RocketIcon size={15} />
          <span>Orbital Flight Schedule</span>
        </div>
        <h1>Upcoming Rocket Launches</h1>
        <p className="launch-subtitle">
          Live global launch manifest with synchronized T-minus countdowns, vehicle telemetry, and orbital insertion targets.
        </p>
      </header>

      {/* Summary KPI strip */}
      {!loading && !error && launches.length > 0 && (
        <section className="launch-kpi-strip" aria-label="Launch manifest summary">
          <div className="launch-kpi-card">
            <span className="launch-kpi-label">Manifest Queue</span>
            <span className="launch-kpi-value launch-mono">{statusCounts.all}</span>
          </div>
          <div className="launch-kpi-card launch-kpi-go">
            <span className="launch-kpi-label">Go for Launch</span>
            <span className="launch-kpi-value launch-mono">{statusCounts.go}</span>
          </div>
          <div className="launch-kpi-card launch-kpi-tbc">
            <span className="launch-kpi-label">To Be Confirmed</span>
            <span className="launch-kpi-value launch-mono">{statusCounts.tbc}</span>
          </div>
          <div className="launch-kpi-card launch-kpi-tbd">
            <span className="launch-kpi-label">To Be Determined</span>
            <span className="launch-kpi-value launch-mono">{statusCounts.tbd}</span>
          </div>
        </section>
      )}

      {/* Controls */}
      <section className="launch-controls" aria-label="Filter upcoming launches">
        <div className="launch-search-wrap">
          <label htmlFor="launch-search-input" className="launch-sr-only">
            Search launches by mission, rocket, provider, or site
          </label>
          <SearchIcon size={16} className="launch-search-icon" />
          <input
            id="launch-search-input"
            type="search"
            className="launch-search-input"
            placeholder="Search mission, rocket, agency, or pad..."
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
          />
        </div>

        <div className="launch-filter-group" role="group" aria-label="Filter by launch status">
          {STATUS_FILTERS.map((filter) => (
            <button
              key={filter.id}
              type="button"
              className={`launch-filter-btn ${statusFilter === filter.id ? 'active' : ''}`}
              onClick={() => setStatusFilter(filter.id)}
            >
              <span>{filter.label}</span>
              <span className="launch-filter-count launch-mono">{statusCounts[filter.id] ?? 0}</span>
            </button>
          ))}
        </div>
      </section>

      {loading && <LoadingSpinner message="Fetching orbital launch manifest..." />}
      {error && <ErrorMessage message={error} onRetry={loadLaunches} />}

      {!loading && !error && featuredLaunch && (
        <section className="launch-featured" aria-label="Next scheduled launch">
          <div className="launch-featured-media">
            <LaunchImage
              src={featuredLaunch.imageFullUrl || featuredLaunch.imageUrl}
              alt={`${featuredLaunch.rocket} on launch pad for ${featuredLaunch.missionName}`}
              rocketName={featuredLaunch.rocket}
            />
            <span className={`launch-status-pill launch-status-${getStatusCategory(featuredLaunch.status.abbrev)}`}>
              {featuredLaunch.status.name}
            </span>
          </div>

          <div className="launch-featured-body">
            <div className="launch-featured-meta">
              <span className="launch-tag">Next Launch</span>
              <span className="launch-agency-badge">{featuredLaunch.agency}</span>
            </div>

            <h2 className="launch-featured-title">{featuredLaunch.name}</h2>

            <CountdownBlock net={featuredLaunch.net} nowMs={nowMs} />

            {featuredLaunch.missionDescription && (
              <p className="launch-featured-desc">{featuredLaunch.missionDescription}</p>
            )}

            <dl className="launch-specs-grid">
              <div className="launch-spec-item">
                <dt>
                  <ClockIcon size={13} />
                  <span>NET Launch Time</span>
                </dt>
                <dd className="launch-mono">{formatLaunchTime(featuredLaunch.net)}</dd>
              </div>
              <div className="launch-spec-item">
                <dt>
                  <RocketIcon size={13} />
                  <span>Vehicle</span>
                </dt>
                <dd>{featuredLaunch.rocket}</dd>
              </div>
              <div className="launch-spec-item">
                <dt>
                  <OrbitIcon size={13} />
                  <span>Target Orbit</span>
                </dt>
                <dd>{featuredLaunch.orbit}</dd>
              </div>
              <div className="launch-spec-item">
                <dt>
                  <GlobeIcon size={13} />
                  <span>Launch Complex</span>
                </dt>
                <dd>{`${featuredLaunch.padName}, ${featuredLaunch.locationName}`}</dd>
              </div>
            </dl>
          </div>
        </section>
      )}

      {!loading && !error && filteredLaunches.length === 0 && (
        <div className="launch-empty">
          <InfoIcon size={24} />
          <p>No upcoming launches match your current filters.</p>
          <button
            type="button"
            className="launch-reset-btn"
            onClick={() => {
              setSearchQuery('');
              setStatusFilter('all');
            }}
          >
            Clear Filters
          </button>
        </div>
      )}

      {!loading && !error && gridLaunches.length > 0 && (
        <section className="launch-grid-section" aria-label="Launch manifest cards">
          <div className="launch-section-head">
            <h2>{featuredLaunch ? 'Following Launches' : 'Matching Launches'}</h2>
            <span className="launch-result-count launch-mono">{gridLaunches.length} missions</span>
          </div>

          <div className="launch-grid">
            {gridLaunches.map((launch) => {
              const statusCat = getStatusCategory(launch.status.abbrev);
              return (
                <article key={launch.id} className="launch-card">
                  <div className="launch-card-media">
                    <LaunchImage
                      src={launch.imageUrl}
                      alt={`${launch.rocket} for ${launch.missionName}`}
                      rocketName={launch.rocket}
                    />
                    <span className={`launch-status-pill launch-status-${statusCat}`}>
                      {launch.status.abbrev}
                    </span>
                    {launch.orbitAbbrev && (
                      <span className="launch-orbit-pill launch-mono">{launch.orbitAbbrev}</span>
                    )}
                  </div>

                  <div className="launch-card-content">
                    <div className="launch-card-agency">{launch.agency}</div>
                    <h3 className="launch-card-title">{launch.missionName}</h3>
                    <p className="launch-card-rocket">{launch.rocket}</p>

                    <CountdownBlock net={launch.net} nowMs={nowMs} compact />

                    {launch.missionDescription && (
                      <p className="launch-card-desc">{launch.missionDescription}</p>
                    )}

                    <div className="launch-card-footer">
                      <div className="launch-card-meta-row">
                        <ClockIcon size={13} />
                        <span className="launch-mono">{formatLaunchTime(launch.net)}</span>
                      </div>
                      <div className="launch-card-meta-row">
                        <GlobeIcon size={13} />
                        <span>{launch.locationName}</span>
                      </div>
                    </div>
                  </div>
                </article>
              );
            })}
          </div>
        </section>
      )}

      <footer className="launch-attribution">
        <InfoIcon size={14} />
        <span>
          Launch schedule data provided by{' '}
          <a href="https://thespacedevs.com/llapi" target="_blank" rel="noopener noreferrer">
            The Space Devs (Launch Library 2 API v2.3.0)
            <ExternalLinkIcon size={12} />
          </a>
          . Responses are edge-cached to preserve API availability.
          {lastUpdated && (
            <span className="launch-updated launch-mono">
              {' '}
              Synced {lastUpdated.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}
            </span>
          )}
        </span>
      </footer>
    </div>
  );
}

export default Launches;
