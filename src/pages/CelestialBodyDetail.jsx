import { useState, useEffect } from 'react';
import { useParams, Link } from 'react-router-dom';
import { celestialBodies } from '../data/spaceData';
import { searchCelestialBodies } from '../services/nasaApi';
import useSEO from '../hooks/useSEO';
import LoadingSpinner from '../components/LoadingSpinner/LoadingSpinner';
import '../styles/CelestialBodies.css';

function CelestialBodyDetail() {
  const { id } = useParams();
  const body = celestialBodies.find((b) => b.id === id);

  useSEO({
    title: body ? `${body.name} — ${body.type}` : 'Celestial Body Not Found',
    description: body ? body.description : 'Requested celestial body was not found.',
    canonicalUrl: `https://astroview-space.vercel.app/celestial-bodies/${id}`,
    robots: body ? 'index,follow' : 'noindex,follow',
    jsonLd: body
      ? {
          '@context': 'https://schema.org',
          '@type': 'BreadcrumbList',
          itemListElement: [
            { '@type': 'ListItem', position: 1, name: 'Home', item: 'https://astroview-space.vercel.app/' },
            { '@type': 'ListItem', position: 2, name: 'Celestial Bodies', item: 'https://astroview-space.vercel.app/celestial-bodies' },
            { '@type': 'ListItem', position: 3, name: body.name, item: `https://astroview-space.vercel.app/celestial-bodies/${body.id}` },
          ],
        }
      : undefined,
  });

  const [images, setImages] = useState([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    if (!body) return;
    let cancelled = false;
    searchCelestialBodies(body.searchQuery)
      .then((data) => {
        if (cancelled) return;
        setImages(data.collection?.items?.slice(0, 6) || []);
      })
      .catch(() => {
        if (!cancelled) setImages([]);
      })
      .finally(() => {
        if (!cancelled) setLoading(false);
      });
    return () => {
      cancelled = true;
    };
  }, [body]);

  if (!body) {
    return (
      <div className="page">
        <div className="container">
          <h1 className="page-title">Celestial Body Not Found</h1>
          <Link to="/celestial-bodies" className="btn btn-primary">
            &larr; Back to Celestial Bodies
          </Link>
        </div>
      </div>
    );
  }

  return (
    <div className="page">
      <div className="container">
        <div className="cb-detail-nav">
          <Link to="/celestial-bodies" className="cb-back-link">
            &larr; Back to Celestial Bodies
          </Link>
          <Link to="/solar-system" className="btn btn-secondary">
            View in 3D Solar System
          </Link>
        </div>

        <div className="cb-detail-card hud-panel">
          <div className="cb-card-head">
            <h1>{body.name}</h1>
            <span className="cb-type-pill">{body.type}</span>
          </div>
          <p className="cb-detail-desc">{body.description}</p>

          <div className="cb-stat-grid">
            <div className="cb-stat-box">
              <span className="hud-label">Distance from Sun</span>
              <span className="cb-stat-val telemetry-num">{body.distanceFromSun}</span>
            </div>
            <div className="cb-stat-box">
              <span className="hud-label">Diameter</span>
              <span className="cb-stat-val telemetry-num">{body.diameter}</span>
            </div>
            <div className="cb-stat-box">
              <span className="hud-label">Orbital Period</span>
              <span className="cb-stat-val telemetry-num">{body.orbitalPeriod}</span>
            </div>
          </div>

          {body.facts && body.facts.length > 0 && (
            <div className="cb-facts-block">
              <h2>Key Facts</h2>
              <ul>
                {body.facts.map((fact, idx) => (
                  <li key={idx}>{fact}</li>
                ))}
              </ul>
            </div>
          )}
        </div>

        <section className="cb-gallery-section">
          <h2>NASA Imagery</h2>
          {loading ? (
            <LoadingSpinner message={`Loading NASA imagery of ${body.name}...`} />
          ) : images.length === 0 ? (
            <p className="cb-gallery-empty">No archival images available.</p>
          ) : (
            <div className="cb-gallery-grid">
              {images.map((item) => {
                const href = item.links?.[0]?.href;
                const title = item.data?.[0]?.title || body.name;
                if (!href) return null;
                return (
                  <figure key={item.data?.[0]?.nasa_id || href} className="cb-gallery-card hud-panel">
                    <img src={href} alt={title} loading="lazy" />
                    <figcaption>{title}</figcaption>
                  </figure>
                );
              })}
            </div>
          )}
        </section>
      </div>
    </div>
  );
}

export default CelestialBodyDetail;
