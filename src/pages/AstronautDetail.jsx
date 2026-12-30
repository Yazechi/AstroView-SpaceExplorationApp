import { useState, useEffect } from 'react';
import { useParams, Link } from 'react-router-dom';
import { astronauts } from '../data/spaceData';
import { searchAstronauts } from '../services/nasaApi';
import useSEO from '../hooks/useSEO';
import LoadingSpinner from '../components/LoadingSpinner/LoadingSpinner';
import '../styles/Astronauts.css';

function AstronautDetail() {
  const { id } = useParams();
  const astronaut = astronauts.find((a) => a.id === id);

  useSEO({
    title: astronaut ? astronaut.name : 'Astronaut Not Found',
    description: astronaut ? astronaut.bio : 'Requested astronaut profile was not found.',
    canonicalUrl: `https://astroview-space.vercel.app/astronauts/${id}`,
    robots: astronaut ? 'index,follow' : 'noindex,follow',
    jsonLd: astronaut
      ? {
          '@context': 'https://schema.org',
          '@type': 'BreadcrumbList',
          itemListElement: [
            { '@type': 'ListItem', position: 1, name: 'Home', item: 'https://astroview-space.vercel.app/' },
            { '@type': 'ListItem', position: 2, name: 'Astronauts', item: 'https://astroview-space.vercel.app/astronauts' },
            { '@type': 'ListItem', position: 3, name: astronaut.name, item: `https://astroview-space.vercel.app/astronauts/${astronaut.id}` },
          ],
        }
      : undefined,
  });

  const [images, setImages] = useState([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    if (!astronaut) return;
    let cancelled = false;
    searchAstronauts(astronaut.searchQuery)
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
  }, [astronaut]);

  if (!astronaut) {
    return (
      <div className="page">
        <div className="container">
          <h1 className="page-title">Astronaut Not Found</h1>
          <Link to="/astronauts" className="btn btn-primary">
            &larr; Back to Astronauts
          </Link>
        </div>
      </div>
    );
  }

  return (
    <div className="page">
      <div className="container">
        <Link to="/astronauts" className="astro-back-link">
          &larr; Back to Astronauts
        </Link>

        <div className="astro-detail-card hud-panel">
          <div className="astro-detail-head">
            <div>
              <span className="hud-label">{astronaut.nationality} // BORN {astronaut.birthDate}</span>
              <h1>{astronaut.name}</h1>
            </div>
          </div>
          <p className="astro-detail-bio">{astronaut.bio}</p>
          <div className="astro-mission-tags">
            {astronaut.missions.map((m) => (
              <span key={m} className="astro-mission-pill">{m}</span>
            ))}
          </div>
        </div>

        <section className="astro-gallery-section">
          <h2>NASA Archive Photos</h2>
          {loading ? (
            <LoadingSpinner message="Loading archival portraits..." />
          ) : images.length === 0 ? (
            <p className="astro-gallery-empty">No archival imagery available.</p>
          ) : (
            <div className="astro-gallery-grid">
              {images.map((item) => {
                const href = item.links?.[0]?.href;
                const title = item.data?.[0]?.title || astronaut.name;
                if (!href) return null;
                return (
                  <figure key={item.data?.[0]?.nasa_id || href} className="astro-gallery-card hud-panel">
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

export default AstronautDetail;
