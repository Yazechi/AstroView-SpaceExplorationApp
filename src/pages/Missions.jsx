import { useState } from 'react';
import { Link } from 'react-router-dom';
import { missions } from '../data/spaceData';
import useSEO from '../hooks/useSEO';
import '../styles/Missions.css';

function Missions() {
  useSEO({
    title: 'Space Missions Database',
    description:
      'Browse historic and active space exploration missions including Apollo 11, Voyager 1, Hubble, ISS, Mars Curiosity, James Webb Space Telescope, and Artemis I.',
    canonicalUrl: 'https://astroview-space.vercel.app/missions',
    jsonLd: {
      '@context': 'https://schema.org',
      '@type': 'BreadcrumbList',
      itemListElement: [
        { '@type': 'ListItem', position: 1, name: 'Home', item: 'https://astroview-space.vercel.app/' },
        { '@type': 'ListItem', position: 2, name: 'Missions', item: 'https://astroview-space.vercel.app/missions' },
      ],
    },
  });

  const [filter, setFilter] = useState('All');

  const filtered = filter === 'All' ? missions : missions.filter((m) => m.status === filter);

  return (
    <div className="page">
      <div className="container">
        <p className="hud-label">ARCHIVE // SPACEFLIGHT HISTORY</p>
        <h1 className="page-title">Space Missions</h1>
        <p className="page-subtitle">
          Explore past and active missions that shaped humanity&apos;s journey into space.
        </p>

        <div className="mission-filters" role="group" aria-label="Filter missions by status">
          {['All', 'Active', 'Completed'].map((status) => (
            <button
              key={status}
              type="button"
              className={`mission-filter-btn ${filter === status ? 'active' : ''}`}
              onClick={() => setFilter(status)}
            >
              {status}
            </button>
          ))}
        </div>

        <div className="grid">
          {filtered.map((mission) => (
            <Link to={`/missions/${mission.id}`} key={mission.id} className="mission-card-link">
              <article className="card mission-card hud-panel">
                <div className="card-content">
                  <div className="mission-card-head">
                    <h2 className="card-title">{mission.name}</h2>
                    <span className={`badge ${mission.status === 'Active' ? 'badge-active' : 'badge-completed'}`}>
                      {mission.status}
                    </span>
                  </div>
                  <p className="mission-launch-date telemetry-num">
                    Launch: {new Date(mission.launchDate).toLocaleDateString('en-US', { year: 'numeric', month: 'long', day: 'numeric' })}
                  </p>
                  <p className="card-text">{mission.description}</p>
                </div>
              </article>
            </Link>
          ))}
        </div>
      </div>
    </div>
  );
}

export default Missions;
