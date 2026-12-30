import { useState, useEffect, useCallback } from 'react';
import { searchNASAImages, getNASAAsset } from '../services/nasaApi';
import { insightArchive } from '../data/spaceData';
import useSEO from '../hooks/useSEO';
import LoadingSpinner from '../components/LoadingSpinner/LoadingSpinner';
import ErrorMessage from '../components/ErrorMessage/ErrorMessage';
import {
  ThermometerIcon,
  WindIcon,
  GaugeIcon,
  InfoIcon,
} from '../components/Icons/Icons';
import '../styles/MarsRover.css';

const ROVERS = [
  { id: 'curiosity', name: 'Curiosity', status: 'Active', landed: '2012-08-06', site: 'Gale Crater' },
  { id: 'perseverance', name: 'Perseverance', status: 'Active', landed: '2021-02-18', site: 'Jezero Crater' },
  { id: 'opportunity', name: 'Opportunity', status: 'Completed', landed: '2004-01-25', site: 'Meridiani Planum' },
  { id: 'spirit', name: 'Spirit', status: 'Completed', landed: '2004-01-04', site: 'Gusev Crater' },
];

function MarsRover() {
  useSEO({
    title: 'Mars Rover Imagery & InSight Weather Archive',
    description:
      'Explore authentic NASA Mars rover photography from Curiosity, Perseverance, Opportunity, and Spirit alongside the archived InSight Mars lander weather summary.',
    canonicalUrl: 'https://astroview-space.vercel.app/mars-rover',
    jsonLd: {
      '@context': 'https://schema.org',
      '@type': 'BreadcrumbList',
      itemListElement: [
        { '@type': 'ListItem', position: 1, name: 'Home', item: 'https://astroview-space.vercel.app/' },
        { '@type': 'ListItem', position: 2, name: 'Mars Rover & InSight Archive', item: 'https://astroview-space.vercel.app/mars-rover' },
      ],
    },
  });

  const [rover, setRover] = useState('curiosity');
  const [page, setPage] = useState(1);
  const [photos, setPhotos] = useState([]);
  const [totalHits, setTotalHits] = useState(0);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);
  const [selected, setSelected] = useState(null);
  const [fullResUrl, setFullResUrl] = useState(null);

  const fetchPhotos = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const data = await searchNASAImages(`Mars rover ${rover}`, 'image', page);
      const items = data.collection?.items || [];
      setTotalHits(data.collection?.metadata?.total_hits || items.length);
      const parsed = items
        .map((item) => {
          const meta = item.data?.[0];
          const href = item.links?.find((l) => l.render === 'image')?.href || item.links?.[0]?.href;
          if (!meta || !href) return null;
          return {
            id: meta.nasa_id,
            title: meta.title || `${rover} Rover Image`,
            description: meta.description || '',
            date: meta.date_created?.slice(0, 10) || '',
            center: meta.center || 'NASA / JPL-Caltech',
            thumb: href,
          };
        })
        .filter(Boolean);
      setPhotos(parsed);
    } catch (err) {
      setError(err.message || 'Unable to load Mars rover imagery.');
    } finally {
      setLoading(false);
    }
  }, [rover, page]);

  useEffect(() => {
    fetchPhotos();
  }, [fetchPhotos]);

  useEffect(() => {
    if (!selected) {
      setFullResUrl(null);
      return;
    }
    let cancelled = false;
    getNASAAsset(selected.id)
      .then((asset) => {
        if (cancelled) return;
        const urls = asset?.collection?.items?.map((i) => i.href) || [];
        const preferred =
          urls.find((u) => u.endsWith('~medium.jpg')) ||
          urls.find((u) => u.endsWith('~large.jpg')) ||
          urls.find((u) => /\.(jpe?g|png)$/i.test(u)) ||
          selected.thumb;
        setFullResUrl(preferred);
      })
      .catch(() => {
        if (!cancelled) setFullResUrl(selected.thumb);
      });
    return () => {
      cancelled = true;
    };
  }, [selected]);

  useEffect(() => {
    if (!selected) return;
    const onKey = (e) => {
      if (e.key === 'Escape') setSelected(null);
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [selected]);

  const activeRover = ROVERS.find((r) => r.id === rover) || ROVERS[0];

  return (
    <div className="page">
      <div className="container">
        <div className="mars-header">
          <div>
            <p className="hud-label">NASA IMAGE LIBRARY // MARS SURFACE</p>
            <h1 className="page-title">Mars Rover Archive</h1>
            <p className="page-subtitle">
              Photography from NASA surface rovers paired with the retired InSight lander weather archive.
            </p>
          </div>
          <a href="#insight-archive" className="btn btn-secondary">
            InSight Historical Archive
          </a>
        </div>

        <div className="mars-rover-tabs" role="tablist" aria-label="Select Mars rover">
          {ROVERS.map((r) => (
            <button
              key={r.id}
              type="button"
              role="tab"
              aria-selected={rover === r.id}
              className={`mars-rover-tab ${rover === r.id ? 'active' : ''}`}
              onClick={() => {
                setRover(r.id);
                setPage(1);
              }}
            >
              <span className="mars-rover-name">{r.name}</span>
              <span className={`badge ${r.status === 'Active' ? 'badge-active' : 'badge-completed'}`}>
                {r.status}
              </span>
            </button>
          ))}
        </div>

        <div className="mars-meta-strip hud-panel">
          <div>
            <span className="hud-label">Landing Site</span>
            <p>{activeRover.site}</p>
          </div>
          <div>
            <span className="hud-label">Touchdown</span>
            <p className="telemetry-num">{activeRover.landed}</p>
          </div>
          <div>
            <span className="hud-label">Archive Matches</span>
            <p className="telemetry-num">{totalHits.toLocaleString()}</p>
          </div>
          <div>
            <span className="hud-label">Page</span>
            <p className="telemetry-num">{page}</p>
          </div>
        </div>

        {loading && <LoadingSpinner message={`Loading ${activeRover.name} imagery...`} />}
        {error && <ErrorMessage message={error} onRetry={fetchPhotos} />}

        {!loading && !error && (
          <>
            <div className="mars-grid">
              {photos.map((photo, idx) => (
                <article
                  key={`${photo.id}-${idx}`}
                  className="mars-card hud-panel"
                  role="button"
                  tabIndex={0}
                  onClick={() => setSelected(photo)}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter' || e.key === ' ') {
                      e.preventDefault();
                      setSelected(photo);
                    }
                  }}
                >
                  <div className="mars-thumb">
                    <img src={photo.thumb} alt={photo.title} loading="lazy" />
                  </div>
                  <div className="mars-card-body">
                    <h3>{photo.title}</h3>
                    <div className="mars-card-meta">
                      <span className="telemetry-num">{photo.date}</span>
                      <span>{photo.center}</span>
                    </div>
                  </div>
                </article>
              ))}
            </div>

            <div className="mars-pagination">
              <button
                type="button"
                className="btn btn-secondary"
                disabled={page <= 1}
                onClick={() => setPage((p) => Math.max(1, p - 1))}
              >
                &larr; Previous
              </button>
              <span className="telemetry-num mars-page-label">Page {page}</span>
              <button
                type="button"
                className="btn btn-secondary"
                disabled={page * 100 >= totalHits || photos.length === 0}
                onClick={() => setPage((p) => p + 1)}
              >
                Next &rarr;
              </button>
            </div>
          </>
        )}

        {/* InSight Historical Archive */}
        <section id="insight-archive" className="insight-archive-section hud-panel">
          <div className="insight-archive-head">
            <div>
              <p className="hud-label">RETIRED MISSION ARCHIVE // 2018–2022</p>
              <h2>{insightArchive?.missionName || 'NASA InSight Mars Lander'}</h2>
              <p className="insight-archive-sub">
                {insightArchive?.location || 'Elysium Planitia, Mars'} &middot; Final surface telemetry Sol 675–676 (October 2020) &middot; Mission ended December 2022
              </p>
            </div>
            <span className="badge badge-completed">Archived</span>
          </div>

          <p className="insight-archive-note">
            <InfoIcon size={16} />
            <span>
              {insightArchive?.summary ||
                'InSight concluded science operations in December 2022 after dust buildup depleted its solar arrays. The standalone live weather endpoint has been retired and consolidated here as a static historical reference.'}
            </span>
          </p>

          <div className="insight-stats-grid">
            <div className="mars-stat-card">
              <div className="mars-stat-label">
                <ThermometerIcon size={16} />
                <span>Air Temperature (Sol 675–676)</span>
              </div>
              <div className="mars-stat-val telemetry-num">
                {insightArchive?.finalWeather?.temperature?.avg ?? -62.4}&deg;C
              </div>
              <span className="mars-stat-sub telemetry-num">
                Min {insightArchive?.finalWeather?.temperature?.min ?? -96.5}&deg;C / Max {insightArchive?.finalWeather?.temperature?.max ?? -15.9}&deg;C
              </span>
            </div>

            <div className="mars-stat-card">
              <div className="mars-stat-label">
                <GaugeIcon size={16} />
                <span>Atmospheric Pressure</span>
              </div>
              <div className="mars-stat-val telemetry-num">
                {insightArchive?.finalWeather?.pressure?.avg ?? 726} Pa
              </div>
              <span className="mars-stat-sub">&lt;1% of Earth sea-level pressure</span>
            </div>

            <div className="mars-stat-card">
              <div className="mars-stat-label">
                <WindIcon size={16} />
                <span>Horizontal Wind Speed</span>
              </div>
              <div className="mars-stat-val telemetry-num">
                {insightArchive?.finalWeather?.wind?.avg ?? 6.8} m/s
              </div>
              <span className="mars-stat-sub">Elysium Planitia equatorial breeze</span>
            </div>
          </div>
        </section>

        {selected && (
          <div
            className="mars-modal-backdrop"
            role="dialog"
            aria-modal="true"
            aria-label={selected.title}
            onClick={() => setSelected(null)}
          >
            <div className="mars-modal-box hud-panel" onClick={(e) => e.stopPropagation()}>
              <div className="mars-modal-top">
                <div>
                  <span className="hud-label">{selected.id} // {selected.center}</span>
                  <h2>{selected.title}</h2>
                </div>
                <button
                  type="button"
                  className="mars-modal-close"
                  aria-label="Close image modal"
                  onClick={() => setSelected(null)}
                >
                  &times;
                </button>
              </div>
              <div className="mars-modal-img-wrap">
                <img src={fullResUrl || selected.thumb} alt={selected.title} />
              </div>
              <div className="mars-modal-body">
                {selected.date && <p className="telemetry-num mars-modal-date">Captured: {selected.date}</p>}
                {selected.description && <p className="mars-modal-desc">{selected.description}</p>}
              </div>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}

export default MarsRover;
