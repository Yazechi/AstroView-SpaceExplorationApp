import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  getAPOD,
  getISSPosition,
  getNOAAKpIndex,
  getPeopleInSpace,
  getUpcomingLaunches,
} from '../services/nasaApi';
import { missions } from '../data/spaceData';
import useSEO from '../hooks/useSEO';
import LoadingSpinner from '../components/LoadingSpinner/LoadingSpinner';
import ErrorMessage from '../components/ErrorMessage/ErrorMessage';
import {
  AlertTriangleIcon,
  ArrowRightIcon,
  ClockIcon,
  GlobeIcon,
  OrbitIcon,
  RocketIcon,
  SatelliteIcon,
  ShieldCheckIcon,
  SparklesIcon,
  TelescopeIcon,
  UsersIcon,
  WaveIcon,
} from '../components/Icons/Icons';
import '../styles/Home.css';

const OBSERVATORY_MODULES = [
  {
    to: '/solar-system',
    label: 'Interactive 3D',
    title: '3D Solar System',
    description:
      'Orbit through our planetary neighborhood with scaled paths, axial tilts, major moons, and dwarf worlds.',
    icon: OrbitIcon,
  },
  {
    to: '/earth',
    label: 'Earth Observation',
    title: 'Earth from Space',
    description:
      'Inspect full-disk DSCOVR EPIC imagery from the Sun-Earth L1 point alongside active NASA EONET natural events.',
    icon: GlobeIcon,
  },
  {
    to: '/launches',
    label: 'Flight Manifest',
    title: 'Live Launches',
    description:
      'Track upcoming global orbital launches, vehicle configurations, mission orbits, and live countdown windows.',
    icon: RocketIcon,
  },
  {
    to: '/space-weather',
    label: 'Heliophysics',
    title: 'Space Weather',
    description:
      'Monitor solar flares, coronal mass ejections, solar wind speed, and planetary geomagnetic Kp forecasts.',
    icon: WaveIcon,
  },
  {
    to: '/asteroids',
    label: 'Planetary Defense',
    title: 'Asteroids Radar',
    description:
      'Review near-Earth object close approaches, estimated diameters, miss distances, and hazard classifications.',
    icon: AlertTriangleIcon,
  },
  {
    to: '/exoplanets',
    label: 'Deep Space',
    title: 'Exoplanet Archive',
    description:
      'Query confirmed worlds beyond the Solar System directly from the Caltech/IPAC NASA Exoplanet Archive.',
    icon: TelescopeIcon,
  },
];

function formatUtcClock(date) {
  const iso = date.toISOString();
  const datePart = iso.slice(0, 10);
  const timePart = iso.slice(11, 19);
  return `${datePart} ${timePart} UTC`;
}

function formatLaunchWindow(net) {
  if (!net) return 'Target TBD';
  const parsed = new Date(net);
  if (Number.isNaN(parsed.getTime())) return 'Target TBD';
  return parsed.toLocaleString('en-US', {
    month: 'short',
    day: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
    timeZone: 'UTC',
    hour12: false,
  }) + ' UTC';
}

function getKpSeverity(kp) {
  if (!Number.isFinite(kp)) return { label: 'Nominal', tone: 'neutral' };
  if (kp < 4) return { label: 'Quiet', tone: 'ok' };
  if (kp < 5) return { label: 'Unsettled', tone: 'warn' };
  if (kp < 6) return { label: 'G1 Minor Storm', tone: 'warn' };
  if (kp < 7) return { label: 'G2 Moderate', tone: 'warn' };
  return { label: 'G3+ Strong Storm', tone: 'alert' };
}

function Home() {
  useSEO({
    title: 'Interactive Orbital Observatory & NASA Data',
    description:
      'Track the ISS live, monitor upcoming rocket launches, view Earth from space, explore space weather and asteroids, and tour our 3D solar system on AstroView.',
    canonicalUrl: 'https://astroview-space.vercel.app/',
  });

  const [utcNow, setUtcNow] = useState(() => formatUtcClock(new Date()));
  const [apod, setApod] = useState(null);
  const [apodLoading, setApodLoading] = useState(true);
  const [apodError, setApodError] = useState(null);

  const [telemetry, setTelemetry] = useState({
    iss: null,
    issStatus: 'loading',
    crew: null,
    crewStatus: 'loading',
    launch: null,
    launchStatus: 'loading',
    kp: null,
    kpStatus: 'loading',
  });

  useEffect(() => {
    const timer = window.setInterval(() => {
      setUtcNow(formatUtcClock(new Date()));
    }, 1000);
    return () => window.clearInterval(timer);
  }, []);

  const fetchAPOD = async () => {
    setApodLoading(true);
    setApodError(null);
    try {
      const data = await getAPOD();
      setApod(data);
    } catch (err) {
      setApodError(err.message);
    } finally {
      setApodLoading(false);
    }
  };

  useEffect(() => {
    fetchAPOD();

    let active = true;

    Promise.allSettled([
      getISSPosition(),
      getPeopleInSpace(),
      getUpcomingLaunches({ limit: 1 }),
      getNOAAKpIndex(),
    ]).then(([issRes, crewRes, launchRes, kpRes]) => {
      if (!active) return;

      const latestKp =
        kpRes.status === 'fulfilled' && Array.isArray(kpRes.value) && kpRes.value.length > 0
          ? kpRes.value[kpRes.value.length - 1]
          : null;

      const nextLaunch =
        launchRes.status === 'fulfilled' && Array.isArray(launchRes.value?.results)
          ? launchRes.value.results[0] || null
          : null;

      setTelemetry({
        iss: issRes.status === 'fulfilled' ? issRes.value : null,
        issStatus: issRes.status === 'fulfilled' ? 'ready' : 'error',
        crew: crewRes.status === 'fulfilled' ? crewRes.value : null,
        crewStatus: crewRes.status === 'fulfilled' ? 'ready' : 'error',
        launch: nextLaunch,
        launchStatus: nextLaunch ? 'ready' : 'error',
        kp: latestKp,
        kpStatus: latestKp ? 'ready' : 'error',
      });
    });

    return () => {
      active = false;
    };
  }, []);

  const featuredMissions = missions.slice(0, 3);
  const kpValue = telemetry.kp?.kp;
  const kpMeta = getKpSeverity(kpValue);

  return (
    <div className="page home-page">
      <div className="container">
        {/* Observatory Hero */}
        <section className="obs-hero">
          <svg
            className="obs-hero-reticle"
            viewBox="0 0 900 460"
            fill="none"
            aria-hidden="true"
          >
            <ellipse
              cx="450"
              cy="255"
              rx="380"
              ry="130"
              stroke="rgba(56, 189, 248, 0.12)"
              strokeDasharray="6 10"
            />
            <ellipse
              cx="450"
              cy="255"
              rx="275"
              ry="92"
              stroke="rgba(148, 197, 255, 0.11)"
            />
            <circle
              cx="450"
              cy="255"
              r="195"
              stroke="rgba(56, 189, 248, 0.08)"
              strokeWidth="1"
            />
            <line
              x1="450"
              y1="20"
              x2="450"
              y2="440"
              stroke="rgba(148, 197, 255, 0.06)"
            />
            <line
              x1="70"
              y1="255"
              x2="830"
              y2="255"
              stroke="rgba(148, 197, 255, 0.06)"
            />
            <circle cx="788" cy="212" r="3" fill="rgba(56, 189, 248, 0.55)" />
            <circle cx="204" cy="200" r="2.5" fill="rgba(245, 166, 35, 0.5)" />
          </svg>

          <div className="obs-hero-content">
            <div className="obs-hero-eyebrow">
              <span className="live-dot" aria-hidden="true" />
              <span className="hud-label">Orbital Observatory // Live Telemetry</span>
            </div>

            <h1 className="obs-hero-title">AstroView</h1>
            <p className="obs-hero-tagline">
              Real-time orbital intelligence, Earth observation, and deep-space exploration.
            </p>
            <p className="obs-hero-desc">
              Monitor the International Space Station, track upcoming rocket launches,
              inspect space weather and near-Earth asteroids, and navigate our Solar
              System in 3D — powered by open scientific feeds.
            </p>

            <div className="obs-hero-actions">
              <Link to="/solar-system" className="btn btn-primary">
                <OrbitIcon size={18} />
                <span>Launch 3D Solar System</span>
              </Link>
              <Link to="/iss-tracker" className="btn btn-secondary">
                <SatelliteIcon size={18} />
                <span>Live ISS Tracker</span>
              </Link>
            </div>

            <div className="obs-hero-clock" aria-label="Current mission UTC time">
              <ClockIcon size={14} />
              <span className="obs-clock-label">SYS TIME</span>
              <span className="telemetry-num">{utcNow}</span>
            </div>
          </div>
        </section>

        {/* Live Telemetry Strip */}
        <section className="home-section" aria-label="Live orbital telemetry">
          <div className="telemetry-grid">
            <Link to="/iss-tracker" className="hud-panel telemetry-card">
              <div className="telemetry-card-head">
                <span className="hud-label">ISS Orbit</span>
                <SatelliteIcon size={16} className="telemetry-icon" />
              </div>
              {telemetry.issStatus === 'ready' && telemetry.iss ? (
                <>
                  <div className="telemetry-value telemetry-num">
                    {Math.round(telemetry.iss.altitude)} km
                  </div>
                  <div className="telemetry-sub telemetry-num">
                    {Math.round(telemetry.iss.velocity).toLocaleString()} km/h &middot;{' '}
                    {telemetry.iss.visibility}
                  </div>
                </>
              ) : (
                <>
                  <div className="telemetry-value telemetry-num">
                    {telemetry.issStatus === 'loading' ? 'Syncing...' : '~408 km'}
                  </div>
                  <div className="telemetry-sub">
                    {telemetry.issStatus === 'loading'
                      ? 'Querying WhereTheISS.at'
                      : 'Nominal LEO · open tracker'}
                  </div>
                </>
              )}
            </Link>

            <Link to="/astronauts" className="hud-panel telemetry-card">
              <div className="telemetry-card-head">
                <span className="hud-label">Humans in Space</span>
                <UsersIcon size={16} className="telemetry-icon" />
              </div>
              {telemetry.crewStatus === 'ready' && telemetry.crew ? (
                <>
                  <div className="telemetry-value telemetry-num">
                    {telemetry.crew.number}
                  </div>
                  <div className="telemetry-sub">
                    {telemetry.crew.issExpedition
                      ? `Active · ${telemetry.crew.issExpedition}`
                      : 'Currently in low Earth orbit'}
                  </div>
                </>
              ) : (
                <>
                  <div className="telemetry-value telemetry-num">
                    {telemetry.crewStatus === 'loading' ? 'Syncing...' : 'Live Crew'}
                  </div>
                  <div className="telemetry-sub">
                    {telemetry.crewStatus === 'loading'
                      ? 'Fetching orbital roster'
                      : 'View explorer profiles'}
                  </div>
                </>
              )}
            </Link>

            <Link to="/launches" className="hud-panel telemetry-card">
              <div className="telemetry-card-head">
                <span className="hud-label">Next Launch</span>
                <RocketIcon size={16} className="telemetry-icon" />
              </div>
              {telemetry.launchStatus === 'ready' && telemetry.launch ? (
                <>
                  <div className="telemetry-value telemetry-value-text">
                    {telemetry.launch.missionName || telemetry.launch.name}
                  </div>
                  <div className="telemetry-sub telemetry-num">
                    {formatLaunchWindow(telemetry.launch.net)}
                  </div>
                </>
              ) : (
                <>
                  <div className="telemetry-value telemetry-value-text">
                    {telemetry.launchStatus === 'loading' ? 'Syncing...' : 'Flight Manifest'}
                  </div>
                  <div className="telemetry-sub">
                    {telemetry.launchStatus === 'loading'
                      ? 'Querying Launch Library 2'
                      : 'Browse upcoming launches'}
                  </div>
                </>
              )}
            </Link>

            <Link to="/space-weather" className="hud-panel telemetry-card">
              <div className="telemetry-card-head">
                <span className="hud-label">Geomagnetic Kp</span>
                <WaveIcon size={16} className="telemetry-icon" />
              </div>
              {telemetry.kpStatus === 'ready' && Number.isFinite(kpValue) ? (
                <>
                  <div className="telemetry-value telemetry-num">
                    Kp {kpValue.toFixed(1)}
                  </div>
                  <div className={`telemetry-sub kp-tone-${kpMeta.tone}`}>
                    {kpMeta.label} &middot; NOAA SWPC
                  </div>
                </>
              ) : (
                <>
                  <div className="telemetry-value telemetry-num">
                    {telemetry.kpStatus === 'loading' ? 'Syncing...' : 'Kp Monitor'}
                  </div>
                  <div className="telemetry-sub">
                    {telemetry.kpStatus === 'loading'
                      ? 'Reading planetary K-index'
                      : 'Inspect space weather'}
                  </div>
                </>
              )}
            </Link>
          </div>
        </section>

        {/* Astronomy Picture of the Day */}
        <section className="home-section">
          <div className="home-section-header">
            <div>
              <span className="hud-label">Daily Viewport</span>
              <h2>Astronomy Picture of the Day</h2>
            </div>
            <Link to="/apod-gallery" className="section-action-link">
              <span>Open Gallery</span>
              <ArrowRightIcon size={15} />
            </Link>
          </div>

          {apodLoading && <LoadingSpinner message="Acquiring today's cosmic viewport..." />}
          {apodError && <ErrorMessage message={apodError} onRetry={fetchAPOD} />}
          {apod && !apodLoading && (
            <article className="hud-panel apod-viewport">
              <div className="apod-media-wrap">
                {apod.media_type === 'image' ? (
                  <img src={apod.url} alt={apod.title} className="apod-image" />
                ) : (
                  <iframe
                    src={apod.url}
                    title={apod.title}
                    className="apod-iframe"
                    allowFullScreen
                  />
                )}
              </div>

              <div className="apod-content">
                <div className="apod-meta-row">
                  <span className="apod-tag">
                    <SparklesIcon size={13} />
                    <span>NASA APOD</span>
                  </span>
                  {apod.date && (
                    <span className="apod-date telemetry-num">{apod.date}</span>
                  )}
                </div>

                <h3>{apod.title}</h3>
                <p className="apod-explanation">{apod.explanation}</p>

                <p className="apod-credit">
                  Image Credit &amp; Copyright:{' '}
                  <span>{apod.copyright ? apod.copyright : 'Public Domain / NASA'}</span>
                </p>

                <div className="apod-actions">
                  <Link to="/apod-gallery" className="btn btn-secondary">
                    <span>Explore APOD Archive</span>
                    <ArrowRightIcon size={15} />
                  </Link>
                </div>
              </div>
            </article>
          )}
        </section>

        {/* Observatory Modules Grid */}
        <section className="home-section">
          <div className="home-section-header">
            <div>
              <span className="hud-label">Instruments</span>
              <h2>Observatory Modules</h2>
            </div>
            <Link to="/search" className="section-action-link">
              <span>Search All Data</span>
              <ArrowRightIcon size={15} />
            </Link>
          </div>

          <div className="modules-grid">
            {OBSERVATORY_MODULES.map((mod) => {
              const Icon = mod.icon;
              return (
                <Link to={mod.to} key={mod.to} className="hud-panel module-card">
                  <div className="module-card-top">
                    <span className="module-icon-wrap">
                      <Icon size={20} />
                    </span>
                    <span className="hud-label">{mod.label}</span>
                  </div>
                  <h3>{mod.title}</h3>
                  <p>{mod.description}</p>
                  <span className="module-card-cta">
                    <span>Launch module</span>
                    <ArrowRightIcon size={14} />
                  </span>
                </Link>
              );
            })}
          </div>
        </section>

        {/* Featured Missions */}
        <section className="home-section">
          <div className="home-section-header">
            <div>
              <span className="hud-label">Historical Archive</span>
              <h2>Featured Missions</h2>
            </div>
            <Link to="/missions" className="section-action-link">
              <span>View all missions</span>
              <ArrowRightIcon size={15} />
            </Link>
          </div>

          <div className="grid">
            {featuredMissions.map((mission) => (
              <Link
                to={`/missions/${mission.id}`}
                key={mission.id}
                className="mission-preview-link"
              >
                <div className="card mission-preview-card">
                  <div className="card-content">
                    <div className="mission-preview-head">
                      <h3 className="card-title mission-preview-title">
                        {mission.name}
                      </h3>
                      <span
                        className={`badge ${
                          mission.status === 'Active' ? 'badge-active' : 'badge-completed'
                        }`}
                      >
                        {mission.status}
                      </span>
                    </div>
                    <p className="mission-preview-date telemetry-num">
                      Launch:{' '}
                      {new Date(mission.launchDate).toLocaleDateString('en-US', {
                        year: 'numeric',
                        month: 'long',
                        day: 'numeric',
                      })}
                    </p>
                    <p className="card-text">{mission.description}</p>
                  </div>
                </div>
              </Link>
            ))}
          </div>
        </section>

        {/* Attribution & Creator Callout */}
        <section className="home-section">
          <div className="hud-panel attribution-banner">
            <div className="attribution-banner-copy">
              <div className="attribution-eyebrow">
                <ShieldCheckIcon size={16} />
                <span className="hud-label">Open Scientific Data &amp; Attribution</span>
              </div>
              <h2>Built for Curious Observers</h2>
              <p>
                AstroView is an independent, open-source educational observatory created by{' '}
                <strong>Kevin Kristian Pakpahan (Yazechi)</strong>. All live telemetry and
                imagery are sourced from NASA Open APIs, NOAA SWPC, The Space Devs (Launch
                Library 2), WhereTheISS.at, and NASA Exoplanet Archive.
              </p>
            </div>
            <div className="attribution-banner-actions">
              <Link to="/credits" className="btn btn-primary">
                <span>Credits &amp; Sources</span>
                <ArrowRightIcon size={15} />
              </Link>
            </div>
          </div>
        </section>
      </div>
    </div>
  );
}

export default Home;
