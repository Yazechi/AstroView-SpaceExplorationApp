import { useState, useEffect } from 'react';
import { useParams, Link } from 'react-router-dom';
import { missions } from '../data/spaceData';
import { searchMissions } from '../services/nasaApi';
import useSEO from '../hooks/useSEO';
import LoadingSpinner from '../components/LoadingSpinner/LoadingSpinner';
import '../styles/Missions.css';

function MissionDetail() {
  const { id } = useParams();
  const mission = missions.find((m) => m.id === id);

  useSEO({
    title: mission ? mission.name : 'Mission Not Found',
    description: mission ? mission.description : 'Requested space mission was not found.',
    canonicalUrl: `https://astroview-space.vercel.app/missions/${id}`,
    robots: mission ? 'index,follow' : 'noindex,follow',
    jsonLd: mission
      ? {
          '@context': 'https://schema.org',
          '@type': 'BreadcrumbList',
          itemListElement: [
            { '@type': 'ListItem', position: 1, name: 'Home', item: 'https://astroview-space.vercel.app/' },
            { '@type': 'ListItem', position: 2, name: 'Missions', item: 'https://astroview-space.vercel.app/missions' },
            { '@type': 'ListItem', position: 3, name: mission.name, item: `https://astroview-space.vercel.app/missions/${mission.id}` },
          ],
        }
      : undefined,
  });

  const [images, setImages] = useState([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    if (!mission) return;
    let cancelled = false;
    searchMissions(mission.image)
      .then((data) => {
        if (cancelled) return;
        const items = data.collection?.items?.slice(0, 6) || [];
        setImages(items);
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
  }, [mission]);

  if (!mission) {
    return (
      <div className="page">
        <div className="container">
          <h1 className="page-title">Mission Not Found</h1>
          <Link to="/missions" className="btn btn-primary">
            &larr; Back to Missions
          </Link>
        </div>
      </div>
    );
  }

  return (
    <div className="page">
      <div className="container">
        <Link to="/missions" className="mission-back-link">
          &larr; Back to Missions
        </Link>

        <div className="mission-detail-header hud-panel">
          <div className="mission-detail-title-row">
            <h1>{mission.name}</h1>
            <span className={`badge ${mission.status === 'Active' ? 'badge-active' : 'badge-completed'}`}>
              {mission.status}
            </span>
          </div>
          <p className="mission-launch-date telemetry-num">
            Launch Date: {new Date(mission.launchDate).toLocaleDateString('en-US', { year: 'numeric', month: 'long', day: 'numeric' })}
          </p>
          <p className="mission-detail-desc">{mission.description}</p>

          {mission.crew && mission.crew.length > 0 && (
            <div className="mission-crew-block">
              <h2>Crew</h2>
              <div className="mission-crew-tags">
                {mission.crew.map((member) => (
                  <span key={member} className="mission-crew-tag">{member}</span>
                ))}
              </div>
            </div>
          )}
        </div>

        <section className="mission-gallery-section">
          <h2>NASA Mission Gallery</h2>
          {loading ? (
            <LoadingSpinner message="Loading mission imagery..." />
          ) : images.length === 0 ? (
            <p className="mission-gallery-empty">No archival images available for this mission.</p>
          ) : (
            <div className="mission-gallery-grid">
              {images.map((item) => {
                const imgUrl = item.links?.[0]?.href;
                const title = item.data?.[0]?.title || mission.name;
                if (!imgUrl) return null;
                return (
                  <figure key={item.data?.[0]?.nasa_id || imgUrl} className="mission-gallery-card hud-panel">
                    <img src={imgUrl} alt={title} loading="lazy" />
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

export default MissionDetail;
